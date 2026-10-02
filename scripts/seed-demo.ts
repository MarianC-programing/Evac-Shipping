/**
 * Datos de DEMOSTRACION para probar la interfaz en local (un admin, un cliente, paquetes
 * en todos los estados y mensajes de contacto).
 *   pnpm demo:local
 *
 * SEGURIDAD: usa contrasenas conocidas, asi que se NIEGA a correr contra Neon/produccion.
 * Es idempotente: si los usuarios demo ya existen no duplica nada.
 */
import "dotenv/config";
import { eq } from "drizzle-orm";
import { db, dbHandle } from "../server/db";
import { users } from "../shared/schema";
import { ensureTenant, updateTenantLocker, createUser, createPackage, updatePackageStatus, createContact, updateContactResolved, getUserByEmail } from "../server/storage";

if (dbHandle.driver !== "pglite" || process.env.NODE_ENV === "production") {
  console.error("[demo] Rechazado: este script solo corre contra la BD local (PGlite). Usa `pnpm demo:local`.");
  process.exit(1);
}

await dbHandle.migrate();
const tenant = await ensureTenant({ slug: process.env.DEFAULT_TENANT_SLUG || "evac", name: process.env.DEFAULT_TENANT_NAME || "Evac Shipping" });

// Direccion de EJEMPLO solo para ver la pantalla en local (no es una direccion real).
await updateTenantLocker(tenant.id, {
  usWarehouse: { line1: "1234 Ejemplo Warehouse Blvd", suiteLabel: "Suite", city: "Miami", state: "FL", zip: "33100", country: "USA", phone: "+1 305 000 0000" },
  pickup: {
    name: "Oficina Principal", line1: "Av. Balboa, Torre de las Américas", line2: "Piso 15, Oficina 1502", city: "Ciudad de Panamá",
    phone: "+507 6789-1234", email: "info@evac.com.pa",
    hours: [{ label: "Lunes - Viernes", value: "8:00 AM - 6:00 PM" }, { label: "Sábados", value: "9:00 AM - 2:00 PM" }, { label: "Domingos", value: "Cerrado" }],
  },
});

const ADMIN = { email: "admin@demo.com", password: "Admin1234" };
const CLIENT = { email: "cliente@demo.com", password: "Cliente1234" };

if (await getUserByEmail(tenant.id, CLIENT.email)) {
  console.log("[demo] Los datos demo ya existen. Nada que hacer.");
} else {
  const admin = await createUser(tenant.id, { firstName: "Admin", lastName: "Demo", email: ADMIN.email, phone: null, password: ADMIN.password, plan: "basic" });
  await db.update(users).set({ isAdmin: true }).where(eq(users.id, admin.id));
  const cliente = await createUser(tenant.id, { firstName: "María", lastName: "González", email: CLIENT.email, phone: "+507 6000-0000", password: CLIENT.password, plan: "basic" });

  const items: Array<[string, string, Parameters<typeof updatePackageStatus>[2]]> = [
    ["Zapatillas deportivas", "1.8 lb", "received_us"],
    ["Laptop 14 pulgadas", "4.5 lb", "transit"],
    ["Ropa y accesorios", "6.2 lb", "arrived"],
    ["Audífonos inalámbricos", "0.9 lb", "ready"],
    ["Libros (3)", "3.1 lb", "delivered"],
  ];
  for (const [description, weight, status] of items) {
    const pkg = await createPackage(tenant.id, { userId: cliente.id, description, weight });
    if (status !== "received_us") await updatePackageStatus(tenant.id, pkg.trackingId, status);
  }

  await createContact(tenant.id, { firstName: "Luis", lastName: "Pérez", email: "luis@ejemplo.com", phone: null, type: "consulta", packageNumber: null, message: "¿Cuánto cuesta el envío de un paquete de 10 libras?" });
  const resolved = await createContact(tenant.id, { firstName: "Ana", lastName: "Ruiz", email: "ana@ejemplo.com", phone: null, type: "reclamo", packageNumber: null, message: "Mi paquete llegó con la caja dañada." });
  await updateContactResolved(tenant.id, resolved.id, true);

  console.log("[demo] Datos creados en la BD local.");
}

console.log(`
  Administrador: ${ADMIN.email}   contraseña: ${ADMIN.password}
  Cliente:       ${CLIENT.email}  contraseña: ${CLIENT.password}
`);
await dbHandle.close();
