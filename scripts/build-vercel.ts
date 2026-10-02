/**
 * Genera .vercel/output (Build Output API v3) para desplegar en Vercel:
 *   static/                      <- frontend compilado (dist/public)
 *   functions/api/index.func/    <- API Express empaquetada en UN solo archivo
 *   config.json                  <- rutas y cabeceras
 * Se ejecuta con `pnpm build:vercel` (que compila el frontend antes).
 */
import { build } from "esbuild";
import { cpSync, existsSync, mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { buildVercelConfig, FUNCTION_CONFIG } from "./vercel-config";

const OUT = ".vercel/output";
const FUNC = `${OUT}/functions/api/index.func`;

if (!existsSync("dist/public/index.html")) {
  console.error("[vercel] Falta dist/public. Ejecuta `pnpm build:vercel` (compila el frontend primero).");
  process.exit(1);
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(FUNC, { recursive: true });

// 1) Frontend estatico
cpSync("dist/public", `${OUT}/static`, { recursive: true });

// 2) API: un solo archivo ESM con todo incluido. Los alias (@shared/*) los resuelve esbuild.
await build({
  entryPoints: ["server/vercel.ts"],
  outfile: `${FUNC}/index.mjs`,
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  legalComments: "none",
  logLevel: "warning",
  // Dependencias que NO deben ir en la funcion: PGlite (solo desarrollo) y addons nativos opcionales de ws
  external: ["@electric-sql/pglite", "drizzle-orm/pglite", "drizzle-orm/pglite/*", "bufferutil", "utf-8-validate"],
  // Algunas dependencias CommonJS (express) usan require(): se habilita en el bundle ESM
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
});

writeFileSync(`${FUNC}/.vc-config.json`, JSON.stringify(FUNCTION_CONFIG, null, 2));
writeFileSync(`${FUNC}/package.json`, JSON.stringify({ type: "module" }));

// 3) Rutas y cabeceras
writeFileSync(`${OUT}/config.json`, JSON.stringify(buildVercelConfig(), null, 2));

const kb = (statSync(`${FUNC}/index.mjs`).size / 1024).toFixed(0);
console.log(`[vercel] Listo: ${OUT} (funcion API ${kb} KB, frontend en static/)`);
