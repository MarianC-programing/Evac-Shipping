import { describe, it, expect, beforeAll, afterAll } from "vitest";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { dbHandle } from "../server/db";
import { ensureTenant } from "../server/storage";
import { STATIC_SECURITY_HEADERS, CSP_DIRECTIVES, cspHeaderValue } from "../server/security-headers";
import { buildVercelConfig, FUNCTION_CONFIG } from "../scripts/vercel-config";
import { startApp, Client } from "./helpers";

describe("Configuracion de Vercel (Build Output API)", () => {
  const { routes } = buildVercelConfig();

  it("orden de rutas: cabeceras -> assets -> estaticos -> API -> fallback SPA", () => {
    const order = routes.map((r: any) => (r.handle ? `handle:${r.handle}` : r.dest ? `dest:${r.dest}` : `continue:${r.src}`));
    expect(order).toEqual(["continue:/(.*)", "continue:/assets/(.*)", "handle:filesystem", "dest:/api/index", "dest:/index.html"]);
  });

  it("las cabeceras de seguridad se aplican a TODO y no cortan el enrutamiento", () => {
    const first = routes[0] as any;
    expect(first.continue).toBe(true);
    expect(first.headers).toEqual(STATIC_SECURITY_HEADERS);
    expect(Object.keys(first.headers)).toEqual(
      expect.arrayContaining(["Content-Security-Policy", "Strict-Transport-Security", "X-Content-Type-Options", "Referrer-Policy", "X-Frame-Options"])
    );
  });

  it("assets con hash: cache de un anio; index.html: siempre revalidar", () => {
    expect((routes[1] as any).headers["Cache-Control"]).toContain("immutable");
    expect((routes[4] as any).headers["Cache-Control"]).toContain("must-revalidate");
  });

  it("la CSP prohibe scripts inline, objetos y ser incrustado; solo permite los hosts que usa el sitio", () => {
    const csp = cspHeaderValue();
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(CSP_DIRECTIVES["script-src"]).not.toContain("'unsafe-inline'");
    expect(CSP_DIRECTIVES["script-src"]).toEqual(["'self'", "https://www.googletagmanager.com"]);
  });

  it("la funcion usa Node 22 y no inyecta helpers (Express lee el cuerpo)", () => {
    expect(FUNCTION_CONFIG).toMatchObject({ runtime: "nodejs22.x", handler: "index.mjs", launcherType: "Nodejs", shouldAddHelpers: false });
  });
});

describe("Una sola definicion de la CSP (Express/helmet == Vercel)", () => {
  let app: Awaited<ReturnType<typeof startApp>>;
  const prev = process.env.NODE_ENV;

  beforeAll(async () => {
    await dbHandle.migrate();
    await ensureTenant({ slug: "acme", name: "Acme", idPrefix: "AC" });
    process.env.NODE_ENV = "production"; // helmet aplica la CSP solo compilado
    app = await startApp();
  });
  afterAll(async () => {
    process.env.NODE_ENV = prev;
    await app.close();
  });

  it("helmet y STATIC_SECURITY_HEADERS emiten las mismas directivas", async () => {
    const r = await new Client(app.port, "acme").get("/api/tenant");
    const norm = (s: string) => s.split(/;\s*/).map((d) => d.trim()).filter(Boolean).sort();
    expect(norm(r.headers["content-security-policy"] as string)).toEqual(norm(STATIC_SECURITY_HEADERS["Content-Security-Policy"]));
  });

  it("toda respuesta de la API lleva Cache-Control: no-store", async () => {
    const c = new Client(app.port, "acme");
    for (const path of ["/api/tenant", "/api/auth/me", "/api/ruta-que-no-existe"]) {
      expect((await c.get(path)).headers["cache-control"]).toBe("no-store");
    }
  });
});

describe("Funcion serverless (server/vercel.ts)", () => {
  let server: http.Server;
  let port: number;

  beforeAll(async () => {
    await dbHandle.migrate();
    await ensureTenant({ slug: "acme", name: "Acme", idPrefix: "AC" });
    const { default: handler } = await import("../server/vercel");
    server = http.createServer((req, res) => handler(req, res));
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    port = (server.address() as AddressInfo).port;
  });
  afterAll(async () => {
    await new Promise((r) => server.close(r));
  });

  it("exporta un handler (req, res) que atiende la API con la misma app", async () => {
    const c = new Client(port, "acme");
    const tenant = await c.get("/api/tenant");
    expect(tenant.status).toBe(200);
    expect(tenant.json.slug).toBe("acme");
    expect((await c.get("/api/auth/me")).status).toBe(401);
    expect((await c.get("/api/noexiste")).json).toEqual({ message: "Ruta no encontrada" });
  });

  it("registro + login funcionan por la funcion (sesion en BD)", async () => {
    const c = new Client(port, "acme");
    expect((await c.register("fn@acme.com")).status).toBe(201);
    expect((await c.login("fn@acme.com")).status).toBe(200);
    expect((await c.get("/api/auth/me")).json.user.email).toBe("fn@acme.com");
  });
});
