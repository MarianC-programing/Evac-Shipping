import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Cabecera de las paginas del portal: degradado de marca con formas suaves.
 * `children` se muestra debajo del titulo (chips, acciones...). Las tarjetas que siguen pueden
 * solaparla con un margen negativo (`-mt-10`).
 */
export function PageHeader({ eyebrow, title, subtitle, children, className }: { eyebrow?: string; title: string; subtitle?: string; children?: ReactNode; className?: string }) {
  return (
    <header className={cn('relative overflow-hidden bg-gradient-to-br from-primary via-blue-600 to-blue-800 text-white', className)}>
      <div aria-hidden className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-white/10" />
      <div aria-hidden className="pointer-events-none absolute -bottom-28 left-1/3 h-72 w-72 rounded-full bg-white/5" />
      <div className="container relative mx-auto px-4 pb-16 pt-10 sm:pt-12">
        {eyebrow && <p className="mb-1 text-sm font-medium uppercase tracking-wide text-blue-100">{eyebrow}</p>}
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-blue-100">{subtitle}</p>}
        {children && <div className="mt-5 flex flex-wrap items-center gap-2">{children}</div>}
      </div>
    </header>
  );
}

/** Chip translucido para usar dentro de PageHeader. */
export function HeaderChip({ icon: Icon, children }: { icon?: React.ComponentType<{ className?: string }>; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-sm font-medium text-white ring-1 ring-inset ring-white/25 backdrop-blur">
      {Icon && <Icon className="h-4 w-4" />}
      {children}
    </span>
  );
}
