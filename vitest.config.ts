import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  resolve: { alias: { "@shared": path.resolve(import.meta.dirname, "shared") } },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    testTimeout: 30_000,
    // BD en memoria (PGlite), sin tocar .env ni la BD de desarrollo
    env: {
      DATABASE_URL: "",
      PGLITE_DIR: "memory://",
      ADMIN_TOKEN: "token-de-prueba",
      DEFAULT_TENANT_SLUG: "acme",
      TENANT_BASE_DOMAIN: "test.local",
    },
  },
});
