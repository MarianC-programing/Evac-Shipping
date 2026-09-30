/**
 * Aplica las migraciones SQL versionadas (./drizzle) a la BD configurada.
 *   pnpm db:migrate
 * Con DATABASE_URL -> Neon. Sin ella (solo desarrollo) -> PGlite local.
 */
import "dotenv/config";
import { dbHandle } from "../server/db";

await dbHandle.migrate();
console.log(`[migrate] Migraciones aplicadas (${dbHandle.driver}).`);
await dbHandle.close();
