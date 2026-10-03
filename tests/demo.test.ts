import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { eq } from "drizzle-orm";
import { db, dbHandle } from "../server/db";
import { users, packages, contacts } from "../shared/schema";
import { ensureTenant } from "../server/storage";
import { seedDemoTenant } from "../server/demo-data";
import { DEMO_ACCOUNTS, DEMO_TENANT_SLUG } from "../shared/demo";
import { PACKAGE_STATUSES, STATUS_DATE_FIELD } from "../shared/package-status";
import { Client, startApp } from "./helpers";

let app: Awaited<ReturnType<typeof startApp>>;
let demoId: number;

beforeAll(async () => {
  await dbHandle.migrate();
  await ensureTenant({ slug: "acme", name: "Acme", idPrefix: "AC" }); // una empresa REAL, para comprobar el aislamiento
  demoId = (await seedDemoTenant({ slug: DEMO_TENANT_SLUG })).tenant.id;
  app = await startApp();
});
afterAll(async () => {
  await app.close();
  await dbHandle.close();
});

// El helper de tests usa hosts "<slug>.test.local" (TENANT_BASE_DOMAIN=test.local)
const demo = () => new Client(app.port, DEMO_TENANT_SLUG);

describe("tenant demo", () => {
  it("crea administrador, 8 clientes con planes distintos, pedidos en los 5 estados y mensajes variados", async () => {
    const all = await db.select().from(users).where(eq(users.tenantId, demoId));
    expect(all).toHaveLength(9);
    expect(all.filter((u) => u.isAdmin).map((u) => u.email)).toEqual([DEMO_ACCOUNTS.admin.email]);
    expect(new Set(all.map((u) => u.plan))).toEqual(new Set(["basic", "premium", "business"]));
    const pk = await db.select().from(packages).where(eq(packages.tenantId, demoId));
    expect(pk).toHaveLength(29);
    expect(new Set(pk.map((p) => p.status))).toEqual(new Set(PACKAGE_STATUSES)); // los 5 estados presentes
    const msgs = await db.select().from(contacts).where(eq(contacts.tenantId, demoId));
    expect(msgs).toHaveLength(8);
    expect(msgs.some((m) => m.resolved)).toBe(true);
    expect(msgs.some((m) => !m.resolved)).toBe(true);
    // los mensajes ligados a un pedido apuntan a un pedido REAL de la demo
    const trackings = new Set(pk.map((p) => p.trackingId));
    const linked = msgs.filter((m) => m.packageNumber);
    expect(linked.length).toBeGreaterThanOrEqual(3);
    expect(linked.every((m) => trackings.has(m.packageNumber!))).toBe(true);
  });

  it("cada pedido tiene el historial completo y en orden cronologico hasta su estado", async () => {
    for (const p of await db.select().from(packages).where(eq(packages.tenantId, demoId))) {
      const upTo = PACKAGE_STATUSES.indexOf(p.status as any);
      const dates = PACKAGE_STATUSES.slice(0, upTo + 1).map((s) => p[STATUS_DATE_FIELD[s]] as Date | null);
      expect(dates.every(Boolean)).toBe(true);
      const t = dates.map((d) => d!.getTime());
      expect([...t].sort((a, b) => a - b)).toEqual(t);
      expect(Math.max(...t)).toBeLessThanOrEqual(Date.now()); // nada "del futuro"
    }
  });

  it("las cuentas de demo inician sesion y ven sus datos; el admin entra al panel", async () => {
    const customer = demo();
    expect((await customer.login(DEMO_ACCOUNTS.customer.email, DEMO_ACCOUNTS.customer.password)).status).toBe(200);
    expect((await customer.get("/api/packages/mine")).json).toHaveLength(5);
    const locker = (await customer.get("/api/locker")).json;
    expect(locker.usAddress.line2).toBe("Suite EV00002");
    expect(locker.usAddress.phone).toContain("555"); // numero de ficcion

    const premium = demo();
    expect((await premium.login(DEMO_ACCOUNTS.premium.email, DEMO_ACCOUNTS.premium.password)).json.user.plan).toBe("premium");
    expect((await premium.get("/api/packages/mine")).json).toHaveLength(4);

    const admin = demo();
    expect((await admin.login(DEMO_ACCOUNTS.admin.email, DEMO_ACCOUNTS.admin.password)).status).toBe(200);
    expect((await admin.get("/api/admin/contacts")).json).toHaveLength(8);
    expect((await admin.get("/api/admin/packages")).json).toHaveLength(29);
    expect((await admin.get("/api/admin/users")).json).toHaveLength(9);
  });

  it("es idempotente: ejecutarlo de nuevo no duplica nada", async () => {
    expect((await seedDemoTenant({ slug: DEMO_TENANT_SLUG })).created).toBe(false);
    expect(await db.select().from(users).where(eq(users.tenantId, demoId))).toHaveLength(9);
    expect(await db.select().from(packages).where(eq(packages.tenantId, demoId))).toHaveLength(29);
  });

  it("los clientes de relleno no tienen un acceso conocido (solo las cuentas de demo publicadas)", async () => {
    for (const email of ["carlos.mendoza@ejemplo.com", "roberto.castillo@ejemplo.com"]) {
      for (const password of [DEMO_ACCOUNTS.customer.password, DEMO_ACCOUNTS.premium.password, DEMO_ACCOUNTS.admin.password]) {
        expect((await demo().login(email, password)).status).toBe(401);
      }
    }
  });

  it("--reset borra y recrea solo los datos de ese tenant (con sesiones abiertas incluidas)", async () => {
    const c = demo();
    await c.login(DEMO_ACCOUNTS.customer.email, DEMO_ACCOUNTS.customer.password);
    await new Client(app.port, "acme").register("real@acme.com"); // dato de una empresa real: no debe tocarse

    const r = await seedDemoTenant({ slug: DEMO_TENANT_SLUG, reset: true });
    expect(r.created).toBe(true);
    expect((await c.get("/api/auth/me")).status).toBe(401); // su sesion se cerro con el reset
    expect(await db.select().from(packages).where(eq(packages.tenantId, demoId))).toHaveLength(29);
    const boxes = (await db.select().from(users).where(eq(users.tenantId, demoId))).map((u) => u.mailboxId).sort();
    expect(boxes).toHaveLength(9);
    expect(new Set(boxes).size).toBe(9); // sin casilleros repetidos
    expect(boxes[0]).toBe("#EV00001"); // contador reiniciado

    const acme = await db.select().from(users); // usuarios de TODAS las empresas
    expect(acme.some((u) => u.email === "real@acme.com")).toBe(true);
  });

  it("AISLAMIENTO: las cuentas de demo NO existen en una empresa real", async () => {
    const r = await new Client(app.port, "acme").login(DEMO_ACCOUNTS.admin.email, DEMO_ACCOUNTS.admin.password);
    expect(r.status).toBe(401);
  });
});
