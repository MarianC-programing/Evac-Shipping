import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createHmac } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, dbHandle } from "../server/db";
import { users, sessions } from "../shared/schema";
import { ensureTenant } from "../server/storage";
import { sessionStore } from "../server/auth";
import { Client, startApp } from "./helpers";

let app: Awaited<ReturnType<typeof startApp>>;
let admin: Client, alice: Client, bob: Client, anon: Client;
let aliceId: number, bobId: number, adminId: number;
let alicePackage: { id: number; trackingId: string };

/** Ejecuta `fn` con variables de entorno cambiadas y las restaura despues. */
async function withEnv<T>(vars: Record<string, string>, fn: () => Promise<T>): Promise<T> {
  const old: Record<string, string | undefined> = {};
  for (const k of Object.keys(vars)) { old[k] = process.env[k]; process.env[k] = vars[k]; }
  try { return await fn(); }
  finally { for (const k of Object.keys(vars)) old[k] === undefined ? delete process.env[k] : (process.env[k] = old[k]); }
}

beforeAll(async () => {
  await dbHandle.migrate();
  await ensureTenant({ slug: "acme", name: "Acme", idPrefix: "AC" });
  await ensureTenant({ slug: "globex", name: "Globex", idPrefix: "GX" });
  app = await startApp();

  anon = new Client(app.port, "acme");
  admin = new Client(app.port, "acme");
  alice = new Client(app.port, "acme");
  bob = new Client(app.port, "acme");

  adminId = (await anon.register("admin@acme.com", "Admin")).json.user.id;
  aliceId = (await anon.register("alice@acme.com", "Alice")).json.user.id;
  bobId = (await anon.register("bob@acme.com", "Bob")).json.user.id;
  await db.update(users).set({ isAdmin: true }).where(eq(users.id, adminId));
  for (const [c, e] of [[admin, "admin@acme.com"], [alice, "alice@acme.com"], [bob, "bob@acme.com"]] as const) await c.login(e);

  const p = await admin.post("/api/admin/packages", { userId: aliceId, description: "Laptop privada", weight: "4", });
  alicePackage = p.json.package;
});

afterAll(async () => {
  await app.close();
  await dbHandle.close();
});

describe("Cookie de sesion", () => {
  it("es HttpOnly, SameSite=Lax, con expiracion, y no se entrega a visitantes anonimos", async () => {
    const c = new Client(app.port, "acme");
    const visit = await c.get("/api/auth/me");
    expect(visit.status).toBe(401);
    expect(visit.setCookie).toHaveLength(0); // saveUninitialized=false

    const r = await c.login("alice@acme.com");
    const line = r.setCookie.find((l) => l.startsWith("evac.sid="))!;
    expect(line).toMatch(/HttpOnly/i);
    expect(line).toMatch(/SameSite=Lax/i);
    expect(line).toMatch(/Path=\//i);
    expect(line).toMatch(/Expires=/i);
  });

  it("la respuesta del login y /me nunca incluyen la contrasena", async () => {
    const me = await alice.get("/api/auth/me");
    expect(me.status).toBe(200);
    expect(JSON.stringify(me.json)).not.toMatch(/password|\$2[aby]\$/);
    const list = await admin.get("/api/admin/users");
    expect(JSON.stringify(list.json)).not.toMatch(/password|\$2[aby]\$/);
  });

  it("logout destruye la sesion en el SERVIDOR: reusar la cookie robada ya no sirve", async () => {
    const c = new Client(app.port, "acme");
    await c.login("bob@acme.com");
    const stolen = c.sid!;
    expect((await c.get("/api/auth/me")).status).toBe(200);
    await c.post("/api/auth/logout");
    expect(c.sid).toBeUndefined();

    const replay = new Client(app.port, "acme");
    replay.cookies.set("evac.sid", stolen);
    expect((await replay.get("/api/auth/me")).status).toBe(401);
  });

  it("session fixation: al iniciar sesion el id cambia y el anterior queda invalido", async () => {
    const c = new Client(app.port, "acme");
    await c.login("bob@acme.com");
    const before = c.sid!;
    await c.login("bob@acme.com"); // segundo login enviando la cookie anterior
    expect(c.sid).not.toBe(before);

    const old = new Client(app.port, "acme");
    old.cookies.set("evac.sid", before);
    expect((await old.get("/api/auth/me")).status).toBe(401);
  });

  it("una cookie con firma falsificada se ignora", async () => {
    const c = new Client(app.port, "acme");
    c.cookies.set("evac.sid", "s%3Aabc123.firmafalsa");
    expect((await c.get("/api/auth/me")).status).toBe(401);
  });

  it("la sesion de una empresa no vale en otra", async () => {
    const c = new Client(app.port, "acme");
    await c.login("alice@acme.com");
    expect((await c.request("GET", "/api/auth/me", { tenant: "globex" })).status).toBe(401);
    expect((await c.get("/api/auth/me")).status).toBe(401); // y se invalido al detectar el cruce
  });
});

describe("Autorizacion: ya no se confia en nada que envie el cliente", () => {
  it("IDOR cerrado: no existen rutas para pedir paquetes por id de usuario", async () => {
    expect((await bob.get(`/api/packages/user/${aliceId}`)).status).toBe(404);
    expect((await bob.get(`/api/packages/${aliceId}`)).status).toBe(404);
    expect((await anon.get(`/api/packages/${aliceId}`)).status).toBe(404);
  });

  it("/mine devuelve solo lo propio: bob no ve el paquete de alice", async () => {
    expect((await bob.get("/api/packages/mine")).json).toHaveLength(0);
    const mine = await alice.get("/api/packages/mine");
    expect(mine.json.map((p: any) => p.id)).toEqual([alicePackage.id]);
    expect((await anon.get("/api/packages/mine")).status).toBe(401);
  });

  it("los headers x-admin-token / x-user-id del sistema anterior no otorgan nada", async () => {
    const forged = { "x-admin-token": "cualquiera", "x-user-id": String(adminId) };
    expect((await anon.get("/api/admin/users", { headers: forged })).status).toBe(401);
    expect((await bob.get("/api/admin/users", { headers: forged })).status).toBe(403);
  });

  it("rutas admin: anonimo 401, usuario normal 403, admin 200", async () => {
    for (const path of ["/api/admin/users", "/api/admin/packages", "/api/admin/contacts"]) {
      expect((await anon.get(path)).status).toBe(401);
      expect((await bob.get(path)).status).toBe(403);
      expect((await admin.get(path)).status).toBe(200);
    }
    expect((await bob.patch(`/api/admin/packages/${alicePackage.id}`, { description: "x", weight: "1", status: "ready" })).status).toBe(403);
    expect((await bob.patch(`/api/packages/${encodeURIComponent(alicePackage.trackingId)}/status`, { status: "delivered" })).status).toBe(403);
  });

  it("quitar el rol admin tiene efecto inmediato (se relee de la BD en cada peticion)", async () => {
    const c = new Client(app.port, "acme");
    await c.login("bob@acme.com");
    await db.update(users).set({ isAdmin: true }).where(eq(users.id, bobId));
    expect((await c.get("/api/admin/users")).status).toBe(200);
    await db.update(users).set({ isAdmin: false }).where(eq(users.id, bobId));
    expect((await c.get("/api/admin/users")).status).toBe(403);
  });

  it("login fallido no distingue entre email inexistente y contrasena incorrecta", async () => {
    const a = await anon.login("noexiste@acme.com", "secreto1");
    const b = await anon.login("alice@acme.com", "incorrecta");
    expect(a.status).toBe(401);
    expect(b.status).toBe(401);
    expect(a.json).toEqual(b.json);
  });
});

describe("Anti-CSRF: verificacion de origen", () => {
  it("rechaza escrituras con Origin de otro sitio (aunque traigan cookie valida)", async () => {
    const r = await alice.post("/api/contact", { firstName: "a", lastName: "b", email: "a@b.com", type: "x", message: "m" }, { headers: { origin: "https://evil.example" } });
    expect(r.status).toBe(403);
    expect((await alice.post("/api/auth/logout", undefined, { headers: { origin: "https://evil.example" } })).status).toBe(403);
    expect((await alice.get("/api/auth/me")).status).toBe(200); // sigue con sesion
  });

  it("acepta el mismo origen y las lecturas", async () => {
    const ok = await alice.post("/api/contact", { firstName: "a", lastName: "b", email: "a@b.com", type: "x", message: "m" }, { headers: { origin: "http://acme.test.local" } });
    expect(ok.status).toBe(201);
    expect((await alice.get("/api/auth/me", { headers: { origin: "https://evil.example" } })).status).toBe(200);
  });
});

describe("Validacion Zod en todos los endpoints", () => {
  it("admin crear paquete: userId no numerico, textos vacios o enormes, estado invalido -> 400", async () => {
    const bad = [
      { userId: "abc", description: "d", weight: "1" },
      { userId: aliceId, description: "", weight: "1" },
      { userId: aliceId, description: "x".repeat(501), weight: "1" },
      { userId: aliceId, description: "d", weight: "1", status: "volando" },
      { description: "d", weight: "1" },
    ];
    for (const body of bad) expect((await admin.post("/api/admin/packages", body)).status).toBe(400);
  });

  it("admin crear paquete: los campos extra (trackingId) se descartan", async () => {
    const r = await admin.post("/api/admin/packages", { userId: aliceId, description: "ok", weight: "1", trackingId: "#MIO", cost: "999", tenantId: 99 });
    expect(r.status).toBe(201);
    expect(r.json.package.trackingId).not.toBe("#MIO");
    expect(r.json.package.cost).toBeNull();
    expect(r.json.package.tenantId).not.toBe(99);
  });

  it("ids de URL invalidos -> 400 y contacto 'resolved' no booleano -> 400", async () => {
    expect((await admin.patch("/api/admin/packages/abc", { description: "d", weight: "1", status: "ready" })).status).toBe(400);
    expect((await admin.patch("/api/admin/packages/-5", { description: "d", weight: "1", status: "ready" })).status).toBe(400);
    expect((await admin.patch("/api/admin/contacts/1/resolved", { resolved: "si" })).status).toBe(400);
    expect((await admin.patch("/api/admin/contacts/1/resolved", {})).status).toBe(400);
  });

  it("contacto y registro: mensajes y nombres enormes -> 400", async () => {
    const big = await anon.post("/api/contact", { firstName: "a", lastName: "b", email: "a@b.com", type: "x", message: "m".repeat(5001) });
    expect(big.status).toBe(400);
    const name = await anon.register("largo@acme.com", "N".repeat(101));
    expect(name.status).toBe(400);
  });

  it("JSON mal formado -> 400 generico y cuerpo gigante -> 413, sin filtrar detalles", async () => {
    const r = await anon.request("POST", "/api/auth/login", { rawBody: "{no es json" });
    expect(r.status).toBe(400);
    expect(JSON.stringify(r.json)).not.toMatch(/Unexpected|SyntaxError|at /);
    const huge = await anon.request("POST", "/api/contact", { rawBody: JSON.stringify({ message: "x".repeat(200_000) }) });
    expect(huge.status).toBe(413);
  });
});

describe("Rastreo publico", () => {
  it("expone solo estado y fechas: nunca cliente, costo, peso ni descripcion", async () => {
    const r = await anon.get(`/api/packages/track/${encodeURIComponent(alicePackage.trackingId)}`);
    expect(r.status).toBe(200);
    expect(Object.keys(r.json).sort()).toEqual(
      ["arrivedDate", "deliveredDate", "estimatedDate", "readyDate", "receivedDate", "status", "trackingId", "transitDate"]
    );
    expect(JSON.stringify(r.json)).not.toContain("Laptop privada");
  });
});

describe("Limite de intentos (fuerza bruta)", () => {
  it("bloquea una cuenta tras N fallos aunque cambie la IP, sin afectar a otras cuentas", async () => {
    await withEnv({ RATE_LIMIT_LOGIN_ACCOUNT: "3" }, async () => {
      const limited = await startApp();
      try {
        const c = new Client(limited.port, "acme");
        for (let i = 0; i < 3; i++) expect((await c.login("alice@acme.com", "mala")).status).toBe(401);
        const blocked = await c.login("alice@acme.com", "mala");
        expect(blocked.status).toBe(429);
        expect(blocked.json.message).toMatch(/Demasiados intentos/);
        // incluso con la contrasena correcta, la cuenta sigue bloqueada mientras dure la ventana
        expect((await c.login("alice@acme.com")).status).toBe(429);
        // otra cuenta no se ve afectada
        expect((await c.login("bob@acme.com")).status).toBe(200);
      } finally { await limited.close(); }
    });
  });

  it("los logins correctos no consumen el limite", async () => {
    await withEnv({ RATE_LIMIT_LOGIN_ACCOUNT: "2" }, async () => {
      const limited = await startApp();
      try {
        const c = new Client(limited.port, "acme");
        for (let i = 0; i < 6; i++) expect((await c.login("bob@acme.com")).status).toBe(200);
      } finally { await limited.close(); }
    });
  });

  it("limita el envio masivo de formularios de contacto", async () => {
    await withEnv({ RATE_LIMIT_CONTACT: "2" }, async () => {
      const limited = await startApp();
      try {
        const c = new Client(limited.port, "acme");
        const body = { firstName: "a", lastName: "b", email: "a@b.com", type: "x", message: "spam" };
        expect((await c.post("/api/contact", body)).status).toBe(201);
        expect((await c.post("/api/contact", body)).status).toBe(201);
        expect((await c.post("/api/contact", body)).status).toBe(429);
      } finally { await limited.close(); }
    });
  });
});

describe("Sesiones en la base de datos", () => {
  it("se guardan con user_id y se pueden revocar todas las de un usuario", async () => {
    const a = new Client(app.port, "acme"), b = new Client(app.port, "acme");
    await a.login("bob@acme.com");
    await b.login("bob@acme.com");
    const rows = await db.select().from(sessions).where(eq(sessions.userId, bobId));
    expect(rows.length).toBeGreaterThanOrEqual(2);

    await sessionStore.destroyAllForUser(bobId);
    expect((await a.get("/api/auth/me")).status).toBe(401);
    expect((await b.get("/api/auth/me")).status).toBe(401);
    expect(await db.select().from(sessions).where(eq(sessions.userId, bobId))).toHaveLength(0);
  });

  it("las sesiones vencidas no autentican y prune() las borra", async () => {
    await db.insert(sessions).values({ sid: "vencida-1", sess: { cookie: {}, userId: aliceId, tenantId: 1 }, expire: new Date(Date.now() - 1000), userId: aliceId });
    const c = new Client(app.port, "acme");
    // Cookie firmada como lo hace express-session: "s:" + sid + "." + HMAC-SHA256 en base64 sin relleno
    const sig = createHmac("sha256", process.env.SESSION_SECRET!).update("vencida-1").digest("base64").replace(/=+$/, "");
    c.cookies.set("evac.sid", encodeURIComponent(`s:vencida-1.${sig}`));
    expect((await c.get("/api/auth/me")).status).toBe(401);
    await sessionStore.prune();
    expect(await db.select().from(sessions).where(eq(sessions.sid, "vencida-1"))).toHaveLength(0);
  });
});

describe("Cabeceras de seguridad (modo produccion)", () => {
  it("CSP estricta, HSTS, nosniff, sin x-powered-by y cookie Secure", async () => {
    await withEnv({ NODE_ENV: "production" }, async () => {
      const prod = await startApp();
      // Detras del proxy de Vercel la conexion llega como https: x-forwarded-proto lo indica (trust proxy activo en produccion)
      const r2 = await new Client(prod.port, "acme").request("POST", "/api/auth/login", {
        body: { email: "alice@acme.com", password: "secreto1" },
        headers: { "x-forwarded-proto": "https" },
      });
      expect(r2.status).toBe(200);
      const h = r2.headers;
      expect(h["content-security-policy"]).toContain("default-src 'self'");
      expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
      expect(h["content-security-policy"]).toContain("object-src 'none'");
      expect(h["content-security-policy"]).toMatch(/script-src 'self' https:\/\/www\.googletagmanager\.com;/);
      expect(h["strict-transport-security"]).toBeTruthy();
      expect(h["x-content-type-options"]).toBe("nosniff");
      expect(h["x-powered-by"]).toBeUndefined();
      const cookie = r2.setCookie.find((l) => l.startsWith("evac.sid="));
      expect(cookie).toMatch(/Secure/i);
      await prod.close();
    });
  });
});
