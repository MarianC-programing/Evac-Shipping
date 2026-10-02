import { STATIC_SECURITY_HEADERS } from "../server/security-headers";

/**
 * Configuracion de rutas de la Build Output API v3 de Vercel.
 * Orden importante: cabeceras -> archivos estaticos -> API -> fallback de la SPA.
 */
export function buildVercelConfig() {
  return {
    version: 3,
    routes: [
      // Cabeceras de seguridad en TODA respuesta (HTML y estaticos no pasan por Express/helmet)
      { src: "/(.*)", headers: STATIC_SECURITY_HEADERS, continue: true },
      // Assets de Vite llevan hash en el nombre: cache de por vida
      { src: "/assets/(.*)", headers: { "Cache-Control": "public, max-age=31536000, immutable" }, continue: true },
      // Archivos reales de dist/public
      { handle: "filesystem" },
      // API -> funcion serverless
      { src: "/api/(.*)", dest: "/api/index" },
      // Cualquier otra ruta es de la SPA (wouter): se entrega index.html sin cache
      { src: "/(.*)", dest: "/index.html", headers: { "Cache-Control": "public, max-age=0, must-revalidate" } },
    ],
  };
}

export const FUNCTION_CONFIG = {
  runtime: "nodejs22.x",
  handler: "index.mjs",
  launcherType: "Nodejs",
  // La app Express lee el cuerpo de la peticion por si misma
  shouldAddHelpers: false,
  shouldAddSourcemapSupport: false,
} as const;
