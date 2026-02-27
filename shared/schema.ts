import { sqliteTable, text, integer, primaryKey, unique, blob } from "drizzle-orm/sqlite-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  password: text("password").notNull(),
  mailboxId: text("mailbox_id").notNull(),
  memberSince: text("member_since").notNull().default("CURRENT_TIMESTAMP"),
  plan: text("plan").notNull().default("basic"),
},
  (table) => ({
    emailUnique: unique("email_unique").on(table.email),
    mailboxIdUnique: unique("mailbox_id_unique").on(table.mailboxId),
  })
);

export const packages = sqliteTable("packages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  trackingId: text("tracking_id").notNull(),
  userId: integer("user_id").notNull(),
  description: text("description").notNull(),
  weight: text("weight").notNull(),
  status: text("status").notNull().default("received_us"),
  estimatedDate: text("estimated_date"),
  receivedDate: text("received_date"),
  transitDate: text("transit_date"),
  arrivedDate: text("arrived_date"),
  readyDate: text("ready_date"),
  deliveredDate: text("delivered_date"),
  cost: text("cost"),
},
  (table) => ({
    trackingIdUnique: unique("tracking_id_unique").on(table.trackingId),
  })
);

export const contacts = sqliteTable("contacts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  type: text("type").notNull(),
  packageNumber: text("package_number"),
  message: text("message").notNull(),
  createdAt: text("created_at").notNull().default("CURRENT_TIMESTAMP"),
  resolved: integer("resolved").notNull().default(0),
});

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  mailboxId: true,
  memberSince: true,
}).extend({
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Las contraseñas no coinciden",
  path: ["confirmPassword"],
});

export const loginSchema = z.object({
  email: z.string().email("Email inválido"),
  password: z.string().min(1, "Contraseña requerida"),
});

export const insertPackageSchema = createInsertSchema(packages).omit({
  id: true,
  trackingId: true,
  userId: true,
});

export const insertContactSchema = createInsertSchema(contacts).omit({
  id: true,
  createdAt: true,
  resolved: true,
});

export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type LoginData = z.infer<typeof loginSchema>;
export type Package = typeof packages.$inferSelect;
export type InsertPackage = z.infer<typeof insertPackageSchema>;
export type Contact = typeof contacts.$inferSelect;
export type InsertContact = z.infer<typeof insertContactSchema>;
