import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  resolve: {
    alias: {
      "@shared": path.resolve(import.meta.dirname, "shared"),
      "@": path.resolve(import.meta.dirname, "client/src"),
    },
  },
  // tsconfig usa jsx "preserve" (lo compila el plugin de React en Vite); en los tests lo compila esbuild
  esbuild: { jsx: "automatic" },
  test: {
    environment: "node",
    include: ["tests/**/*.test.{ts,tsx}"],
    testTimeout: 30_000,
    // BD en memoria (PGlite), sin tocar .env ni la BD de desarrollo
    env: {
      DATABASE_URL: "",
      PGLITE_DIR: "memory://",
      SESSION_SECRET: "secreto-solo-para-pruebas-0123456789abcdef0123",
      // Limites altos: los tests hacen muchos logins. El test de rate limit crea su propia app con limites bajos.
      RATE_LIMIT_LOGIN_ACCOUNT: "1000",
      RATE_LIMIT_LOGIN_IP: "1000",
      RATE_LIMIT_REGISTER: "1000",
      RATE_LIMIT_CONTACT: "1000",
      RATE_LIMIT_TRACK: "1000",
      DEFAULT_TENANT_SLUG: "acme",
      TENANT_BASE_DOMAIN: "test.local",
    },
  },
});
