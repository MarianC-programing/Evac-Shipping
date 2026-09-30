import { describe, it, expect, beforeAll, afterAll } from "vitest";
import express from "express";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { eq } from "drizzle-orm";
import { db, dbHandle } from "../server/db";
import { users, packages } from "../shared/schema";
import { registerRoutes } from "../server/routes";
import { ensureTenant, generateTrackingId } from "../server/storage";
import { resolveSlug } from "../server/tenant";

const ADMIN_TOKEN = "token-de-prueba";
let server: http.Server;
let port: number;

/** Cliente HTTP minimo con control del header Host (selecciona la empresa). */
function call(
  method: string,
  path: string,
  opts: { tenant?: string; body?: unknown; headers?: Record<string, string> } = {}
): Promise<{ status: number; json: any }> {
  return new Promise((resolve, reject) => {
    const payload = opts.body === undefined ? undefined : JSON.stringify(opts.body);
    const req = http.request(
      {
        host: "127.0.0.1",
        port,
        method,
        path,
        headers: {
          host: `${opts.tenant ?? "acme"}.test.local`,
          ...(payload ? { "content-type": "application/json", "content-length": Buffer.byteLength(payload) } : {}),
          ...opts.headers,
        },
      },
      (res) => {
        let data = "";
        res.on("data", (c) => (data += c));
        res.on("end", () => {
          let json: any = null;
          try { json = JSON.parse(data); } catch { /* respuesta no JSON */ }
          resolve({ status: res.statusCode ?? 0, json });
        });
      }
    );
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

const reg = (tenant: string, email: string, first = "Ana") =>
  call("POST", "/api/auth/register", {
    tenant,
    body: { firstName: first, lastName: "Prueba", email, password: "secreto1", confirmPassword: "secreto1" },
  });

const adminHeaders = (id: number) => ({ "x-admin-token": ADMIN_TOKEN, "x-user-id": String(id) });

let acmeTenantId: number;
let globexTenantId: number;
let acmeAdminId: number;
let globexAdminId: number;
let acmeUserId: number;
let globexUserId: number;

beforeAll(async () => {
  await dbHandle.migrate();
  acmeTenantId = (await ensureTenant({ slug: "acme", name: "Acme Casilleros", idPrefix: "AC" })).id;
  globexTenantId = (await ensureTenant({ slug: "globex", name: "Globex Courier", idPrefix: "GX" })).id;

  const app = express();
  app.use(express.json());
  server = await registerRoutes(app);
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  port = (server.address() as AddressInfo).port;
});

afterAll(async () => {
  await new Promise((r) => server.close(r));
  await dbHandle.close();
});

describe("Registro y login (TC-DB-01/02/03/07)", () => {
  it("TC-DB-01: registra usuario con casillero consecutivo por empresa", async () => {
    const a = await reg("acme", "admin@acme.com", "Admin");
    expect(a.status).toBe(201);
    expect(a.json.user.mailboxId).toBe("#AC00001");
    expect(a.json.user.password).toBeUndefined();
    acmeAdminId = a.json.user.id;

    const b = await reg("acme", "cliente@acme.com", "Cliente");
    expect(b.json.user.mailboxId).toBe("#AC00002");
    acmeUserId = b.json.user.id;
  });

  it("cada empresa tiene su propio contador y prefijo", async () => {
    const g = await reg("globex", "admin@globex.com", "GAdmin");
    expect(g.status).toBe(201);
    expect(g.json.user.mailboxId).toBe("#GX00001");
    globexAdminId = g.json.user.id;
    const h = await reg("globex", "cliente@globex.com", "GCliente");
    globexUserId = h.json.user.id;
    await db.update(users).set({ isAdmin: true }).where(eq(users.id, acmeAdminId));
    await db.update(users).set({ isAdmin: true }).where(eq(users.id, globexAdminId));
  });

  it("TC-DB-07: email duplicado (aunque cambie mayusculas) -> 400 y NO consume casillero", async () => {
    const dup = await reg("acme", "CLIENTE@Acme.com");
    expect(dup.status).toBe(400);
    const next = await reg("acme", "otro@acme.com");
    expect(next.json.user.mailboxId).toBe("#AC00003"); // no salto a 00004
  });

  it("el mismo email SI puede existir en otra empresa", async () => {
    const r = await reg("globex", "cliente@acme.com");
    expect(r.status).toBe(201);
  });

  it("TC-DB-02: login correcto (email insensible a mayusculas)", async () => {
    const r = await call("POST", "/api/auth/login", { body: { email: "Cliente@ACME.com", password: "secreto1" } });
    expect(r.status).toBe(200);
    expect(r.json.user.email).toBe("cliente@acme.com");
  });

  it("TC-DB-03: credenciales incorrectas -> 401", async () => {
    const r = await call("POST", "/api/auth/login", { body: { email: "cliente@acme.com", password: "mala" } });
    expect(r.status).toBe(401);
  });

  it("un usuario de acme NO puede iniciar sesion en globex", async () => {
    const r = await call("POST", "/api/auth/login", { tenant: "globex", body: { email: "otro@acme.com", password: "secreto1" } });
    expect(r.status).toBe(401);
  });
});

describe("Paquetes (TC-DB-04/05/06/10)", () => {
  let trackingId: string;
  let packageId: number;

  it("TC-DB-04: el admin crea paquete y el trackingId lo genera el servidor", async () => {
    const r = await call("POST", "/api/admin/packages", {
      headers: adminHeaders(acmeAdminId),
      body: { trackingId: "LO-QUE-MANDA-EL-CLIENTE", userId: acmeUserId, description: "Caja", weight: "2.5" },
    });
    expect(r.status).toBe(201);
    trackingId = r.json.package.trackingId;
    packageId = r.json.package.id;
    expect(trackingId).toMatch(/^#AC\d{8}-[A-Z2-9]{6}$/);
    expect(r.json.package.status).toBe("received_us");
    expect(r.json.package.receivedDate).toBeTruthy();
  });

  it("TC-DB-05: lista solo los paquetes del usuario", async () => {
    await call("POST", "/api/admin/packages", {
      headers: adminHeaders(acmeAdminId),
      body: { userId: acmeAdminId, description: "Ajeno", weight: "1" },
    });
    const r = await call("GET", `/api/packages/user/${acmeUserId}`);
    expect(r.json).toHaveLength(1);
    expect(r.json[0].trackingId).toBe(trackingId);
  });

  it("TC-DB-06: cambiar estado registra la fecha de ese estado (PATCH status)", async () => {
    const r = await call("PATCH", `/api/packages/${encodeURIComponent(trackingId)}/status`, {
      headers: adminHeaders(acmeAdminId),
      body: { status: "transit" },
    });
    expect(r.status).toBe(200);
    expect(r.json.status).toBe("transit");
    expect(r.json.transitDate).toBeTruthy();
  });

  it("TC-DB-06b: editar el paquete desde el admin tambien registra la fecha", async () => {
    const r = await call("PATCH", `/api/admin/packages/${packageId}`, {
      headers: adminHeaders(acmeAdminId),
      body: { description: "Caja", weight: "2.5", status: "arrived" },
    });
    expect(r.status).toBe(200);
    expect(r.json.package.arrivedDate).toBeTruthy();
  });

  it("TC-DB-10: paquete para usuario inexistente -> 404", async () => {
    const r = await call("POST", "/api/admin/packages", {
      headers: adminHeaders(acmeAdminId),
      body: { userId: 999999, description: "X", weight: "1" },
    });
    expect(r.status).toBe(404);
  });

  it("estado invalido -> 400 (API) y rechazado por la BD (CHECK)", async () => {
    const api = await call("PATCH", `/api/packages/${encodeURIComponent(trackingId)}/status`, {
      headers: adminHeaders(acmeAdminId),
      body: { status: "pending" }, // estado legacy: ya no existe
    });
    expect(api.status).toBe(400);
    await expect(
      db.insert(packages).values({ tenantId: acmeTenantId, trackingId: "#X1", userId: acmeUserId, description: "d", weight: "1", status: "volando" })
    ).rejects.toThrow();
  });
});

describe("Contactos y permisos (TC-DB-08/09)", () => {
  it("TC-DB-08: contacto publico sin autenticacion -> 201", async () => {
    const r = await call("POST", "/api/contact", {
      body: { firstName: "A", lastName: "B", email: "X@Y.com", type: "consulta", message: "hola" },
    });
    expect(r.status).toBe(201);
    expect(r.json.contact.email).toBe("x@y.com");
    expect(r.json.contact.resolved).toBe(false);
  });

  it("TC-DB-09: GET /api/contacts ya no existe y /api/admin/contacts exige credenciales", async () => {
    expect((await call("GET", "/api/contacts")).status).toBe(404);
    expect((await call("GET", "/api/admin/contacts")).status).toBe(401);
  });

  it("usuario normal con token valido -> 403", async () => {
    const r = await call("GET", "/api/admin/contacts", { headers: adminHeaders(acmeUserId) });
    expect(r.status).toBe(403);
  });

  it("admin marca contacto resuelto (boolean real)", async () => {
    const list = await call("GET", "/api/admin/contacts", { headers: adminHeaders(acmeAdminId) });
    const id = list.json[0].id;
    const r = await call("PATCH", `/api/admin/contacts/${id}/resolved`, {
      headers: adminHeaders(acmeAdminId),
      body: { resolved: true },
    });
    expect(r.status).toBe(200);
    expect(r.json.contact.resolved).toBe(true);
  });
});

describe("AISLAMIENTO ENTRE EMPRESAS", () => {
  let acmeTracking: string;

  beforeAll(async () => {
    const r = await call("POST", "/api/admin/packages", {
      headers: adminHeaders(acmeAdminId),
      body: { userId: acmeUserId, description: "Secreto de acme", weight: "9" },
    });
    acmeTracking = r.json.package.trackingId;
  });

  it("el admin de acme NO es admin en globex (su id no existe alli)", async () => {
    const r = await call("GET", "/api/admin/users", { tenant: "globex", headers: adminHeaders(acmeAdminId) });
    expect([403, 404]).toContain(r.status);
  });

  it("el listado admin de globex no incluye datos de acme", async () => {
    const pk = await call("GET", "/api/admin/packages", { tenant: "globex", headers: adminHeaders(globexAdminId) });
    expect(pk.status).toBe(200);
    expect(JSON.stringify(pk.json)).not.toContain("Secreto de acme");
    const us = await call("GET", "/api/admin/users", { tenant: "globex", headers: adminHeaders(globexAdminId) });
    expect(us.json.every((u: any) => u.tenantId === globexTenantId)).toBe(true);
    const ct = await call("GET", "/api/admin/contacts", { tenant: "globex", headers: adminHeaders(globexAdminId) });
    expect(ct.json).toHaveLength(0); // el contacto de acme no aparece
  });

  it("tracking publico: un paquete de acme no se ve desde globex", async () => {
    const ok = await call("GET", `/api/packages/track/${encodeURIComponent(acmeTracking)}`);
    expect(ok.status).toBe(200);
    const cross = await call("GET", `/api/packages/track/${encodeURIComponent(acmeTracking)}`, { tenant: "globex" });
    expect(cross.status).toBe(404);
  });

  it("el admin de globex no puede cambiar el estado de un paquete de acme", async () => {
    const r = await call("PATCH", `/api/packages/${encodeURIComponent(acmeTracking)}/status`, {
      tenant: "globex",
      headers: adminHeaders(globexAdminId),
      body: { status: "delivered" },
    });
    expect(r.status).toBe(404);
  });

  it("admin de globex no puede crear paquete para un usuario de acme", async () => {
    const r = await call("POST", "/api/admin/packages", {
      tenant: "globex",
      headers: adminHeaders(globexAdminId),
      body: { userId: acmeUserId, description: "X", weight: "1" },
    });
    expect(r.status).toBe(404);
  });

  it("la BD misma rechaza un paquete de globex ligado a un usuario de acme (FK compuesta)", async () => {
    await expect(
      db.insert(packages).values({ tenantId: globexTenantId, trackingId: "#CROSS-1", userId: acmeUserId, description: "d", weight: "1" })
    ).rejects.toThrow();
  });

  it("empresa inexistente -> 404", async () => {
    const r = await call("GET", "/api/packages/user/1", { tenant: "noexiste" });
    expect(r.status).toBe(404);
  });
});

describe("Utilidades", () => {
  it("generateTrackingId: formato correcto y sin colisiones en 5000 generaciones", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 5000; i++) seen.add(generateTrackingId("EV", new Date("2026-09-29T12:00:00Z")));
    expect(seen.size).toBe(5000);
    expect([...seen][0]).toMatch(/^#EV20260929-[A-Z2-9]{6}$/);
  });

  it("resolveSlug: subdominio, dominio base y valores raros", () => {
    expect(resolveSlug("globex.test.local")).toBe("globex");
    expect(resolveSlug("globex.test.local:5000")).toBe("globex");
    expect(resolveSlug("test.local")).toBe("acme"); // sin subdominio -> por defecto
    expect(resolveSlug("otrodominio.com")).toBe("acme");
    expect(resolveSlug("a.b.test.local")).toBe("b");
    expect(resolveSlug(undefined)).toBe("acme");
  });
});
