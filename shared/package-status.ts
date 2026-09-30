/**
 * Fuente unica de verdad de los estados de un paquete.
 * La usan el schema (CHECK en BD), el backend (validacion y fechas) y el frontend (etiquetas).
 * El orden es el del flujo real del envio.
 */
export const PACKAGE_STATUSES = [
  "received_us", // Recibido en el warehouse de EE.UU.
  "transit", // En transito hacia Panama
  "arrived", // Llego a Panama (aduana / casillero)
  "ready", // Listo para retirar
  "delivered", // Entregado al cliente
] as const;

export type PackageStatus = (typeof PACKAGE_STATUSES)[number];

export const DEFAULT_PACKAGE_STATUS: PackageStatus = "received_us";

export const PACKAGE_STATUS_LABELS: Record<PackageStatus, string> = {
  received_us: "Pendiente",
  transit: "En Tránsito",
  arrived: "Llegó al Casillero",
  ready: "Listo para Retirar",
  delivered: "Entregado",
};

/** Columna de fecha que se completa al entrar en cada estado. */
export const STATUS_DATE_FIELD = {
  received_us: "receivedDate",
  transit: "transitDate",
  arrived: "arrivedDate",
  ready: "readyDate",
  delivered: "deliveredDate",
} as const satisfies Record<PackageStatus, string>;

export function isPackageStatus(value: unknown): value is PackageStatus {
  return typeof value === "string" && (PACKAGE_STATUSES as readonly string[]).includes(value);
}
