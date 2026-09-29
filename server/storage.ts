import bcrypt from "bcryptjs";
import { users, packages, contacts, type User, type InsertUser, type Package, type InsertPackage, type Contact, type InsertContact } from "@shared/schema";
import { db } from "./db";
import { eq } from "drizzle-orm";

export async function getUser(id: number): Promise<User | undefined> {
  const [user] = await db.select().from(users).where(eq(users.id, id));
  return user || undefined;
}

export async function getUserByEmail(email: string): Promise<User | undefined> {
  const [user] = await db.select().from(users).where(eq(users.email, email));
  return user || undefined;
}

export async function getAllUsers(): Promise<User[]> {
  return await db.select().from(users);
}

export async function createUser(userData: Omit<InsertUser, 'confirmPassword'>): Promise<User> {
  // Hash de la contraseña antes de guardar
  const hashedPassword = await bcrypt.hash(userData.password, 10);
  
  const [user] = await db
    .insert(users)
    .values({
      ...userData,
      password: hashedPassword, // Guardamos la versión segura
      mailboxId: `#EV${String(Date.now()).slice(-5)}`
    })
    .returning();
  return user;
}

export async function getPackagesByUserId(userId: number): Promise<Package[]> {
  return await db.select().from(packages).where(eq(packages.userId, userId));
}

export async function getAllPackages(): Promise<Package[]> {
  return await db.select().from(packages);
}

export async function getPackageByTrackingId(trackingId: string): Promise<Package | undefined> {
  const [pkg] = await db.select().from(packages).where(eq(packages.trackingId, trackingId));
  return pkg || undefined;
}

export async function createPackage(packageData: InsertPackage & { userId: number }): Promise<Package> {
  const trackingId = `#EV${new Date().getFullYear()}${String(new Date().getMonth() + 1).padStart(2, '0')}${String(new Date().getDate()).padStart(2, '0')}-${String(Math.floor(Math.random() * 1000)).padStart(3, '0')}`;

  const [newPackage] = await db
    .insert(packages)
    .values({
      ...packageData,
      trackingId,
      receivedDate: new Date().toISOString(),
    })
    .returning();

  return newPackage;
}

export async function updatePackageStatus(trackingId: string, status: string, date?: Date): Promise<Package | undefined> {
  // Las columnas de fecha son `text` en SQLite: better-sqlite3 no puede enlazar objetos Date.
  // TODO Sprint 1: con columnas timestamp (Neon) volver a pasar Date.
  const updateDate = (date || new Date()).toISOString();
  const updateData: any = { status };

  // Update relevant date field based on status
  switch (status) {
    case 'transit':
      updateData.transitDate = updateDate;
      break;
    case 'arrived':
      updateData.arrivedDate = updateDate;
      break;
    case 'ready':
      updateData.readyDate = updateDate;
      break;
    case 'delivered':
      updateData.deliveredDate = updateDate;
      break;
  }

  const [updatedPackage] = await db
    .update(packages)
    .set(updateData)
    .where(eq(packages.trackingId, trackingId))
    .returning();

  return updatedPackage || undefined;
}

export async function updatePackage(packageId: number, updates: { description?: string; weight?: string; status?: string }): Promise<Package | undefined> {
  const [updatedPackage] = await db
    .update(packages)
    .set(updates)
    .where(eq(packages.id, packageId))
    .returning();

  return updatedPackage || undefined;
}

export async function createContact(contactData: InsertContact): Promise<Contact> {
  const [contact] = await db
    .insert(contacts)
    .values(contactData)
    .returning();
  return contact;
}

export async function getContacts(): Promise<Contact[]> {
  return await db.select().from(contacts);
}

export async function updateContactResolved(contactId: number, resolved: boolean): Promise<Contact | undefined> {
  const [updatedContact] = await db
    .update(contacts)
    .set({ resolved: resolved ? 1 : 0 })
    .where(eq(contacts.id, contactId))
    .returning();
  
  return updatedContact || undefined;
}
