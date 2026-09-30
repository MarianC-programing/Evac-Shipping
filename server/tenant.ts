import type { Request, Response, NextFunction } from "express";
import type { Tenant } from "@shared/schema";
import * as storage from "./storage";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Empresa (tenant) resuelta para esta peticion. Presente en todas las rutas /api. */
      tenant?: Tenant;
    }
  }
}

/**
 * Resolucion de tenant:
 *  1. Si TENANT_BASE_DOMAIN esta definido (p. ej. "evacshipping.app") y el Host es
 *     "<slug>.evacshipping.app", el tenant es <slug>.
 *  2. En cualquier otro caso se usa DEFAULT_TENANT_SLUG (por defecto "evac"): modo una sola empresa,
 *     desarrollo local y dominios propios aun sin mapear.
 *
 * Identificar el tenant NO es autenticar: en el Sprint 2 la sesion queda ligada a un tenant
 * y se rechaza cualquier cruce.
 */
const CACHE_TTL_MS = 60_000;
const cache = new Map<string, { tenant: Tenant | null; expires: number }>();

export function resolveSlug(host: string | undefined): string {
  const fallback = (process.env.DEFAULT_TENANT_SLUG || "evac").toLowerCase();
  const base = process.env.TENANT_BASE_DOMAIN?.toLowerCase();
  if (!host || !base) return fallback;

  const hostname = host.split(":")[0].toLowerCase();
  if (hostname === base || !hostname.endsWith(`.${base}`)) return fallback;

  const sub = hostname.slice(0, -(base.length + 1)).split(".").pop();
  return sub && /^[a-z0-9-]{1,63}$/.test(sub) ? sub : fallback;
}

async function lookup(slug: string): Promise<Tenant | null> {
  const hit = cache.get(slug);
  if (hit && hit.expires > Date.now()) return hit.tenant;
  const tenant = (await storage.getTenantBySlug(slug)) ?? null;
  cache.set(slug, { tenant, expires: Date.now() + CACHE_TTL_MS });
  return tenant;
}

export function clearTenantCache() {
  cache.clear();
}

export async function resolveTenant(req: Request, res: Response, next: NextFunction) {
  try {
    const tenant = await lookup(resolveSlug(req.headers.host));
    if (!tenant || !tenant.active) {
      return res.status(404).json({ message: "Empresa no encontrada" });
    }
    req.tenant = tenant;
    next();
  } catch (error) {
    console.error("[tenant] error resolviendo tenant:", error);
    res.status(500).json({ message: "Error interno del servidor" });
  }
}
