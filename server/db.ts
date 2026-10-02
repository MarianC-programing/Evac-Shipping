import "dotenv/config";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "../shared/schema";

/**
 * Conexion a PostgreSQL.
 *
 *  - DATABASE_URL definida  -> Neon (Pool por websocket: soporta transacciones y sesiones).
 *  - Sin DATABASE_URL y NODE_ENV != production -> PGlite (Postgres real en WASM, sin servidor),
 *    persistido en PGLITE_DIR (por defecto ./data/pglite). Solo para desarrollo y tests.
 *  - Sin DATABASE_URL en produccion -> error (nunca caer en una BD local por accidente).
 */

export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;
export type DriverName = "neon" | "pglite";

export interface DbHandle {
  db: Database;
  driver: DriverName;
  /** Aplica las migraciones SQL versionadas en ./drizzle */
  migrate(): Promise<void>;
  close(): Promise<void>;
}

/** Carpeta de migraciones SQL. Se calcula al usarla: en la funcion serverless nunca se migra. */
const migrationsFolder = () => resolve(dirname(fileURLToPath(import.meta.url)), "../drizzle");

export async function createDbHandle(opts: { url?: string; pgliteDir?: string } = {}): Promise<DbHandle> {
  const url = (opts.url ?? process.env.DATABASE_URL ?? "").trim();

  if (url) {
    const { Pool, neonConfig } = await import("@neondatabase/serverless");
    const { drizzle } = await import("drizzle-orm/neon-serverless");
    const { migrate } = await import("drizzle-orm/neon-serverless/migrator");
    const { default: ws } = await import("ws");
    neonConfig.webSocketConstructor = ws;

    // Pool pequeno: en serverless cada instancia abre el suyo y Neon limita las conexiones totales.
    const pool = new Pool({ connectionString: url, max: Number(process.env.DB_POOL_MAX) || 5 });
    const db = drizzle(pool, { schema });
    return {
      db: db as unknown as Database,
      driver: "neon",
      migrate: () => migrate(db, { migrationsFolder: migrationsFolder() }),
      close: () => pool.end(),
    };
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error("DATABASE_URL no esta definida. En produccion es obligatoria (connection string de Neon).");
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");

  const dir = opts.pgliteDir ?? process.env.PGLITE_DIR ?? "./data/pglite";
  const client = new PGlite(dir);
  const db = drizzle(client, { schema });
  return {
    db: db as unknown as Database,
    driver: "pglite",
    migrate: () => migrate(db, { migrationsFolder: migrationsFolder() }),
    close: () => client.close(),
  };
}

/** Conexion global de la aplicacion (top-level await: ESM). */
export const dbHandle = await createDbHandle();
export const db = dbHandle.db;

/** true si el error es una violacion de unicidad de Postgres (23505), opcionalmente de una constraint concreta. */
export function isUniqueViolation(err: unknown, constraint?: string): boolean {
  const e = err as { code?: string; constraint?: string; cause?: { code?: string; constraint?: string } } | null;
  const code = e?.code ?? e?.cause?.code;
  if (code !== "23505") return false;
  if (!constraint) return true;
  return (e?.constraint ?? e?.cause?.constraint) === constraint;
}
