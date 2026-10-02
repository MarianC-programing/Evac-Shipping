import "dotenv/config";
import { createApp } from "./app";
import { setupVite, serveStatic } from "./vite";
import { log } from "./log";
import { dbHandle } from "./db";
import { ensureTenant } from "./storage";

/** Servidor local / autoalojado. En Vercel se usa server/vercel.ts (funcion serverless). */
(async () => {
  // Desarrollo con PGlite: BD autogestionada (migraciones + empresa por defecto).
  // Con Neon las migraciones se aplican de forma explicita: pnpm db:migrate && pnpm db:seed
  if (dbHandle.driver === "pglite") {
    await dbHandle.migrate();
    const tenant = await ensureTenant({
      slug: process.env.DEFAULT_TENANT_SLUG || "evac",
      name: process.env.DEFAULT_TENANT_NAME || "Evac Shipping",
    });
    log(`BD local (PGlite) lista. Empresa por defecto: ${tenant.slug}`);
  }

  const { app, server } = await createApp();

  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    // serveStatic ya sirve los archivos y hace el fallback a index.html (SPA).
    serveStatic(app);
  }

  const port = Number(process.env.PORT) || 5000;
  // En produccion (contenedor/hosting) hay que escuchar en todas las interfaces.
  const host = app.get("env") === "development" ? "localhost" : "0.0.0.0";
  server.listen(port, host, () => {
    log(`serving on ${host}:${port}`);
  });
})();
