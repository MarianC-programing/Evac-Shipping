/**
 * Datos de DEMOSTRACION (administrador, cliente, pedidos en todos los estados y mensajes).
 *   pnpm demo:local     -> BD local (PGlite), empresa por defecto
 *   pnpm demo:remote    -> BD real (Neon), SOLO en la empresa "demo"
 *   pnpm demo:reset     -> igual que remote pero borra y recrea los datos de "demo" (antes de una reunion)
 *
 * SEGURIDAD: las cuentas tienen contrasenas conocidas. En una BD real solo se permite el tenant
 * "demo": nunca una empresa con clientes verdaderos. Es idempotente.
 */
import "dotenv/config";
import { dbHandle } from "../server/db";
import { seedDemoTenant } from "../server/demo-data";
import { DEMO_ACCOUNTS, DEMO_TENANT_SLUG } from "../shared/demo";

const args = process.argv.slice(2).filter((a) => a !== "--");
const flag = (name: string) => args.includes(name);
const refuse = (msg: string): never => {
  console.error(`[demo] Rechazado: ${msg}`);
  process.exit(1);
};

const remote = dbHandle.driver !== "pglite";
const slug = (remote ? DEMO_TENANT_SLUG : process.env.DEFAULT_TENANT_SLUG || "evac").toLowerCase();

if (remote && !flag("--remote")) refuse("estas conectado a la BD real (Neon). Si es lo que quieres usa `pnpm demo:remote`; para la BD local usa `pnpm demo:local`.");
if (flag("--reset") && remote && slug !== DEMO_TENANT_SLUG) refuse("el reset solo se permite en el tenant demo.");

if (!remote) await dbHandle.migrate();
const { tenant, created } = await seedDemoTenant({ slug, name: process.env.DEFAULT_TENANT_NAME || "Evac Shipping", reset: flag("--reset") });

console.log(created ? `[demo] Datos creados en "${tenant.slug}" (${dbHandle.driver}).` : `[demo] "${tenant.slug}" ya tenia datos demo (${dbHandle.driver}). Usa --reset para recrearlos.`);
console.log(`
  Administrador: ${DEMO_ACCOUNTS.admin.email}   contraseña: ${DEMO_ACCOUNTS.admin.password}
  Cliente:       ${DEMO_ACCOUNTS.customer.email}  contraseña: ${DEMO_ACCOUNTS.customer.password}
  Cliente Premium: ${DEMO_ACCOUNTS.premium.email}  contraseña: ${DEMO_ACCOUNTS.premium.password}
`);
await dbHandle.close();
