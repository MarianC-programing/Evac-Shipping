/**
 * Crea (o confirma) una empresa/tenant. Idempotente.
 *   pnpm db:seed                                  -> empresa por defecto (evac)
 *   pnpm db:seed -- mi-empresa "Mi Empresa" ME    -> slug, nombre, prefijo de IDs
 */
import "dotenv/config";
import { dbHandle } from "../server/db";
import { ensureTenant } from "../server/storage";

const [slug = process.env.DEFAULT_TENANT_SLUG || "evac", name = process.env.DEFAULT_TENANT_NAME || "Evac Shipping", prefix = "EV"] =
  process.argv.slice(2).filter((a) => a !== "--");

const tenant = await ensureTenant({ slug, name, idPrefix: prefix });
console.log(`[seed] Tenant listo: id=${tenant.id} slug=${tenant.slug} nombre="${tenant.name}" prefijo=${tenant.idPrefix}`);
await dbHandle.close();
