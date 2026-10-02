import { PackageCheck, Plane, MapPinned, PackageOpen, CircleCheckBig, type LucideIcon } from 'lucide-react';
import type { PackageStatus } from '@shared/package-status';

/** Presentacion de cada estado de pedido de cara al CLIENTE (colores, iconos y textos). */
export interface StatusUi {
  label: string;
  /** Texto breve para pasos del progreso */
  step: string;
  hint: string;
  icon: LucideIcon;
  /** Clases Tailwind de la insignia */
  badge: string;
  /** Color del circulo del paso completado */
  dot: string;
}

export const STATUS_UI: Record<PackageStatus, StatusUi> = {
  received_us: {
    label: 'Recibido en EE.UU.',
    step: 'Recibido',
    hint: 'Ya está en nuestra bodega de EE.UU.',
    icon: PackageCheck,
    badge: 'bg-slate-100 text-slate-700 ring-slate-200',
    dot: 'bg-slate-500',
  },
  transit: {
    label: 'En tránsito',
    step: 'En tránsito',
    hint: 'Viaja hacia Panamá.',
    icon: Plane,
    badge: 'bg-blue-50 text-blue-700 ring-blue-200',
    dot: 'bg-blue-500',
  },
  arrived: {
    label: 'Llegó a Panamá',
    step: 'En Panamá',
    hint: 'Ya llegó a Panamá y lo estamos preparando.',
    icon: MapPinned,
    badge: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
    dot: 'bg-indigo-500',
  },
  ready: {
    label: 'Listo para retirar',
    step: 'Listo',
    hint: 'Ya puedes retirarlo en nuestra oficina.',
    icon: PackageOpen,
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    dot: 'bg-emerald-500',
  },
  delivered: {
    label: 'Entregado',
    step: 'Entregado',
    hint: 'Entregado. ¡Gracias por confiar en nosotros!',
    icon: CircleCheckBig,
    badge: 'bg-gray-100 text-gray-600 ring-gray-200',
    dot: 'bg-gray-500',
  },
};

/** Fecha corta en espanol (p. ej. "5 jun"). Devuelve null si no hay fecha. */
export function shortDate(value: string | Date | null | undefined): string | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString('es-PA', { day: 'numeric', month: 'short' });
}

/** El peso se guarda como texto libre: "2.5" o "3.1 lb". Se muestra siempre con su unidad, una sola vez. */
export function formatWeight(weight: string): string {
  const w = weight.trim();
  return /[a-zA-Z]/.test(w) ? w : `${w} lb`;
}
