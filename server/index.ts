import "dotenv/config";
import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { dbHandle } from "./db";
import { ensureTenant } from "./storage";

const app = express();
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: false, limit: "100kb" }));

// Log de peticiones: solo metodo, ruta, estado y duracion. NUNCA el cuerpo de la respuesta
// (contiene emails, datos de clientes y mensajes) porque acaba en los logs del hosting.
app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    if (req.path.startsWith("/api")) {
      log(`${req.method} ${req.path} ${res.statusCode} in ${Date.now() - start}ms`);
    }
  });
  next();
});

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

  const server = await registerRoutes(app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    console.error("[ERROR]", err);
    // Errores 4xx (p. ej. JSON mal formado) pueden explicarse; los 5xx nunca filtran su detalle interno.
    res.status(status).json({ message: status < 500 ? "Solicitud inválida" : "Error interno del servidor" });
  });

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
