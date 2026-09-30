import type { Request, Response, NextFunction, RequestHandler } from "express";
import session from "express-session";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import type { User } from "@shared/schema";
import * as storage from "./storage";
import { DrizzleSessionStore } from "./session-store";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Usuario autenticado (cargado de la BD en cada peticion, siempre dentro del tenant actual). */
      authUser?: User;
    }
  }
}

export const SESSION_COOKIE = "evac.sid";
const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export const sessionStore = new DrizzleSessionStore();

function resolveSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 32) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET es obligatoria en produccion (minimo 32 caracteres). Genera una con: openssl rand -hex 32");
  }
  console.warn("[auth] SESSION_SECRET no definida o corta: usando un secreto temporal (las sesiones se invalidan al reiniciar).");
  return randomBytes(32).toString("hex");
}

/** Cookie de sesion: HttpOnly (JS no puede leerla), SameSite=Lax, Secure en produccion. */
export function sessionMiddleware(): RequestHandler {
  const secure = process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === "true" : process.env.NODE_ENV === "production";
  return session({
    name: SESSION_COOKIE,
    secret: resolveSecret(),
    store: sessionStore,
    resave: false,
    saveUninitialized: false, // no se crea sesion (ni cookie) para visitantes anonimos
    cookie: { httpOnly: true, sameSite: "lax", secure, maxAge: SESSION_MAX_AGE_MS },
  });
}

const promisify = <T>(fn: (cb: (err?: unknown) => void) => void) =>
  new Promise<void>((resolve, reject) => fn((err) => (err ? reject(err) : resolve())));

/** Inicia sesion regenerando el id (evita session fixation). */
export async function startSession(req: Request, user: User): Promise<void> {
  await promisify((cb) => req.session.regenerate(cb));
  req.session.userId = user.id;
  req.session.tenantId = user.tenantId;
  await promisify((cb) => req.session.save(cb));
  // Limpieza oportunista de sesiones vencidas (barata; evita depender de timers en serverless)
  sessionStore.prune().catch((err) => console.error("[auth] error limpiando sesiones:", err));
}

export async function endSession(req: Request, res: Response): Promise<void> {
  await promisify((cb) => req.session.destroy(cb));
  res.clearCookie(SESSION_COOKIE, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
}

/** Hash de relleno: permite comparar igual cuando el email no existe (evita enumerar cuentas por tiempo). */
const DUMMY_HASH = bcrypt.hashSync("relleno-para-igualar-tiempos", 10);

export async function verifyCredentials(tenantId: number, email: string, password: string): Promise<User | null> {
  const user = await storage.getUserByEmail(tenantId, email);
  const ok = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);
  return user && ok ? user : null;
}

/** Quita el hash de contrasena antes de enviar un usuario al cliente. */
export function publicUser(user: User): Omit<User, "password"> {
  const { password, ...rest } = user;
  return rest;
}

/**
 * Carga el usuario de la sesion. Debe ir DESPUES de resolveTenant.
 * La sesion solo es valida en el tenant donde se creo y mientras el usuario exista.
 */
export async function loadUser(req: Request, _res: Response, next: NextFunction) {
  try {
    const { userId, tenantId } = req.session ?? {};
    if (userId && tenantId) {
      if (tenantId !== req.tenant?.id) {
        await promisify((cb) => req.session.destroy(cb)); // cookie de otra empresa: se descarta
      } else {
        const user = await storage.getUser(tenantId, userId);
        if (user) req.authUser = user;
        else await promisify((cb) => req.session.destroy(cb)); // usuario borrado
      }
    }
    next();
  } catch (error) {
    next(error);
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.authUser) return res.status(401).json({ message: "Debes iniciar sesión" });
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!req.authUser) return res.status(401).json({ message: "Debes iniciar sesión" });
  if (!req.authUser.isAdmin) return res.status(403).json({ message: "Acceso denegado: se requieren permisos de administrador" });
  next();
}
