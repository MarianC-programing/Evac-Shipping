import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  integer,
  boolean,
  timestamp,
  serial,
  unique,
  index,
  foreignKey,
  check,
  jsonb,
} from "drizzle-orm/pg-core";
import { PACKAGE_STATUSES, DEFAULT_PACKAGE_STATUS } from "./package-status";
import type { LockerInfo } from "./validation";

/**
 * Schema PostgreSQL (Neon) multi-tenant.
 *
 * Cada empresa (casillero/courier) es un `tenant`. TODAS las tablas de negocio llevan
 * `tenant_id` y todas las consultas del backend deben filtrar por el.
 * Las claves foraneas compuestas (tenant_id, ...) hacen que la BD misma impida
 * mezclar datos entre empresas.
 *
 * Las fechas son timestamptz (UTC en almacenamiento; el cliente formatea a su zona).
 */

const tsz = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

// ---------------------------------------------------------------------------
// tenants: una fila por empresa cliente
// ---------------------------------------------------------------------------
export const tenants = pgTable(
  "tenants",
  {
    id: serial("id").primaryKey(),
    /** Identificador publico (subdominio): "evac" -> evac.tudominio.com */
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    logoUrl: text("logo_url"),
    primaryColor: text("primary_color"),
    /** Prefijo para casillero y tracking de esta empresa (p. ej. "EV") */
    idPrefix: text("id_prefix").notNull().default("EV"),
    /** Contador atomico para generar casilleros consecutivos por empresa */
    mailboxSeq: integer("mailbox_seq").notNull().default(0),
    /** Direccion de la bodega en EE.UU. y punto de retiro (ver lockerInfoSchema). Null = sin configurar. */
    lockerInfo: jsonb("locker_info").$type<LockerInfo>(),
    active: boolean("active").notNull().default(true),
    createdAt: tsz("created_at").defaultNow().notNull(),
  },
  (t) => [unique("tenants_slug_unique").on(t.slug)]
);

// ---------------------------------------------------------------------------
// users
// ---------------------------------------------------------------------------
export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    tenantId: integer("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "restrict" }),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    /** Siempre en minusculas (lo normaliza Zod) */
    email: text("email").notNull(),
    phone: text("phone"),
    /** Hash bcrypt, nunca la contrasena */
    password: text("password").notNull(),
    mailboxId: text("mailbox_id").notNull(),
    memberSince: tsz("member_since").defaultNow().notNull(),
    plan: text("plan").notNull().default("basic"),
    isAdmin: boolean("is_admin").notNull().default(false),
  },
  (t) => [
    unique("users_tenant_email_unique").on(t.tenantId, t.email),
    unique("users_tenant_mailbox_unique").on(t.tenantId, t.mailboxId),
    // Necesario como destino de la FK compuesta de packages
    unique("users_tenant_id_id_unique").on(t.tenantId, t.id),
  ]
);

// ---------------------------------------------------------------------------
// packages
// ---------------------------------------------------------------------------
export const packages = pgTable(
  "packages",
  {
    id: serial("id").primaryKey(),
    tenantId: integer("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "restrict" }),
    /** Unico globalmente para permitir tracking publico sin login */
    trackingId: text("tracking_id").notNull(),
    userId: integer("user_id").notNull(),
    description: text("description").notNull(),
    // TODO: pasar a numerico (libras) cuando el frontend deje de enviar texto libre
    weight: text("weight").notNull(),
    status: text("status").notNull().default(DEFAULT_PACKAGE_STATUS),
    estimatedDate: tsz("estimated_date"),
    receivedDate: tsz("received_date"),
    transitDate: tsz("transit_date"),
    arrivedDate: tsz("arrived_date"),
    readyDate: tsz("ready_date"),
    deliveredDate: tsz("delivered_date"),
    cost: text("cost"),
  },
  (t) => [
    unique("packages_tracking_id_unique").on(t.trackingId),
    // El usuario debe pertenecer al MISMO tenant que el paquete
    foreignKey({
      name: "packages_tenant_user_fk",
      columns: [t.tenantId, t.userId],
      foreignColumns: [users.tenantId, users.id],
    }).onDelete("restrict"),
    check(
      "packages_status_check",
      sql`${t.status} in (${sql.raw(PACKAGE_STATUSES.map((s) => `'${s}'`).join(", "))})`
    ),
    index("packages_tenant_user_idx").on(t.tenantId, t.userId),
    index("packages_tenant_status_idx").on(t.tenantId, t.status),
  ]
);

// ---------------------------------------------------------------------------
// contacts
// ---------------------------------------------------------------------------
export const contacts = pgTable(
  "contacts",
  {
    id: serial("id").primaryKey(),
    tenantId: integer("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "restrict" }),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    email: text("email").notNull(),
    phone: text("phone"),
    type: text("type").notNull(),
    packageNumber: text("package_number"),
    message: text("message").notNull(),
    createdAt: tsz("created_at").defaultNow().notNull(),
    resolved: boolean("resolved").notNull().default(false),
  },
  (t) => [index("contacts_tenant_resolved_idx").on(t.tenantId, t.resolved)]
);

// ---------------------------------------------------------------------------
// sessions: sesiones de express-session (cookie HttpOnly con el id; los datos viven aqui)
// ---------------------------------------------------------------------------
export const sessions = pgTable(
  "sessions",
  {
    sid: text("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: tsz("expire").notNull(),
    /** Duplicado de sess.userId para poder revocar todas las sesiones de un usuario */
    userId: integer("user_id"),
  },
  (t) => [index("sessions_expire_idx").on(t.expire), index("sessions_user_idx").on(t.userId)]
);

// ---------------------------------------------------------------------------
// Tipos inferidos (las validaciones Zod estan en shared/validation.ts)
// ---------------------------------------------------------------------------
export type Tenant = typeof tenants.$inferSelect;
export type User = typeof users.$inferSelect;
export type Package = typeof packages.$inferSelect;
export type Contact = typeof contacts.$inferSelect;
