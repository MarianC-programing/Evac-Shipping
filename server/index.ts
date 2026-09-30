import "dotenv/config";
import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { dbHandle } from "./db";
import { ensureTenant } from "./storage";

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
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
    const message = err.message || "Internal Server Error";

    // Mostrar el error real en consola para debug
    console.error("[ERROR]", err);

    res.status(status).json({ message });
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
