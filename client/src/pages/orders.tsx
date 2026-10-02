import { useMemo, useState } from 'react';
import { Link } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ArrowRight, Box, CircleCheckBig, MapPin, PackageOpen, Plane, Search, TriangleAlert, Weight, Mailbox, Crown } from 'lucide-react';
import type { Package } from '@shared/schema';
import { useAuth } from '@/lib/auth';
import { getPlan } from '@/lib/plans';
import { STATUS_UI, shortDate, formatWeight } from '@/lib/status-ui';
import { cn } from '@/lib/utils';
import { isPackageStatus } from '@shared/package-status';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { PageHeader, HeaderChip } from '@/components/portal/page-header';
import { StatusBadge } from '@/components/portal/status-badge';
import { PackageStepper } from '@/components/portal/package-stepper';
import { CopyButton } from '@/components/portal/copy-button';
import { RequireAuth } from '@/components/portal/require-auth';

type Filter = 'all' | 'onway' | 'ready' | 'delivered';

const GROUP: Record<Filter, (p: Package) => boolean> = {
  all: () => true,
  onway: (p) => ['received_us', 'transit', 'arrived'].includes(p.status),
  ready: (p) => p.status === 'ready',
  delivered: (p) => p.status === 'delivered',
};

const ACCENT: Record<string, string> = {
  received_us: 'border-l-slate-400',
  transit: 'border-l-blue-500',
  arrived: 'border-l-indigo-500',
  ready: 'border-l-emerald-500',
  delivered: 'border-l-gray-300',
};

export default function OrdersPage() {
  return (
    <RequireAuth>
      <Orders />
    </RequireAuth>
  );
}

function Orders() {
  const { user } = useAuth();
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');

  const { data: packages = [], isLoading, isError, refetch } = useQuery<Package[]>({ queryKey: ['/api/packages/mine'] });

  const counts = useMemo(
    () => ({ onway: packages.filter(GROUP.onway).length, ready: packages.filter(GROUP.ready).length, delivered: packages.filter(GROUP.delivered).length }),
    [packages]
  );

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return packages
      .filter(GROUP[filter])
      .filter((p) => !q || p.description.toLowerCase().includes(q) || p.trackingId.toLowerCase().includes(q))
      // Los entregados al final: lo que requiere atencion va primero
      .sort((a, b) => Number(a.status === 'delivered') - Number(b.status === 'delivered') || b.id - a.id);
  }, [packages, filter, search]);

  const tiles: { key: Exclude<Filter, 'all'>; label: string; icon: typeof Plane; tone: string }[] = [
    { key: 'onway', label: 'En camino', icon: Plane, tone: 'bg-blue-50 text-blue-600' },
    { key: 'ready', label: 'Listos para retirar', icon: PackageOpen, tone: 'bg-emerald-50 text-emerald-600' },
    { key: 'delivered', label: 'Entregados', icon: CircleCheckBig, tone: 'bg-gray-100 text-gray-600' },
  ];

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50 pb-16">
      <PageHeader eyebrow="Mis pedidos" title={`Hola, ${user!.firstName}`} subtitle="Sigue todos tus paquetes en un solo lugar, desde que llegan a EE.UU. hasta que los retiras.">
        <HeaderChip icon={Mailbox}>Casillero {user!.mailboxId}</HeaderChip>
        <HeaderChip icon={Crown}>{getPlan(user!.plan).name}</HeaderChip>
      </PageHeader>

      <div className="container relative mx-auto -mt-10 px-4">
        {/* Resumen: cada tarjeta filtra la lista */}
        <div className="grid grid-cols-3 gap-3 sm:gap-4">
          {tiles.map(({ key, label, icon: Icon, tone }) => {
            const active = filter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(active ? 'all' : key)}
                aria-pressed={active}
                className={cn(
                  'rounded-xl bg-white p-3 text-left shadow-md ring-1 ring-black/5 transition hover:-translate-y-0.5 hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:p-5',
                  active && 'ring-2 ring-primary'
                )}
              >
                <span className={cn('mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg sm:mb-3', tone)}>
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <span className="block text-2xl font-bold text-gray-900 sm:text-3xl">{isLoading ? '–' : counts[key]}</span>
                <span className="block text-xs text-gray-500 sm:text-sm">{label}</span>
              </button>
            );
          })}
        </div>

        {/* Busqueda */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por descripción o código" className="bg-white pl-9" aria-label="Buscar pedidos" />
          </div>
          {filter !== 'all' && (
            <Button variant="ghost" size="sm" onClick={() => setFilter('all')} className="self-start text-primary sm:self-auto">
              Ver todos los pedidos ({packages.length})
            </Button>
          )}
        </div>

        <section className="mt-5 space-y-4" aria-live="polite">
          {isLoading && [0, 1, 2].map((i) => <Skeleton key={i} className="h-44 w-full rounded-xl" />)}

          {isError && (
            <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-5 text-red-800">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
              <div>
                <p className="font-semibold">No pudimos cargar tus pedidos</p>
                <p className="text-sm">Revisa tu conexión e inténtalo de nuevo.</p>
                <Button size="sm" variant="outline" className="mt-3 border-red-300 bg-white" onClick={() => refetch()}>
                  Reintentar
                </Button>
              </div>
            </div>
          )}

          {!isLoading && !isError && packages.length === 0 && <EmptyState />}

          {!isLoading && !isError && packages.length > 0 && visible.length === 0 && (
            <div className="rounded-xl bg-white p-10 text-center text-gray-600 shadow-sm ring-1 ring-black/5">
              No hay pedidos que coincidan con tu búsqueda.
              <div>
                <Button variant="link" onClick={() => { setSearch(''); setFilter('all'); }}>Limpiar filtros</Button>
              </div>
            </div>
          )}

          {visible.map((pkg) => (
            <OrderCard key={pkg.id} pkg={pkg} />
          ))}
        </section>
      </div>
    </div>
  );
}

function OrderCard({ pkg }: { pkg: Package }) {
  const ui = isPackageStatus(pkg.status) ? STATUS_UI[pkg.status] : null;
  const ready = pkg.status === 'ready';

  return (
    <article className={cn('rounded-xl border-l-4 bg-white p-5 shadow-sm ring-1 ring-black/5 transition hover:shadow-md sm:p-6', ACCENT[pkg.status] ?? 'border-l-gray-300')}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold text-gray-900">{pkg.description}</h2>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-500">
            <span className="inline-flex items-center gap-1">
              <code className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs text-gray-700">{pkg.trackingId}</code>
              <CopyButton text={pkg.trackingId} label="código de rastreo" />
            </span>
            <span className="inline-flex items-center gap-1"><Weight className="h-3.5 w-3.5" aria-hidden />{formatWeight(pkg.weight)}</span>
            {pkg.cost && <span className="font-medium text-gray-700">${pkg.cost}</span>}
          </div>
        </div>
        <StatusBadge status={pkg.status} />
      </div>

      <div className="mt-6 px-1 sm:px-4">
        <PackageStepper pkg={pkg} />
      </div>
      {/* En pantallas pequenas los pasos no llevan texto: se muestra el estado actual */}
      <p className="mt-3 text-center text-sm font-medium text-gray-700 sm:hidden">{ui?.step}</p>

      {ready && (
        <Link href="/casillero#retiro" className="mt-5 flex items-center justify-between gap-3 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800 ring-1 ring-emerald-200 transition hover:bg-emerald-100">
          <span className="inline-flex items-center gap-2 font-medium"><MapPin className="h-4 w-4" aria-hidden />Listo para retirar: mira dónde y en qué horario</span>
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3 text-sm">
        <span className="text-gray-500">{ui?.hint}{shortDate(pkg.estimatedDate) && pkg.status !== 'delivered' ? ` · Llegada estimada: ${shortDate(pkg.estimatedDate)}` : ''}</span>
        <Link href={`/contact?type=tracking&package=${encodeURIComponent(pkg.trackingId)}`} className="inline-flex items-center gap-1 text-gray-500 hover:text-primary">
          <TriangleAlert className="h-3.5 w-3.5" aria-hidden />¿Problema con este pedido?
        </Link>
      </div>
    </article>
  );
}

function EmptyState() {
  return (
    <div className="rounded-2xl bg-white px-6 py-14 text-center shadow-sm ring-1 ring-black/5">
      <span className="mx-auto mb-4 inline-flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Box className="h-8 w-8" aria-hidden />
      </span>
      <h2 className="text-xl font-semibold text-gray-900">Aún no tienes pedidos</h2>
      <p className="mx-auto mt-2 max-w-md text-gray-600">
        Compra en tus tiendas favoritas de EE.UU. usando tu dirección personal y tus paquetes aparecerán aquí en cuanto lleguen a nuestra bodega.
      </p>
      <Link href="/casillero">
        <Button className="mt-6">
          Ver mi dirección en EE.UU. <ArrowRight className="ml-2 h-4 w-4" aria-hidden />
        </Button>
      </Link>
    </div>
  );
}
