import { randomBytes } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { tenants, users, packages, contacts, sessions } from "@shared/schema";
import { DEMO_ACCOUNTS } from "@shared/demo";
import { PACKAGE_STATUSES, type PackageStatus } from "@shared/package-status";
import type { LockerInfo } from "@shared/validation";
import { db } from "./db";
import { ensureTenant, updateTenantLocker, createUser, createPackage, updatePackageStatus, createContact, updateContactResolved, getUserByEmail } from "./storage";

/** Direccion de EJEMPLO (telefono 555-01xx: rango reservado para ficcion). */
export const DEMO_LOCKER: LockerInfo = {
  usWarehouse: { line1: "1234 Commerce Way", suiteLabel: "Suite", city: "Miami", state: "FL", zip: "33172", country: "USA", phone: "+1 305 555 0142" },
  pickup: {
    name: "Oficina Principal",
    line1: "Av. Balboa, Torre de las Américas",
    line2: "Piso 15, Oficina 1502",
    city: "Ciudad de Panamá",
    phone: "+507 6789-1234",
    email: "info@evac.com.pa",
    hours: [
      { label: "Lunes - Viernes", value: "8:00 AM - 6:00 PM" },
      { label: "Sábados", value: "9:00 AM - 2:00 PM" },
      { label: "Domingos", value: "Cerrado" },
    ],
  },
};

type DemoPackage = { description: string; weight: string; status: PackageStatus; ageDays: number };
type DemoCustomer = { firstName: string; lastName: string; email: string; phone: string; plan: "basic" | "premium" | "business"; sinceDays: number; packages: DemoPackage[]; password?: string };

const DAY = 86_400_000;

/** Cliente principal de la demo: un pedido en cada estado (el mas antiguo es el entregado). */
const MARIA: DemoCustomer = {
  firstName: "María", lastName: "González", email: DEMO_ACCOUNTS.customer.email, phone: "+507 6000-0100", plan: "basic", sinceDays: 60, password: DEMO_ACCOUNTS.customer.password,
  packages: [
    { description: "Zapatillas deportivas", weight: "1.8 lb", status: "received_us", ageDays: 2 },
    { description: "Laptop 14 pulgadas", weight: "4.5 lb", status: "transit", ageDays: 5 },
    { description: "Ropa y accesorios", weight: "6.2 lb", status: "arrived", ageDays: 8 },
    { description: "Audífonos inalámbricos", weight: "0.9 lb", status: "ready", ageDays: 10 },
    { description: "Libros (3)", weight: "3.1 lb", status: "delivered", ageDays: 16 },
  ],
};

/** Cliente con plan Premium, tambien con acceso directo desde el login. */
const SOFIA: DemoCustomer = {
  firstName: "Sofía", lastName: "Ramírez", email: DEMO_ACCOUNTS.premium.email, phone: "+507 6000-0101", plan: "premium", sinceDays: 90, password: DEMO_ACCOUNTS.premium.password,
  packages: [
    { description: "Bolso de cuero", weight: "2.1 lb", status: "transit", ageDays: 4 },
    { description: "Reloj inteligente", weight: "0.6 lb", status: "ready", ageDays: 8 },
    { description: "Lentes de sol", weight: "0.4 lb", status: "arrived", ageDays: 5 },
    { description: "Set de cocina antiadherente", weight: "11.2 lb", status: "delivered", ageDays: 20 },
  ],
};

/** Resto de clientes: dan volumen al panel de administracion (sin acceso directo; contrasena aleatoria). */
const OTHERS: DemoCustomer[] = [
  { firstName: "Carlos", lastName: "Mendoza", email: "carlos.mendoza@ejemplo.com", phone: "+507 6000-0102", plan: "premium", sinceDays: 140, packages: [
    { description: "Cafetera espresso", weight: "8.4 lb", status: "ready", ageDays: 9 },
    { description: "Cámara web 4K", weight: "1.2 lb", status: "transit", ageDays: 4 },
    { description: "Teclado mecánico", weight: "2.6 lb", status: "delivered", ageDays: 21 },
    { description: "Cargadores inalámbricos (2)", weight: "0.7 lb", status: "delivered", ageDays: 34 },
  ] },
  { firstName: "Lucía", lastName: "Fernández", email: "lucia.fernandez@ejemplo.com", phone: "+507 6000-0103", plan: "basic", sinceDays: 75, packages: [
    { description: "Vestido y sandalias", weight: "2.9 lb", status: "arrived", ageDays: 6 },
    { description: "Perfume importado", weight: "1.1 lb", status: "received_us", ageDays: 1 },
    { description: "Set de maquillaje", weight: "1.6 lb", status: "delivered", ageDays: 18 },
  ] },
  { firstName: "Roberto", lastName: "Castillo", email: "roberto.castillo@ejemplo.com", phone: "+507 6000-0104", plan: "business", sinceDays: 200, packages: [
    { description: "Repuestos de aire acondicionado", weight: "38.5 lb", status: "transit", ageDays: 5 },
    { description: "Impresora de etiquetas", weight: "12.3 lb", status: "ready", ageDays: 8 },
    { description: "Lámparas LED (24)", weight: "46.8 lb", status: "arrived", ageDays: 3 },
    { description: "Herramientas eléctricas", weight: "17.4 lb", status: "received_us", ageDays: 2 },
    { description: "Rollos de etiquetas (10)", weight: "21.0 lb", status: "delivered", ageDays: 26 },
  ] },
  { firstName: "Ana", lastName: "Vega", email: "ana.vega@ejemplo.com", phone: "+507 6000-0105", plan: "basic", sinceDays: 30, packages: [
    { description: "Tenis deportivos", weight: "2.4 lb", status: "transit", ageDays: 5 },
    { description: "Mochila escolar", weight: "1.9 lb", status: "received_us", ageDays: 1 },
  ] },
  { firstName: "Diego", lastName: "Herrera", email: "diego.herrera@ejemplo.com", phone: "+507 6000-0106", plan: "premium", sinceDays: 110, packages: [
    { description: "Consola de videojuegos", weight: "9.8 lb", status: "arrived", ageDays: 7 },
    { description: "Controles inalámbricos (2)", weight: "2.2 lb", status: "delivered", ageDays: 15 },
    { description: "Audífonos gamer", weight: "1.5 lb", status: "delivered", ageDays: 40 },
  ] },
  { firstName: "Valeria", lastName: "Ortiz", email: "valeria.ortiz@ejemplo.com", phone: "+507 6000-0107", plan: "basic", sinceDays: 12, packages: [
    { description: "Libros universitarios (4)", weight: "7.3 lb", status: "transit", ageDays: 6 },
    { description: "Calculadora científica", weight: "0.8 lb", status: "ready", ageDays: 7 },
    { description: "Suplementos vitamínicos", weight: "3.0 lb", status: "received_us", ageDays: 1 },
  ] },
];

/** Mensajes de contacto: variados, algunos ya resueltos y varios ligados a pedidos reales de la demo. */
const MESSAGES: Array<{ from: string; type: string; message: string; ageDays: number; resolved: boolean; about?: string }> = [
  { from: "carlos.mendoza@ejemplo.com", type: "billing", message: "¿Pueden enviarme la factura del último envío? La necesito para mi contabilidad.", ageDays: 1, resolved: false, about: "Cafetera espresso" },
  { from: "lucia.fernandez@ejemplo.com", type: "tracking", message: "Mi paquete lleva días sin cambiar de estado. ¿Pueden confirmarme si ya llegó a la bodega?", ageDays: 1, resolved: false, about: "Perfume importado" },
  { from: "roberto.castillo@ejemplo.com", type: "general", message: "Necesito cotizar el envío mensual de unas 200 libras de mercancía. ¿Tienen tarifa para empresas?", ageDays: 2, resolved: false },
  { from: "diego.herrera@ejemplo.com", type: "suggestion", message: "Sería genial recibir un aviso por WhatsApp cuando mi paquete esté listo para retirar.", ageDays: 3, resolved: false },
  { from: "valeria.ortiz@ejemplo.com", type: "general", message: "¿Cuál es el horario de retiro los sábados?", ageDays: 6, resolved: true },
  { from: "premium@demo.com", type: "complaint", message: "Mi último pedido tardó más de lo esperado. Agradecería una explicación.", ageDays: 12, resolved: true, about: "Set de cocina antiadherente" },
  { from: "luis.perez@ejemplo.com", type: "general", message: "¿Cuánto cuesta el envío de un paquete de 10 libras?", ageDays: 0.3, resolved: false },
  { from: "ana.ruiz@ejemplo.com", type: "damaged", message: "Mi paquete llegó con la caja dañada.", ageDays: 9, resolved: true },
];

/** Borra TODOS los datos de una empresa (no la empresa). Solo para tenants de demostracion. */
async function wipeTenantData(tenantId: number) {
  const ids = (await db.select({ id: users.id }).from(users).where(eq(users.tenantId, tenantId))).map((r) => r.id);
  await db.transaction(async (tx) => {
    if (ids.length) await tx.delete(sessions).where(inArray(sessions.userId, ids));
    await tx.delete(packages).where(eq(packages.tenantId, tenantId)); // antes que users (FK)
    await tx.delete(contacts).where(eq(contacts.tenantId, tenantId));
    await tx.delete(users).where(eq(users.tenantId, tenantId));
    await tx.update(tenants).set({ mailboxSeq: 0 }).where(eq(tenants.id, tenantId));
  });
}

/** Personas que escriben sin ser clientes registrados. */
const GUESTS: Record<string, [string, string]> = {
  "luis.perez@ejemplo.com": ["Luis", "Pérez"],
  "ana.ruiz@ejemplo.com": ["Ana", "Ruiz"],
};

/** Recorre el flujo hasta el estado final con fechas repartidas entre "hace ageDays" y hoy: el timeline sale completo. */
async function progress(tenantId: number, trackingId: string, status: PackageStatus, ageDays: number) {
  const target = PACKAGE_STATUSES.indexOf(status);
  const start = Date.now() - ageDays * DAY;
  const end = Date.now() - Math.min(0.3, ageDays / 2) * DAY;
  for (let i = 0; i <= target; i++) {
    const at = target === 0 ? start : start + ((end - start) * i) / target;
    await updatePackageStatus(tenantId, trackingId, PACKAGE_STATUSES[i], new Date(at));
  }
}

async function createCustomer(tenantId: number, c: DemoCustomer, tracking: Map<string, string>) {
  const user = await createUser(tenantId, {
    firstName: c.firstName, lastName: c.lastName, email: c.email, phone: c.phone, plan: c.plan,
    password: c.password ?? randomBytes(18).toString("base64url"), // los demas clientes no tienen acceso conocido
  });
  await db.update(users).set({ memberSince: new Date(Date.now() - c.sinceDays * DAY) }).where(eq(users.id, user.id));
  for (const item of c.packages) {
    const target = PACKAGE_STATUSES.indexOf(item.status);
    const pending = item.status === "received_us" || item.status === "transit" || item.status === "arrived";
    const pkg = await createPackage(tenantId, {
      userId: user.id,
      description: item.description,
      weight: item.weight,
      estimatedDate: pending ? new Date(Date.now() + (4 - target) * 2 * DAY) : null,
    });
    await progress(tenantId, pkg.trackingId, item.status, item.ageDays);
    tracking.set(item.description, pkg.trackingId);
  }
  return user;
}

/**
 * Crea (o restablece) la empresa de demostracion: un administrador, clientes con distintos planes y
 * pedidos en los 5 estados (con su historial de fechas) y mensajes de contacto. Idempotente.
 */
export async function seedDemoTenant(opts: { slug: string; name?: string; reset?: boolean }) {
  const tenant = await ensureTenant({ slug: opts.slug, name: opts.name ?? "Evac Shipping", idPrefix: "EV" });
  if (opts.reset) await wipeTenantData(tenant.id);
  await updateTenantLocker(tenant.id, DEMO_LOCKER);

  if (await getUserByEmail(tenant.id, DEMO_ACCOUNTS.customer.email)) return { tenant, created: false };

  const admin = await createUser(tenant.id, { firstName: "Admin", lastName: "Demo", email: DEMO_ACCOUNTS.admin.email, phone: null, password: DEMO_ACCOUNTS.admin.password, plan: "business" });
  await db.update(users).set({ isAdmin: true, memberSince: new Date(Date.now() - 400 * DAY) }).where(eq(users.id, admin.id));

  const tracking = new Map<string, string>();
  for (const c of [MARIA, SOFIA, ...OTHERS]) await createCustomer(tenant.id, c, tracking);

  for (const m of MESSAGES) {
    const owner = [MARIA, SOFIA, ...OTHERS].find((c) => c.email === m.from);
    const [firstName, lastName] = owner ? [owner.firstName, owner.lastName] : GUESTS[m.from] ?? ["Visitante", "Demo"];
    const contact = await createContact(tenant.id, {
      firstName, lastName,
      email: m.from, phone: null, type: m.type, packageNumber: m.about ? tracking.get(m.about) ?? null : null, message: m.message,
    });
    await db.update(contacts).set({ createdAt: new Date(Date.now() - m.ageDays * DAY) }).where(eq(contacts.id, contact.id));
    if (m.resolved) await updateContactResolved(tenant.id, contact.id, true);
  }

  return { tenant, created: true };
}
