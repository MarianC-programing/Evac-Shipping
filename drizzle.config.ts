import { defineConfig } from "drizzle-kit";

/**
 * `generate` solo lee el schema (no necesita conexion).
 * Las migraciones se aplican con `pnpm db:migrate` (ver scripts/migrate.ts).
 */
export default defineConfig({
  out: "./drizzle",
  schema: "./shared/schema.ts",
  dialect: "postgresql",
  strict: true,
  verbose: true,
});
