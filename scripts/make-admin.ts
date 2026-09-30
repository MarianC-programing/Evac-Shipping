/**
 * Promueve a administrador a UN usuario concreto de una empresa.
 *   pnpm make-admin correo@ejemplo.com [slug-de-la-empresa]
 */
import "dotenv/config";
import { and, eq } from "drizzle-orm";
import { db, dbHandle } from "../server/db";
import { users } from "../shared/schema";
import { getTenantBySlug } from "../server/storage";

const args = process.argv.slice(2).filter((a) => a !== "--");
const email = args[0]?.trim().toLowerCase();
const slug = args[1] ?? (process.env.DEFAULT_TENANT_SLUG || "evac");

if (!email) {
  console.error("Uso: pnpm make-admin correo@ejemplo.com [slug-de-la-empresa]");
  process.exit(1);
}

const tenant = await getTenantBySlug(slug);
if (!tenant) {
  console.error(`[make-admin] No existe la empresa "${slug}". Crea una con: pnpm db:seed`);
  process.exit(1);
}

const [updated] = await db
  .update(users)
  .set({ isAdmin: true })
  .where(and(eq(users.tenantId, tenant.id), eq(users.email, email)))
  .returning({ id: users.id, email: users.email });

if (!updated) {
  console.error(`[make-admin] No hay un usuario con el correo ${email} en "${slug}". Registralo primero en la app.`);
  process.exit(1);
}
console.log(`[make-admin] ${updated.email} (id ${updated.id}) ahora es administrador de "${slug}".`);
await dbHandle.close();
