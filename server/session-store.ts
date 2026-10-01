import session from "express-session";
import { and, eq, gt, lt } from "drizzle-orm";
import { sessions } from "@shared/schema";
import { db } from "./db";

declare module "express-session" {
  interface SessionData {
    /** Usuario autenticado de esta sesion */
    userId?: number;
    /** Empresa (tenant) en la que se inicio sesion: la sesion no vale en otra empresa */
    tenantId?: number;
  }
}

const DEFAULT_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Store de express-session en PostgreSQL via Drizzle.
 * Funciona igual con Neon y con PGlite (desarrollo/tests), a diferencia de connect-pg-simple
 * que exige el driver `pg`.
 */
export class DrizzleSessionStore extends session.Store {
  private expireOf(sess: session.SessionData): Date {
    const exp = sess.cookie?.expires;
    return exp ? new Date(exp) : new Date(Date.now() + DEFAULT_TTL_MS);
  }

  get(sid: string, cb: (err?: unknown, session?: session.SessionData | null) => void): void {
    db.select()
      .from(sessions)
      .where(and(eq(sessions.sid, sid), gt(sessions.expire, new Date())))
      .then((rows) => cb(null, (rows[0]?.sess as session.SessionData | undefined) ?? null))
      .catch((err) => cb(err));
  }

  set(sid: string, sess: session.SessionData, cb?: (err?: unknown) => void): void {
    const values = { sid, sess, expire: this.expireOf(sess), userId: sess.userId ?? null };
    db.insert(sessions)
      .values(values)
      .onConflictDoUpdate({ target: sessions.sid, set: { sess, expire: values.expire, userId: values.userId } })
      .then(() => cb?.())
      .catch((err) => cb?.(err));
  }

  touch(sid: string, sess: session.SessionData, cb?: (err?: unknown) => void): void {
    db.update(sessions)
      .set({ expire: this.expireOf(sess) })
      .where(eq(sessions.sid, sid))
      .then(() => cb?.())
      .catch((err) => cb?.(err));
  }

  destroy(sid: string, cb?: (err?: unknown) => void): void {
    db.delete(sessions)
      .where(eq(sessions.sid, sid))
      .then(() => cb?.())
      .catch((err) => cb?.(err));
  }

  /** Cierra TODAS las sesiones de un usuario (cambio de contrasena, desactivacion...). */
  async destroyAllForUser(userId: number): Promise<void> {
    await db.delete(sessions).where(eq(sessions.userId, userId));
  }

  /** Borra sesiones vencidas. */
  async prune(): Promise<void> {
    await db.delete(sessions).where(lt(sessions.expire, new Date()));
  }
}
