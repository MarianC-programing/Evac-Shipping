import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { eq } from "drizzle-orm";
import { db, dbHandle } from "../server/db";
import { users, packages } from "../shared/schema";
import { ensureTenant, generateTrackingId } from "../server/storage";
import { resolveSlug } from "../server/tenant";
import { Client, startApp } from "./helpers";

let app: Awaited<ReturnType<typeof startApp>>;
let acmeTenantId: number;
let globexTenantId: number;

// Clientes con "navegador" propio (cookie jar): anonimos y autenticados
let acme: Client; // anonimo en acme
let globex: Client; // anonimo en globex
let acmeAdmin: Client;
let acmeUser: Client;
let globexAdmin: Client;
let acmeAdminId: number, acmeUserId: number, globexAdminId: number;

beforeAll(async () => {
  await dbHandle.migrate();
  acmeTenantId = (await ensureTenant({ slug: "acme", name: "Acme Casilleros", idPrefix: "AC" })).id;
  globexTenantId = (await ensureTenant({ slug: "globex", name: "Globex Courier", idPrefix: "GX" })).id;
  app = await startApp();
  acme = new Client(app.port, "acme");
  globex = new Client(app.port, "globex");
  acmeAdmin = new Client(app.port, "acme");
  acmeUser = new Client(app.port, "acme");
  globexAdmin = new Client(app.port, "globex");
});

afterAll(async () => {
  await app.close();
  await dbHandle.close();
});

describe("Registro y login (TC-DB-01/02/03/07)", () => {
  it("TC-DB-01: registra usuario con casillero consecutivo por empresa", async () => {
    const a = await acme.register("admin@acme.com", "Admin");
    expect(a.status).toBe(201);
    expect(a.json.user.mailboxId).toBe("#AC00001");
    expect(a.json.user.password).toBeUndefined();
    acmeAdminId = a.json.user.id;
    expect(a.setCookie).toHaveLength(0); // registrarse no inicia sesion

    const b = await acme.register("cliente@acme.com", "Cliente");
    expect(b.json.user.mailboxId).toBe("#AC00002");
    acmeUserId = b.json.user.id;
  });

  it("cada empresa tiene su propio contador y prefijo", async () => {
    const g = await globex.register("admin@globex.com", "GAdmin");
    expect(g.json.user.mailboxId).toBe("#GX00001");
    globexAdminId = g.json.user.id;
    await db.update(users).set({ isAdmin: true }).where(eq(users.id, acmeAdminId));
    await db.update(users).set({ isAdmin: true }).where(eq(users.id, globexAdminId));
  });

  it("TC-DB-07: email duplicado (aunque cambie mayusculas) -> 400 y NO consume casillero", async () => {
    expect((await acme.register("CLIENTE@Acme.com")).status).toBe(400);
    const next = await acme.register("otro@acme.com");
    expect(next.json.user.mailboxId).toBe("#AC00003");
  });

  it("el mismo email SI puede existir en otra empresa", async () => {
    expect((await globex.register("cliente@acme.com")).status).toBe(201);
  });

  it("TC-DB-02: login correcto (email insensible a mayusculas) inicia sesion", async () => {
    const r = await acmeUser.login("Cliente@ACME.com");
    expect(r.status).toBe(200);
    expect(r.json.user.email).toBe("cliente@acme.com");
    expect(acmeUser.sid).toBeTruthy();
    expect((await acmeAdmin.login("admin@acme.com")).status).toBe(200);
    expect((await globexAdmin.login("admin@globex.com")).status).toBe(200);
  });

  it("TC-DB-03: credenciales incorrectas -> 401 y sin cookie", async () => {
    const c = new Client(app.port, "acme");
    const r = await c.login("cliente@acme.com", "mala");
    expect(r.status).toBe(401);
    expect(c.sid).toBeUndefined();
  });

  it("un usuario de acme NO puede iniciar sesion en globex", async () => {
    const r = await new Client(app.port, "globex").login("otro@acme.com");
    expect(r.status).toBe(401);
  });
});

describe("Paquetes (TC-DB-04/05/06/10)", () => {
  let trackingId: string;
  let packageId: number;

  it("TC-DB-04: el admin crea paquete y el trackingId lo genera el servidor", async () => {
    const r = await acmeAdmin.post("/api/admin/packages", {
      trackingId: "LO-QUE-MANDA-EL-CLIENTE",
      userId: acmeUserId,
      description: "Caja",
      weight: "2.5",
    });
    expect(r.status).toBe(201);
    trackingId = r.json.package.trackingId;
    packageId = r.json.package.id;
    expect(trackingId).toMatch(/^#AC\d{8}-[A-Z2-9]{6}$/);
    expect(r.json.package.status).toBe("received_us");
    expect(r.json.package.receivedDate).toBeTruthy();
  });

  it("TC-DB-05: /mine lista solo los paquetes del usuario autenticado", async () => {
    await acmeAdmin.post("/api/admin/packages", { userId: acmeAdminId, description: "Ajeno", weight: "1" });
    const r = await acmeUser.get("/api/packages/mine");
    expect(r.status).toBe(200);
    expect(r.json).toHaveLength(1);
    expect(r.json[0].trackingId).toBe(trackingId);
  });

  it("TC-DB-06: cambiar estado registra la fecha de ese estado (PATCH status)", async () => {
    const r = await acmeAdmin.patch(`/api/packages/${encodeURIComponent(trackingId)}/status`, { status: "transit" });
    expect(r.status).toBe(200);
    expect(r.json.status).toBe("transit");
    expect(r.json.transitDate).toBeTruthy();
  });

  it("TC-DB-06b: editar el paquete desde el admin tambien registra la fecha", async () => {
    const r = await acmeAdmin.patch(`/api/admin/packages/${packageId}`, { description: "Caja", weight: "2.5", status: "arrived" });
    expect(r.status).toBe(200);
    expect(r.json.package.arrivedDate).toBeTruthy();
  });

  it("TC-DB-10: paquete para usuario inexistente -> 404", async () => {
    const r = await acmeAdmin.post("/api/admin/packages", { userId: 999999, description: "X", weight: "1" });
    expect(r.status).toBe(404);
  });

  it("estado invalido -> 400 (API) y rechazado por la BD (CHECK)", async () => {
    const api = await acmeAdmin.patch(`/api/packages/${encodeURIComponent(trackingId)}/status`, { status: "pending" });
    expect(api.status).toBe(400);
    await expect(
      db.insert(packages).values({ tenantId: acmeTenantId, trackingId: "#X1", userId: acmeUserId, description: "d", weight: "1", status: "volando" })
    ).rejects.toThrow();
  });
});

describe("Contactos y permisos (TC-DB-08/09)", () => {
  it("TC-DB-08: contacto publico sin autenticacion -> 201", async () => {
    const r = await acme.post("/api/contact", { firstName: "A", lastName: "B", email: "X@Y.com", type: "consulta", message: "hola" });
    expect(r.status).toBe(201);
    expect(r.json.contact.email).toBe("x@y.com");
    expect(r.json.contact.resolved).toBe(false);
  });

  it("TC-DB-09: GET /api/contacts ya no existe y /api/admin/contacts exige sesion de admin", async () => {
    expect((await acme.get("/api/contacts")).status).toBe(404);
    expect((await acme.get("/api/admin/contacts")).status).toBe(401);
  });

  it("usuario normal con sesion valida -> 403", async () => {
    expect((await acmeUser.get("/api/admin/contacts")).status).toBe(403);
  });

  it("admin marca contacto resuelto (boolean real)", async () => {
    const list = await acmeAdmin.get("/api/admin/contacts");
    const r = await acmeAdmin.patch(`/api/admin/contacts/${list.json[0].id}/resolved`, { resolved: true });
    expect(r.status).toBe(200);
    expect(r.json.contact.resolved).toBe(true);
  });
});

describe("AISLAMIENTO ENTRE EMPRESAS", () => {
  let acmeTracking: string;

  beforeAll(async () => {
    const r = await acmeAdmin.post("/api/admin/packages", { userId: acmeUserId, description: "Secreto de acme", weight: "9" });
    acmeTracking = r.json.package.trackingId;
  });

  it("la sesion de admin de acme NO funciona en globex", async () => {
    const r = await acmeAdmin.request("GET", "/api/admin/users", { tenant: "globex" });
    expect(r.status).toBe(401);
  });

  it("el listado admin de globex no incluye datos de acme", async () => {
    const pk = await globexAdmin.get("/api/admin/packages");
    expect(pk.status).toBe(200);
    expect(JSON.stringify(pk.json)).not.toContain("Secreto de acme");
    const us = await globexAdmin.get("/api/admin/users");
    expect(us.json.every((u: any) => u.tenantId === globexTenantId)).toBe(true);
    expect((await globexAdmin.get("/api/admin/contacts")).json).toHaveLength(0);
  });

  it("tracking publico: un paquete de acme no se ve desde globex", async () => {
    expect((await acme.get(`/api/packages/track/${encodeURIComponent(acmeTracking)}`)).status).toBe(200);
    expect((await globex.get(`/api/packages/track/${encodeURIComponent(acmeTracking)}`)).status).toBe(404);
  });

  it("el admin de globex no puede cambiar el estado de un paquete de acme", async () => {
    const r = await globexAdmin.patch(`/api/packages/${encodeURIComponent(acmeTracking)}/status`, { status: "delivered" });
    expect(r.status).toBe(404);
  });

  it("admin de globex no puede crear paquete para un usuario de acme", async () => {
    const r = await globexAdmin.post("/api/admin/packages", { userId: acmeUserId, description: "X", weight: "1" });
    expect(r.status).toBe(404);
  });

  it("la BD misma rechaza un paquete de globex ligado a un usuario de acme (FK compuesta)", async () => {
    await expect(
      db.insert(packages).values({ tenantId: globexTenantId, trackingId: "#CROSS-1", userId: acmeUserId, description: "d", weight: "1" })
    ).rejects.toThrow();
  });

  it("empresa inexistente -> 404", async () => {
    expect((await new Client(app.port, "noexiste").get("/api/auth/me")).status).toBe(404);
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
    expect(resolveSlug("test.local")).toBe("acme");
    expect(resolveSlug("otrodominio.com")).toBe("acme");
    expect(resolveSlug("a.b.test.local")).toBe("b");
    expect(resolveSlug(undefined)).toBe("acme");
  });
});
