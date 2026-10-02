import { cn } from '@/lib/utils';
import { STATUS_UI } from '@/lib/status-ui';
import { isPackageStatus } from '@shared/package-status';

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  if (!isPackageStatus(status)) return <span className="text-sm text-gray-500">{status}</span>;
  const ui = STATUS_UI[status];
  const Icon = ui.icon;
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset', ui.badge, className)}>
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {ui.label}
    </span>
  );
}
