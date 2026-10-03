/**
 * Cuentas de la empresa de DEMOSTRACION (tenant "demo"), usadas para mostrar el sistema a clientes
 * potenciales. Son datos ficticios con contrasenas conocidas: solo existen en el tenant "demo",
 * nunca en una empresa real.
 */
export const DEMO_TENANT_SLUG = "demo";

export const DEMO_ACCOUNTS = {
  admin: { email: "admin@demo.com", password: "Admin1234", label: "administrador" },
  customer: { email: "cliente@demo.com", password: "Cliente1234", label: "cliente" },
  /** Cliente con plan Premium: sirve para mostrar como cambia "Mi plan" */
  premium: { email: "premium@demo.com", password: "Premium1234", label: "cliente Premium" },
} as const;
