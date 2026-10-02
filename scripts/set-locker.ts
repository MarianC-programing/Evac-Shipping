/**
 * Configura la direccion del casillero de una empresa (bodega en EE.UU. y punto de retiro en Panama).
 *   pnpm tenant:locker <slug> <archivo.json>
 * Ver ejemplo en scripts/locker.example.json. Se valida con el mismo esquema que usa la API.
 */
import "dotenv/config";
import { readFileSync } from "node:fs";
import { dbHandle } from "../server/db";
import { getTenantBySlug, updateTenantLocker } from "../server/storage";
import { lockerInfoSchema } from "../shared/validation";

const args = process.argv.slice(2).filter((a) => a !== "--");
const [slug, file] = args;
if (!slug || !file) {
  console.error("Uso: pnpm tenant:locker <slug> <archivo.json>");
  process.exit(1);
}

const parsed = lockerInfoSchema.safeParse(JSON.parse(readFileSync(file, "utf8")));
if (!parsed.success) {
  console.error("[locker] El archivo no es valido:");
  for (const issue of parsed.error.issues) console.error(`  - ${issue.path.join(".") || "(raiz)"}: ${issue.message}`);
  process.exit(1);
}

const tenant = await getTenantBySlug(slug);
if (!tenant) {
  console.error(`[locker] No existe la empresa "${slug}".`);
  process.exit(1);
}

await updateTenantLocker(tenant.id, parsed.data);
console.log(`[locker] Casillero de "${slug}" actualizado (${driver()}): bodega EE.UU. ${parsed.data.usWarehouse ? "configurada" : "SIN configurar"}, retiro ${parsed.data.pickup ? "configurado" : "SIN configurar"}.`);
await dbHandle.close();

function driver() {
  return dbHandle.driver;
}
