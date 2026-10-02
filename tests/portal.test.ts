import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { eq } from "drizzle-orm";
import { db, dbHandle } from "../server/db";
import { tenants } from "../shared/schema";
import { ensureTenant, updateTenantLocker } from "../server/storage";
import { clearTenantCache } from "../server/tenant";
import { lockerInfoSchema } from "../shared/validation";
import { Client, startApp } from "./helpers";

let app: Awaited<ReturnType<typeof startApp>>;
let ana: Client, luis: Client, gina: Client, anon: Client;
let acmeId: number, globexId: number;

const ACME_LOCKER = {
  usWarehouse: { line1: "100 Acme Warehouse Rd", suiteLabel: "Suite", city: "Miami", state: "FL", zip: "33101", country: "USA", phone: "+1 305 111 1111" },
  pickup: { name: "Acme Panamá", line1: "Calle 50", city: "Ciudad de Panamá", hours: [{ label: "Lunes - Viernes", value: "8:00 - 17:00" }] },
};

beforeAll(async () => {
  await dbHandle.migrate();
  acmeId = (await ensureTenant({ slug: "acme", name: "Acme Casilleros", idPrefix: "AC" })).id;
  globexId = (await ensureTenant({ slug: "globex", name: "Globex Courier", idPrefix: "GX" })).id;
  app = await startApp();
  anon = new Client(app.port, "acme");
  ana = new Client(app.port, "acme");
  luis = new Client(app.port, "acme");
  gina = new Client(app.port, "globex");
  await ana.register("ana@acme.com", "Ana");
  await luis.register("luis@acme.com", "Luis");
  await gina.register("gina@globex.com", "Gina");
  for (const [c, e] of [[ana, "ana@acme.com"], [luis, "luis@acme.com"], [gina, "gina@globex.com"]] as const) await c.login(e);
});

afterAll(async () => {
  await app.close();
  await dbHandle.close();
});

describe("GET /api/tenant (marca publica)", () => {
  it("devuelve solo datos publicos de la empresa del Host, sin la configuracion interna", async () => {
    const r = await anon.get("/api/tenant");
    expect(r.status).toBe(200);
    expect(r.json).toEqual({ slug: "acme", name: "Acme Casilleros", logoUrl: null, primaryColor: null });
    expect((await new Client(app.port, "globex").get("/api/tenant")).json.name).toBe("Globex Courier");
  });
});

describe("GET /api/locker", () => {
  it("exige sesion", async () => {
    expect((await anon.get("/api/locker")).status).toBe(401);
  });

  it("empresa sin configurar: devuelve el casillero pero sin direccion ni retiro", async () => {
    const r = await ana.get("/api/locker");
    expect(r.status).toBe(200);
    expect(r.json).toMatchObject({ tenantName: "Acme Casilleros", mailboxId: "#AC00001", recipient: "Ana Prueba", usAddress: null, pickup: null });
  });

  it("personaliza la direccion con el nombre y el casillero de CADA usuario", async () => {
    await updateTenantLocker(acmeId, ACME_LOCKER);
    clearTenantCache();
    const a = (await ana.get("/api/locker")).json;
    const l = (await luis.get("/api/locker")).json;
    expect(a.usAddress).toEqual({
      name: "Ana Prueba", line1: "100 Acme Warehouse Rd", line2: "Suite AC00001",
      city: "Miami", state: "FL", zip: "33101", country: "USA", phone: "+1 305 111 1111",
    });
    expect(l.usAddress.name).toBe("Luis Prueba");
    expect(l.usAddress.line2).toBe("Suite AC00002");
    expect(a.pickup.name).toBe("Acme Panamá");
    expect(a.pickup.hours).toEqual([{ label: "Lunes - Viernes", value: "8:00 - 17:00" }]);
  });

  it("no acepta parametros para ver el casillero de otro usuario", async () => {
    const r = await ana.get("/api/locker?userId=2&mailboxId=%23AC00002");
    expect(r.json.mailboxId).toBe("#AC00001");
    expect(r.json.recipient).toBe("Ana Prueba");
  });

  it("AISLAMIENTO: otra empresa no ve la configuracion de acme", async () => {
    const g = (await gina.get("/api/locker")).json;
    expect(g.tenantName).toBe("Globex Courier");
    expect(g.usAddress).toBeNull(); // globex no configuro nada
    expect(JSON.stringify(g)).not.toContain("Acme Warehouse");

    await updateTenantLocker(globexId, { usWarehouse: { line1: "9 Globex Ave", suiteLabel: "Box", city: "Doral", state: "FL", zip: "33172", country: "USA" } });
    clearTenantCache();
    const g2 = (await gina.get("/api/locker")).json;
    expect(g2.usAddress.line2).toBe("Box GX00001");
    expect(JSON.stringify((await ana.get("/api/locker")).json)).not.toContain("Globex Ave");
  });

  it("configuracion guardada corrupta se trata como 'sin configurar' (no rompe el sitio)", async () => {
    await db.update(tenants).set({ lockerInfo: { usWarehouse: { line1: 123 } } as any }).where(eq(tenants.id, acmeId));
    clearTenantCache();
    const r = await ana.get("/api/locker");
    expect(r.status).toBe(200);
    expect(r.json.usAddress).toBeNull();
  });
});

describe("lockerInfoSchema", () => {
  it("aplica valores por defecto y rechaza datos incompletos o enormes", () => {
    const ok = lockerInfoSchema.parse({ usWarehouse: { line1: "x", city: "Miami", state: "FL", zip: "33101" } });
    expect(ok.usWarehouse?.suiteLabel).toBe("Suite");
    expect(ok.usWarehouse?.country).toBe("USA");
    expect(lockerInfoSchema.safeParse({ usWarehouse: { city: "Miami", state: "FL", zip: "1" } }).success).toBe(false);
    expect(lockerInfoSchema.safeParse({ pickup: { name: "a", line1: "b", email: "no-es-correo" } }).success).toBe(false);
    expect(lockerInfoSchema.safeParse({ pickup: { name: "a", line1: "x".repeat(201) } }).success).toBe(false);
    expect(lockerInfoSchema.safeParse({}).success).toBe(true);
  });
});
