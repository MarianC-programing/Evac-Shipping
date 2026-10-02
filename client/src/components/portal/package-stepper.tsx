import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PACKAGE_STATUSES, STATUS_DATE_FIELD, type PackageStatus } from '@shared/package-status';
import { STATUS_UI, shortDate } from '@/lib/status-ui';
import type { Package } from '@shared/schema';

/** Progreso del envio en 5 pasos, con la fecha de cada paso completado. */
export function PackageStepper({ pkg }: { pkg: Package }) {
  const current = Math.max(0, PACKAGE_STATUSES.indexOf(pkg.status as PackageStatus));

  return (
    <ol className="flex items-start" aria-label="Progreso del envío">
      {PACKAGE_STATUSES.map((status, i) => {
        const ui = STATUS_UI[status];
        const Icon = ui.icon;
        const done = i < current || (status === 'delivered' && i === current);
        const active = i === current && !done;
        const date = shortDate(pkg[STATUS_DATE_FIELD[status]] as string | null);
        return (
          <li key={status} className="relative flex flex-1 flex-col items-center text-center" aria-current={active ? 'step' : undefined}>
            {i > 0 && (
              <span aria-hidden className={cn('absolute right-1/2 top-[15px] h-0.5 w-full -translate-y-1/2', i <= current ? 'bg-primary' : 'bg-gray-200')} />
            )}
            <span
              className={cn(
                'relative z-10 flex h-[30px] w-[30px] items-center justify-center rounded-full ring-4 ring-white transition',
                done && 'bg-primary text-white',
                active && 'bg-primary text-white shadow-md shadow-primary/40 ring-primary/20',
                !done && !active && 'bg-gray-100 text-gray-400'
              )}
            >
              {done ? <Check className="h-4 w-4" aria-hidden /> : <Icon className="h-4 w-4" aria-hidden />}
            </span>
            <span className={cn('mt-2 hidden text-xs font-medium sm:block', i <= current ? 'text-gray-900' : 'text-gray-400')}>{ui.step}</span>
            <span className="mt-0.5 hidden text-[11px] text-gray-500 sm:block">{date ?? '—'}</span>
          </li>
        );
      })}
    </ol>
  );
}
