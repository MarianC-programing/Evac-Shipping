import { z } from "zod";
import { PACKAGE_STATUSES, DEFAULT_PACKAGE_STATUS } from "./package-status";

/**
 * Esquemas de validacion (Zod) compartidos entre frontend y backend.
 * Viven separados de shared/schema.ts (tablas) para que el navegador no cargue
 * codigo de base de datos.
 */

const email = z.string().trim().toLowerCase().email("Email inválido").max(254, "Email demasiado largo");
const name = (label: string) => z.string().trim().min(1, `${label} requerido`).max(100, `${label} demasiado largo`);
const phone = z.string().trim().max(30, "Teléfono demasiado largo").optional().nullable();

export const insertUserSchema = z
  .object({
    firstName: name("Nombre"),
    lastName: name("Apellido"),
    email,
    phone,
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
  firstName: name("Nombre"),
  lastName: name("Apellido"),
  email,
  phone,
  type: z.string().trim().min(1, "Tipo requerido").max(50, "Tipo demasiado largo"),
  packageNumber: z.string().trim().max(60, "Número de paquete demasiado largo").optional().nullable(),
  message: z.string().trim().min(1, "Mensaje requerido").max(5000, "Mensaje demasiado largo (máximo 5000 caracteres)"),
});

// ---------------------------------------------------------------------------
// Endpoints de administracion y parametros
// ---------------------------------------------------------------------------

/** id numerico positivo (params de URL llegan como texto) */
export const idParamSchema = z.coerce.number().int("ID inválido").positive("ID inválido");

/** trackingId recibido por URL: solo se limita su tamaño (el formato lo define el servidor) */
export const trackingIdParamSchema = z.string().trim().min(1).max(40);

const packageText = {
  description: z.string().trim().min(1, "Descripción requerida").max(500, "Descripción demasiado larga"),
  weight: z.string().trim().min(1, "Peso requerido").max(50, "Peso demasiado largo"),
};

/** Crear paquete desde el admin. Cualquier otro campo (p. ej. trackingId) se descarta: lo genera el servidor. */
export const adminCreatePackageSchema = z.object({
  userId: idParamSchema,
  ...packageText,
  status: packageStatusSchema.optional(),
});

export const adminUpdatePackageSchema = z.object({
  ...packageText,
  status: packageStatusSchema,
});

export const updatePackageStatusSchema = z.object({
  status: packageStatusSchema,
  date: z.string().datetime({ offset: true }).optional(),
});

export const setContactResolvedSchema = z.object({ resolved: z.boolean() });

// ---------------------------------------------------------------------------
// Casillero: configuracion por empresa (direccion en EE.UU. y punto de retiro en Panama)
// ---------------------------------------------------------------------------
const line = (max = 200) => z.string().trim().min(1).max(max);

export const lockerInfoSchema = z.object({
  /** Bodega en EE.UU. donde el cliente envia sus compras. El casillero del cliente se agrega como "Suite <casillero>". */
  usWarehouse: z
    .object({
      line1: line(),
      suiteLabel: z.string().trim().min(1).max(30).default("Suite"),
      city: line(80),
      state: line(40),
      zip: line(20),
      country: line(40).default("USA"),
      phone: z.string().trim().max(30).optional(),
    })
    .optional(),
  /** Oficina donde se retiran los paquetes en Panama. */
  pickup: z
    .object({
      name: line(100),
      line1: line(),
      line2: z.string().trim().max(200).optional(),
      city: z.string().trim().max(80).optional(),
      phone: z.string().trim().max(30).optional(),
      email: z.string().trim().email().max(254).optional(),
      hours: z.array(z.object({ label: line(60), value: line(80) })).max(10).optional(),
    })
    .optional(),
});

export type LockerInfo = z.infer<typeof lockerInfoSchema>;

export type InsertUser = z.infer<typeof insertUserSchema>;
export type LoginData = z.infer<typeof loginSchema>;
export type InsertPackage = z.infer<typeof insertPackageSchema>;
export type InsertContact = z.infer<typeof insertContactSchema>;
