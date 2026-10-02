import bcrypt from "bcryptjs";
import { randomInt } from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import {
  tenants,
  users,
  packages,
  contacts,
  type Tenant,
  type User,
  type Package,
  type Contact,
} from "@shared/schema";
import type { InsertUser, InsertContact, LockerInfo } from "@shared/validation";
import { DEFAULT_PACKAGE_STATUS, STATUS_DATE_FIELD, type PackageStatus } from "@shared/package-status";
import { db, isUniqueViolation } from "./db";

/**
 * Capa de acceso a datos.
 * REGLA: toda funcion de negocio recibe `tenantId` como primer argumento y lo aplica en el WHERE.
 * Nunca consultar users/packages/contacts sin filtrar por tenant.
 */

export class DuplicateEmailError extends Error {
  constructor() {
    super("El usuario ya existe con este email");
    this.name = "DuplicateEmailError";
  }
}

// ---------------------------------------------------------------------------
// Tenants
// ---------------------------------------------------------------------------
export async function getTenantBySlug(slug: string): Promise<Tenant | undefined> {
  const [tenant] = await db.select().from(tenants).where(eq(tenants.slug, slug.toLowerCase()));
  return tenant;
}

/** Crea la empresa si no existe (idempotente). */
export async function ensureTenant(input: { slug: string; name: string; idPrefix?: string }): Promise<Tenant> {
  const slug = input.slug.toLowerCase();
  await db
    .insert(tenants)
    .values({ slug, name: input.name, idPrefix: (input.idPrefix ?? "EV").toUpperCase() })
    .onConflictDoNothing({ target: tenants.slug });
  const tenant = await getTenantBySlug(slug);
  if (!tenant) throw new Error(`No se pudo crear/obtener el tenant "${slug}"`);
  return tenant;
}

/** Guarda la configuracion del casillero (ya validada con lockerInfoSchema). */
export async function updateTenantLocker(tenantId: number, lockerInfo: LockerInfo): Promise<Tenant | undefined> {
  const [updated] = await db.update(tenants).set({ lockerInfo }).where(eq(tenants.id, tenantId)).returning();
  return updated;
}

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------
export async function getUser(tenantId: number, id: number): Promise<User | undefined> {
  const [user] = await db
    .select()
    .from(users)
    .where(and(eq(users.tenantId, tenantId), eq(users.id, id)));
  return user;
}

export async function getUserByEmail(tenantId: number, email: string): Promise<User | undefined> {
  const [user] = await db
    .select()
    .from(users)
    .where(and(eq(users.tenantId, tenantId), eq(users.email, email.trim().toLowerCase())));
  return user;
}

export async function getAllUsers(tenantId: number): Promise<User[]> {
  return await db.select().from(users).where(eq(users.tenantId, tenantId)).orderBy(users.id);
}

/**
 * Crea el usuario y su casillero consecutivo en UNA transaccion:
 * si el email esta duplicado se revierte y no se consume numero de casillero.
 */
export async function createUser(tenantId: number, userData: Omit<InsertUser, "confirmPassword">): Promise<User> {
  const hashedPassword = await bcrypt.hash(userData.password, 10);

  try {
    return await db.transaction(async (tx) => {
      const [tenant] = await tx
        .update(tenants)
        .set({ mailboxSeq: sql`${tenants.mailboxSeq} + 1` })
        .where(eq(tenants.id, tenantId))
        .returning();
      if (!tenant) throw new Error("Tenant inexistente");

      const [user] = await tx
        .insert(users)
        .values({
          tenantId,
          firstName: userData.firstName,
          lastName: userData.lastName,
          email: userData.email.trim().toLowerCase(),
          phone: userData.phone ?? null,
          password: hashedPassword,
          plan: userData.plan,
          mailboxId: `#${tenant.idPrefix}${String(tenant.mailboxSeq).padStart(5, "0")}`,
        })
        .returning();
      return user;
    });
  } catch (err) {
    if (isUniqueViolation(err, "users_tenant_email_unique")) throw new DuplicateEmailError();
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Packages
// ---------------------------------------------------------------------------
const TRACKING_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sin 0/O/1/I/L para evitar confusiones

/** Ej: #EV20260929-K7Q2M9 (fecha UTC + 6 caracteres aleatorios criptograficos) */
export function generateTrackingId(prefix: string, now: Date = new Date()): string {
  const ymd = now.toISOString().slice(0, 10).replace(/-/g, "");
  let code = "";
  for (let i = 0; i < 6; i++) code += TRACKING_ALPHABET[randomInt(TRACKING_ALPHABET.length)];
  return `#${prefix}${ymd}-${code}`;
}

export async function getPackagesByUserId(tenantId: number, userId: number): Promise<Package[]> {
  return await db
    .select()
    .from(packages)
    .where(and(eq(packages.tenantId, tenantId), eq(packages.userId, userId)))
    .orderBy(desc(packages.id));
}

export async function getAllPackages(tenantId: number): Promise<Package[]> {
  return await db.select().from(packages).where(eq(packages.tenantId, tenantId)).orderBy(desc(packages.id));
}

export async function getPackageByTrackingId(tenantId: number, trackingId: string): Promise<Package | undefined> {
  const [pkg] = await db
    .select()
    .from(packages)
    .where(and(eq(packages.tenantId, tenantId), eq(packages.trackingId, trackingId)));
  return pkg;
}

export interface NewPackageInput {
  userId: number;
  description: string;
  weight: string;
  status?: PackageStatus;
  estimatedDate?: Date | null;
  cost?: string | null;
}

/**
 * El trackingId SIEMPRE lo genera el servidor. La BD garantiza que userId pertenece al tenant
 * (FK compuesta); si no, lanza error de FK.
 */
export async function createPackage(tenantId: number, input: NewPackageInput): Promise<Package> {
  const tenant = await db.select().from(tenants).where(eq(tenants.id, tenantId));
  if (!tenant[0]) throw new Error("Tenant inexistente");

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const [pkg] = await db
        .insert(packages)
        .values({
          tenantId,
          trackingId: generateTrackingId(tenant[0].idPrefix),
          userId: input.userId,
          description: input.description,
          weight: input.weight,
          status: input.status ?? DEFAULT_PACKAGE_STATUS,
          estimatedDate: input.estimatedDate ?? null,
          cost: input.cost ?? null,
          receivedDate: new Date(),
        })
        .returning();
      return pkg;
    } catch (err) {
      if (isUniqueViolation(err, "packages_tracking_id_unique")) continue; // colision: reintentar con otro codigo
      throw err;
    }
  }
  throw new Error("No se pudo generar un trackingId unico");
}

export async function updatePackageStatus(
  tenantId: number,
  trackingId: string,
  status: PackageStatus,
  date?: Date
): Promise<Package | undefined> {
  const [updated] = await db
    .update(packages)
    .set({ status, [STATUS_DATE_FIELD[status]]: date ?? new Date() })
    .where(and(eq(packages.tenantId, tenantId), eq(packages.trackingId, trackingId)))
    .returning();
  return updated;
}

export async function updatePackage(
  tenantId: number,
  packageId: number,
  updates: { description?: string; weight?: string; status?: PackageStatus }
): Promise<Package | undefined> {
  const [current] = await db
    .select()
    .from(packages)
    .where(and(eq(packages.tenantId, tenantId), eq(packages.id, packageId)));
  if (!current) return undefined;

  const set: Record<string, unknown> = { ...updates };
  // Al cambiar de estado se registra la fecha de ese estado (alimenta el timeline del cliente)
  if (updates.status && updates.status !== current.status) {
    set[STATUS_DATE_FIELD[updates.status]] = new Date();
  }

  const [updated] = await db
    .update(packages)
    .set(set)
    .where(and(eq(packages.tenantId, tenantId), eq(packages.id, packageId)))
    .returning();
  return updated;
}

// ---------------------------------------------------------------------------
// Contacts
// ---------------------------------------------------------------------------
export async function createContact(tenantId: number, data: InsertContact): Promise<Contact> {
  const [contact] = await db
    .insert(contacts)
    .values({ ...data, tenantId, phone: data.phone ?? null, packageNumber: data.packageNumber ?? null })
    .returning();
  return contact;
}

export async function getContacts(tenantId: number): Promise<Contact[]> {
  return await db.select().from(contacts).where(eq(contacts.tenantId, tenantId)).orderBy(desc(contacts.createdAt));
}

export async function updateContactResolved(
  tenantId: number,
  contactId: number,
  resolved: boolean
): Promise<Contact | undefined> {
  const [updated] = await db
    .update(contacts)
    .set({ resolved })
    .where(and(eq(contacts.tenantId, tenantId), eq(contacts.id, contactId)))
    .returning();
  return updated;
}
