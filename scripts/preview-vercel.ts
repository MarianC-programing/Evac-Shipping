/**
 * Emula localmente el enrutamiento de Vercel sobre .vercel/output (generado con `pnpm build:vercel`):
 * aplica el MISMO config.json, sirve static/ y ejecuta la funcion API empaquetada.
 *   pnpm build:vercel && pnpm preview:vercel      -> http://localhost:3000
 * Es una aproximacion para validar el bundle, las rutas y las cabeceras; no sustituye al despliegue real.
 */
import "dotenv/config";
import http from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { pathToFileURL } from "node:url";

const OUT = ".vercel/output";
const STATIC = join(OUT, "static");
if (!existsSync(`${OUT}/config.json`)) {
  console.error("Falta .vercel/output. Ejecuta primero: pnpm build:vercel");
  process.exit(1);
}

const config = JSON.parse(readFileSync(`${OUT}/config.json`, "utf8")) as { routes: any[] };
const { default: apiHandler } = await import(pathToFileURL(join(OUT, "functions/api/index.func/index.mjs")).href);

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".woff2": "font/woff2",
};

function staticFile(pathname: string): string | null {
  const rel = pathname === "/" ? "/index.html" : pathname;
  const file = normalize(join(STATIC, rel));
  if (!file.startsWith(normalize(STATIC))) return null; // evita salir de static/
  return existsSync(file) && statSync(file).isFile() ? file : null;
}

http
  .createServer(async (req, res) => {
    const pathname = new URL(req.url ?? "/", "http://x").pathname;
    const send = (file: string) => {
      res.setHeader("Content-Type", MIME[extname(file)] ?? "application/octet-stream");
      res.end(readFileSync(file));
    };

    for (const route of config.routes) {
      if (route.handle === "filesystem") {
        const file = staticFile(pathname);
        if (file) return send(file);
        continue;
      }
      const m = new RegExp(`^${route.src}$`).exec(pathname);
      if (!m) continue;
      for (const [k, v] of Object.entries(route.headers ?? {})) res.setHeader(k, String(v));
      if (route.continue) continue;
      if (route.dest?.startsWith("/api/")) return apiHandler(req, res);
      const file = staticFile(route.dest);
      if (file) return send(file);
    }
    res.statusCode = 404;
    res.end("No encontrado");
  })
  .listen(Number(process.env.PREVIEW_PORT) || 3000, () => console.log(`[preview] http://localhost:${process.env.PREVIEW_PORT || 3000} (emulacion de Vercel)`));
