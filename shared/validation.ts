import { z } from "zod";
import { PACKAGE_STATUSES, DEFAULT_PACKAGE_STATUS } from "./package-status";

/**
 * Esquemas de validacion (Zod) compartidos entre frontend y backend.
 * Viven separados de shared/schema.ts (tablas) para que el navegador no cargue
 * codigo de base de datos.
 */

const email = z.string().trim().toLowerCase().email("Email inválido");

export const insertUserSchema = z
  .object({
    firstName: z.string().trim().min(1, "Nombre requerido"),
    lastName: z.string().trim().min(1, "Apellido requerido"),
    email,
    phone: z.string().optional().nullable(),
    // bcrypt solo considera los primeros 72 bytes
    password: z
      .string()
      .min(6, "Contraseña debe tener al menos 6 caracteres")
      .max(72, "Contraseña demasiado larga (máximo 72 caracteres)"),
    plan: z.string().default("basic"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Las contraseñas no coinciden",
    path: ["confirmPassword"],
  });

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Contraseña requerida"),
});

export const packageStatusSchema = z.enum(PACKAGE_STATUSES);

export const insertPackageSchema = z.object({
  description: z.string().min(1, "Descripción requerida"),
  weight: z.string().min(1, "Peso requerido"),
  status: packageStatusSchema.default(DEFAULT_PACKAGE_STATUS),
  estimatedDate: z.string().optional().nullable(),
  receivedDate: z.string().optional().nullable(),
  transitDate: z.string().optional().nullable(),
  arrivedDate: z.string().optional().nullable(),
  readyDate: z.string().optional().nullable(),
  deliveredDate: z.string().optional().nullable(),
  cost: z.string().optional().nullable(),
});

export const insertContactSchema = z.object({
  firstName: z.string().trim().min(1, "Nombre requerido"),
  lastName: z.string().trim().min(1, "Apellido requerido"),
  email,
  phone: z.string().optional().nullable(),
  type: z.string().min(1, "Tipo requerido"),
  packageNumber: z.string().optional().nullable(),
  message: z.string().min(1, "Mensaje requerido"),
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type LoginData = z.infer<typeof loginSchema>;
export type InsertPackage = z.infer<typeof insertPackageSchema>;
export type InsertContact = z.infer<typeof insertContactSchema>;
