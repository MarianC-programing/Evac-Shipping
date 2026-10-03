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

const DEMO_PACKAGES: Array<{ description: string; weight: string; status: PackageStatus }> = [
  { description: "Zapatillas deportivas", weight: "1.8 lb", status: "received_us" },
  { description: "Laptop 14 pulgadas", weight: "4.5 lb", status: "transit" },
  { description: "Ropa y accesorios", weight: "6.2 lb", status: "arrived" },
  { description: "Audífonos inalámbricos", weight: "0.9 lb", status: "ready" },
  { description: "Libros (3)", weight: "3.1 lb", status: "delivered" },
];

const DAY = 86_400_000;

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

/**
 * Crea (o restablece) la empresa de demostracion: un administrador, un cliente con pedidos en
 * los 5 estados (con su historial de fechas) y mensajes de contacto. Idempotente.
 */
export async function seedDemoTenant(opts: { slug: string; name?: string; reset?: boolean }) {
  const tenant = await ensureTenant({ slug: opts.slug, name: opts.name ?? "Evac Shipping", idPrefix: "EV" });
  if (opts.reset) await wipeTenantData(tenant.id);
  await updateTenantLocker(tenant.id, DEMO_LOCKER);

  if (await getUserByEmail(tenant.id, DEMO_ACCOUNTS.customer.email)) return { tenant, created: false };

  const admin = await createUser(tenant.id, { firstName: "Admin", lastName: "Demo", email: DEMO_ACCOUNTS.admin.email, phone: null, password: DEMO_ACCOUNTS.admin.password, plan: "basic" });
  await db.update(users).set({ isAdmin: true }).where(eq(users.id, admin.id));
  const customer = await createUser(tenant.id, { firstName: "María", lastName: "González", email: DEMO_ACCOUNTS.customer.email, phone: "+507 6000-0000", password: DEMO_ACCOUNTS.customer.password, plan: "basic" });

  const now = Date.now();
  for (const item of DEMO_PACKAGES) {
    const target = PACKAGE_STATUSES.indexOf(item.status);
    const pkg = await createPackage(tenant.id, {
      userId: customer.id,
      description: item.description,
      weight: item.weight,
      estimatedDate: item.status === "delivered" ? null : new Date(now + (PACKAGE_STATUSES.length - target) * 2 * DAY),
    });
    // Recorre el flujo hasta el estado final con fechas escalonadas hacia atras: el timeline sale completo
    for (let i = 0; i <= target; i++) {
      await updatePackageStatus(tenant.id, pkg.trackingId, PACKAGE_STATUSES[i], new Date(now - (target - i + 1) * 1.5 * DAY));
    }
  }

  await createContact(tenant.id, { firstName: "Luis", lastName: "Pérez", email: "luis@ejemplo.com", phone: null, type: "general", packageNumber: null, message: "¿Cuánto cuesta el envío de un paquete de 10 libras?" });
  const resolved = await createContact(tenant.id, { firstName: "Ana", lastName: "Ruiz", email: "ana@ejemplo.com", phone: null, type: "damaged", packageNumber: null, message: "Mi paquete llegó con la caja dañada." });
  await updateContactResolved(tenant.id, resolved.id, true);

  return { tenant, created: true };
}
