import type { Express, Request, Response, NextFunction } from "express";
import helmet from "helmet";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";

/**
 * Cabeceras de seguridad, proxy de confianza, verificacion de origen y limites de intentos.
 */
export function applySecurity(app: Express) {
  // Detras del proxy de Vercel: necesario para que req.ip sea la IP real (rate limit) y cookies Secure funcionen.
  if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);

  const dev = process.env.NODE_ENV === "development";
  app.use(
    helmet({
      // En desarrollo Vite inyecta scripts inline (HMR): la CSP solo se aplica compilado.
      contentSecurityPolicy: dev
        ? false
        : {
            useDefaults: false,
            directives: {
              "default-src": ["'self'"],
              "script-src": ["'self'", "https://www.googletagmanager.com"],
              "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
              "font-src": ["'self'", "https://fonts.gstatic.com", "data:"],
              "img-src": ["'self'", "data:", "https:"],
              "connect-src": [
                "'self'",
                "https://www.google-analytics.com",
                "https://*.google-analytics.com",
                "https://*.analytics.google.com",
                "https://www.googletagmanager.com",
              ],
              "frame-src": ["https://www.google.com"],
              "object-src": ["'none'"],
              "base-uri": ["'self'"],
              "form-action": ["'self'"],
              "frame-ancestors": ["'none'"],
            },
          },
    })
  );
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Defensa anti-CSRF adicional a SameSite=Lax: toda peticion que modifica datos y trae cabecera Origin
 * debe venir del mismo host. (Los navegadores siempre envian Origin en POST/PATCH cross-site.)
 */
export function sameOriginGuard(req: Request, res: Response, next: NextFunction) {
  if (SAFE_METHODS.has(req.method)) return next();
  const origin = req.headers.origin;
  if (!origin) return next();
  try {
    if (new URL(origin).host === req.headers.host) return next();
  } catch {
    /* origen malformado: se rechaza abajo */
  }
  res.status(403).json({ message: "Origen no permitido" });
}

const num = (name: string, fallback: number) => {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v > 0 ? v : fallback;
};

const tooMany = (what: string) => ({ message: `Demasiados intentos de ${what}. Espera unos minutos e inténtalo de nuevo.` });

/**
 * Los limites se leen del entorno al crearlos (configurables y probables).
 * Nota: el contador vive en memoria de cada instancia; en serverless es una defensa parcial.
 * Para un limite global, mover el contador a la BD (pendiente).
 */
export function createLimiters() {
  const common = { standardHeaders: "draft-7" as const, legacyHeaders: false };
  return {
    /** Fuerza bruta por IP */
    loginByIp: rateLimit({
      ...common,
      windowMs: 15 * 60_000,
      limit: num("RATE_LIMIT_LOGIN_IP", 30),
      skipSuccessfulRequests: true,
      message: tooMany("inicio de sesión"),
    }),
    /** Fuerza bruta contra UNA cuenta, aunque el atacante cambie de IP */
    loginByAccount: rateLimit({
      ...common,
      windowMs: 15 * 60_000,
      limit: num("RATE_LIMIT_LOGIN_ACCOUNT", 8),
      skipSuccessfulRequests: true,
      keyGenerator: (req) => `${req.headers.host}|${String(req.body?.email ?? "").toLowerCase().trim().slice(0, 254)}`,
      message: tooMany("inicio de sesión"),
    }),
    register: rateLimit({
      ...common,
      windowMs: 60 * 60_000,
      limit: num("RATE_LIMIT_REGISTER", 10),
      keyGenerator: (req) => ipKeyGenerator(req.ip ?? ""),
      message: tooMany("registro"),
    }),
    contact: rateLimit({
      ...common,
      windowMs: 10 * 60_000,
      limit: num("RATE_LIMIT_CONTACT", 5),
      keyGenerator: (req) => ipKeyGenerator(req.ip ?? ""),
      message: tooMany("envío de mensajes"),
    }),
    track: rateLimit({
      ...common,
      windowMs: 60_000,
      limit: num("RATE_LIMIT_TRACK", 30),
      keyGenerator: (req) => ipKeyGenerator(req.ip ?? ""),
      message: tooMany("consulta"),
    }),
  };
}
