/**
 * Crea (o promueve) el administrador de una empresa. Idempotente.
 *   pnpm create-admin correo@ejemplo.com "Nombre Apellido" [slug-empresa]
 *
 * - Si el usuario NO existe: lo crea con una contrasena aleatoria fuerte (o ADMIN_PASSWORD si la defines)
 *   e imprime una linea "PASSWORD=..." UNA sola vez. Guardala en un gestor de contrasenas.
 * - Si ya existe: solo lo marca como administrador; NUNCA cambia su contrasena.
 */
import "dotenv/config";
import { randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db, dbHandle } from "../server/db";
import { users } from "../shared/schema";
import { createUser, getTenantBySlug, getUserByEmail } from "../server/storage";

const args = process.argv.slice(2).filter((a) => a !== "--");
const email = args[0]?.trim().toLowerCase();
const fullName = (args[1] ?? "").trim();
const slug = args[2] ?? (process.env.DEFAULT_TENANT_SLUG || "evac");

if (!email || !fullName.includes(" ")) {
  console.error('Uso: pnpm create-admin correo@ejemplo.com "Nombre Apellido" [slug-empresa]');
  process.exit(1);
}

const tenant = await getTenantBySlug(slug);
if (!tenant) {
  console.error(`No existe la empresa "${slug}". Crea una con: pnpm db:seed`);
  process.exit(1);
}

const existing = await getUserByEmail(tenant.id, email);
if (existing) {
  await db.update(users).set({ isAdmin: true }).where(and(eq(users.tenantId, tenant.id), eq(users.id, existing.id)));
  console.log(`[create-admin] ${email} ya existia en "${slug}": marcado como administrador (contrasena sin cambios).`);
} else {
  const [firstName, ...rest] = fullName.split(/\s+/);
  const password = process.env.ADMIN_PASSWORD || randomBytes(15).toString("base64url"); // 20 caracteres
  const user = await createUser(tenant.id, { firstName, lastName: rest.join(" "), email, phone: null, password, plan: "basic" });
  await db.update(users).set({ isAdmin: true }).where(eq(users.id, user.id));
  console.log(`[create-admin] Administrador creado en "${slug}": ${email} (casillero ${user.mailboxId}).`);
  if (!process.env.ADMIN_PASSWORD) console.log(`PASSWORD=${password}`);
}
await dbHandle.close();
