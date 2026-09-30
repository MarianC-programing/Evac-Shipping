/**
 * Importa los datos de la BD SQLite anterior a Postgres, dentro de UNA empresa.
 *   pnpm db:import-legacy -- [ruta.sqlite] [slug-empresa]
 * Por defecto: ./data/evac-test.sqlite -> empresa "evac".
 *
 * - Conserva ids, casilleros y trackingIds originales (las relaciones siguen validas).
 * - Convierte: is_admin/resolved 0-1 -> boolean, fechas texto -> timestamptz, email -> minusculas,
 *   estado "pending" -> "received_us".
 * - Aborta si la empresa ya tiene usuarios (evita duplicar datos).
 */
import "dotenv/config";
import { existsSync } from "fs";
import { resolve } from "path";
import Database from "better-sqlite3";
import { eq, sql } from "drizzle-orm";
import { db, dbHandle } from "../server/db";
import { tenants, users, packages, contacts } from "../shared/schema";
import { ensureTenant } from "../server/storage";
import { isPackageStatus } from "../shared/package-status";

const args = process.argv.slice(2).filter((a) => a !== "--");
const file = resolve(args[0] ?? "./data/evac-test.sqlite");
const slug = args[1] ?? (process.env.DEFAULT_TENANT_SLUG || "evac");

if (!existsSync(file)) {
  console.error(`[import] No existe ${file}. Nada que importar.`);
  process.exit(1);
}

const toDate = (v: unknown): Date | null => {
  if (!v || v === "CURRENT_TIMESTAMP") return null;
  const d = new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d;
};
const toStatus = (s: unknown) => (s === "pending" ? "received_us" : isPackageStatus(s) ? s : "received_us");

const src = new Database(file, { readonly: true });
const tenant = await ensureTenant({ slug, name: process.env.DEFAULT_TENANT_NAME || "Evac Shipping" });

const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(users).where(eq(users.tenantId, tenant.id));
if (n > 0) {
  console.error(`[import] La empresa "${slug}" ya tiene ${n} usuarios. Abortado para no duplicar.`);
  process.exit(1);
}

const legacyUsers = src.prepare("select * from users order by id").all() as any[];
const legacyPackages = src.prepare("select * from packages order by id").all() as any[];
const legacyContacts = src.prepare("select * from contacts order by id").all() as any[];

await db.transaction(async (tx) => {
  for (const u of legacyUsers) {
    await tx.insert(users).values({
      id: u.id,
      tenantId: tenant.id,
      firstName: u.first_name,
      lastName: u.last_name,
      email: String(u.email).trim().toLowerCase(),
      phone: u.phone ?? null,
      password: u.password,
      mailboxId: u.mailbox_id,
      memberSince: toDate(u.member_since) ?? new Date(),
      plan: u.plan ?? "basic",
      isAdmin: Boolean(u.is_admin),
    });
  }
  for (const p of legacyPackages) {
    await tx.insert(packages).values({
      id: p.id,
      tenantId: tenant.id,
      trackingId: p.tracking_id,
      userId: p.user_id,
      description: p.description,
      weight: p.weight,
      status: toStatus(p.status),
      estimatedDate: toDate(p.estimated_date),
      receivedDate: toDate(p.received_date),
      transitDate: toDate(p.transit_date),
      arrivedDate: toDate(p.arrived_date),
      readyDate: toDate(p.ready_date),
      deliveredDate: toDate(p.delivered_date),
      cost: p.cost ?? null,
    });
  }
  for (const c of legacyContacts) {
    await tx.insert(contacts).values({
      id: c.id,
      tenantId: tenant.id,
      firstName: c.first_name,
      lastName: c.last_name,
      email: String(c.email).trim().toLowerCase(),
      phone: c.phone ?? null,
      type: c.type,
      packageNumber: c.package_number ?? null,
      message: c.message,
      createdAt: toDate(c.created_at) ?? new Date(),
      resolved: Boolean(c.resolved),
    });
  }

  // Las secuencias serial deben continuar despues de los ids importados
  for (const t of ["users", "packages", "contacts"]) {
    await tx.execute(sql.raw(`select setval(pg_get_serial_sequence('${t}', 'id'), coalesce((select max(id) from ${t}), 1))`));
  }
  // El contador de casilleros no debe chocar con los casilleros legacy (#EV12345)
  const maxSeq = Math.max(0, ...legacyUsers.map((u) => Number(/(\d+)$/.exec(String(u.mailbox_id))?.[1] ?? 0)));
  await tx.update(tenants).set({ mailboxSeq: maxSeq }).where(eq(tenants.id, tenant.id));
});

console.log(`[import] OK -> empresa "${slug}": ${legacyUsers.length} usuarios, ${legacyPackages.length} paquetes, ${legacyContacts.length} contactos.`);
src.close();
await dbHandle.close();
