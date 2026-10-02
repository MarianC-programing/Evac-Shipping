import express, { type Express, type Request, type Response, type NextFunction } from "express";
import type { Server } from "http";
import { registerRoutes } from "./routes";
import { log } from "./log";

/**
 * Construye la aplicacion Express (middlewares + API + manejo de errores) SIN levantar un puerto
 * ni servir el frontend. Lo usan tanto el servidor local (server/index.ts) como la funcion
 * serverless de Vercel (server/vercel.ts).
 */
export async function createApp(): Promise<{ app: Express; server: Server }> {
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

  const server = await registerRoutes(app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    console.error("[ERROR]", err);
    // Errores 4xx (p. ej. JSON mal formado) pueden explicarse; los 5xx nunca filtran su detalle interno.
    res.status(status).json({ message: status < 500 ? "Solicitud inválida" : "Error interno del servidor" });
  });

  return { app, server };
}
