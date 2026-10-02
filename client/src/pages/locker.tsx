import { useEffect } from 'react';
import { Link } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ArrowRight, Clock, ExternalLink, Info, Mail, MapPin, Package, Phone, ShoppingCart, Store, Warehouse, Mailbox } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { PageHeader, HeaderChip } from '@/components/portal/page-header';
import { CopyButton } from '@/components/portal/copy-button';
import { RequireAuth } from '@/components/portal/require-auth';

interface LockerData {
  tenantName: string;
  mailboxId: string;
  recipient: string;
  usAddress: { name: string; line1: string; line2: string; city: string; state: string; zip: string; country: string; phone: string | null } | null;
  pickup: { name: string; line1: string; line2?: string; city?: string; phone?: string; email?: string; hours?: { label: string; value: string }[] } | null;
}

export default function LockerPage() {
  return (
    <RequireAuth>
      <Locker />
    </RequireAuth>
  );
}

function Locker() {
  const { data, isLoading, isError, refetch } = useQuery<LockerData>({ queryKey: ['/api/locker'] });

  // Permite llegar directo a /casillero#retiro desde un pedido "listo para retirar"
  useEffect(() => {
    if (data && window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [data]);

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50 pb-16">
      <PageHeader eyebrow="Mi casillero" title="Tu dirección en Estados Unidos" subtitle="Usa esta dirección en tus compras en línea. Nosotros recibimos tus paquetes y los llevamos hasta Panamá.">
        {data && <HeaderChip icon={Mailbox}>Casillero {data.mailboxId}</HeaderChip>}
      </PageHeader>

      <div className="container relative mx-auto -mt-10 grid gap-6 px-4 lg:grid-cols-3">
        {isLoading && (
          <>
            <Skeleton className="h-96 rounded-xl lg:col-span-2" />
            <Skeleton className="h-96 rounded-xl" />
          </>
        )}

        {isError && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-5 text-red-800 lg:col-span-3">
            <AlertCircle className="mt-0.5 h-5 w-5" aria-hidden />
            <div>
              <p className="font-semibold">No pudimos cargar tu casillero</p>
              <Button size="sm" variant="outline" className="mt-3 border-red-300 bg-white" onClick={() => refetch()}>Reintentar</Button>
            </div>
          </div>
        )}

        {data && (
          <>
            <div className="space-y-6 lg:col-span-2">
              <USAddressCard data={data} />
              <HowItWorks />
            </div>
            <div className="space-y-6">
              <PickupCard pickup={data.pickup} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function USAddressCard({ data }: { data: LockerData }) {
  const a = data.usAddress;

  if (!a) {
    return (
      <section className="rounded-xl bg-white p-6 shadow-md ring-1 ring-black/5 sm:p-8">
        <div className="flex items-start gap-4">
          <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600"><Warehouse className="h-6 w-6" aria-hidden /></span>
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Estamos habilitando tu dirección en EE.UU.</h2>
            <p className="mt-1 text-gray-600">Tu número de casillero ya está reservado: <strong className="font-mono">{data.mailboxId}</strong>. En cuanto tengamos la dirección de la bodega te la mostraremos aquí.</p>
            <Link href="/contact?type=general&message=Quisiera%20conocer%20la%20direcci%C3%B3n%20de%20mi%20casillero%20en%20EE.UU.">
              <Button className="mt-4">Preguntar por mi dirección <ArrowRight className="ml-2 h-4 w-4" aria-hidden /></Button>
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const fields: [string, string][] = [
    ['Nombre', a.name],
    ['Dirección (línea 1)', a.line1],
    ['Dirección (línea 2)', a.line2],
    ['Ciudad', a.city],
    ['Estado', a.state],
    ['Código postal (ZIP)', a.zip],
    ['País', a.country],
    ...(a.phone ? ([['Teléfono', a.phone]] as [string, string][]) : []),
  ];
  const full = [a.name, a.line1, a.line2, `${a.city}, ${a.state} ${a.zip}`, a.country].join('\n');

  return (
    <section className="rounded-xl bg-white shadow-md ring-1 ring-black/5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Warehouse className="h-6 w-6" aria-hidden /></span>
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Dirección de envío en EE.UU.</h2>
            <p className="text-sm text-gray-500">Cópiala campo por campo o completa.</p>
          </div>
        </div>
        <CopyButton variant="full" text={full} label="Copiar dirección completa" />
      </div>

      <dl className="grid gap-px bg-gray-100 sm:grid-cols-2">
        {fields.map(([label, value]) => (
          <div key={label} className={`flex items-center justify-between gap-2 bg-white px-5 py-3.5 sm:px-6 ${label.startsWith('Dirección (línea 2)') ? 'bg-primary/5' : ''}`}>
            <div className="min-w-0">
              <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">{label}</dt>
              <dd className="truncate font-medium text-gray-900">{value}</dd>
            </div>
            <CopyButton text={value} label={label} />
          </div>
        ))}
      </dl>

      <div className="p-5 sm:p-6">
        <div className="flex gap-3 rounded-lg bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <p>
            <strong>Importante:</strong> incluye siempre tu casillero en la línea 2 (<span className="font-mono font-semibold">{a.line2}</span>). Sin él no podemos saber que el paquete es tuyo.
          </p>
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps = [
    { icon: ShoppingCart, title: 'Compra en línea', text: 'En cualquier tienda de EE.UU., usa tu dirección personal como dirección de envío.' },
    { icon: Package, title: 'Nosotros lo recibimos', text: 'Cuando llegue a nuestra bodega lo verás en Mis pedidos y seguirás cada etapa.' },
    { icon: Store, title: 'Retíralo en Panamá', text: 'Te avisamos cuando esté listo y lo retiras en nuestra oficina.' },
  ];
  return (
    <section className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-black/5 sm:p-8">
      <h2 className="mb-5 text-lg font-semibold text-gray-900">¿Cómo funciona?</h2>
      <ol className="grid gap-5 sm:grid-cols-3">
        {steps.map(({ icon: Icon, title, text }, i) => (
          <li key={title} className="relative">
            <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-primary text-white"><Icon className="h-5 w-5" aria-hidden /></span>
            <p className="font-semibold text-gray-900"><span className="mr-1 text-primary">{i + 1}.</span>{title}</p>
            <p className="mt-1 text-sm text-gray-600">{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function PickupCard({ pickup }: { pickup: LockerData['pickup'] }) {
  if (!pickup) {
    return (
      <section id="retiro" className="rounded-xl bg-white p-6 shadow-md ring-1 ring-black/5">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-gray-900"><MapPin className="h-5 w-5 text-primary" aria-hidden />Retiro en Panamá</h2>
        <p className="mt-2 text-sm text-gray-600">Pronto publicaremos aquí la dirección y el horario de retiro.</p>
      </section>
    );
  }
  const address = [pickup.line1, pickup.line2, pickup.city].filter(Boolean).join(', ');

  return (
    <section id="retiro" className="scroll-mt-24 rounded-xl bg-white shadow-md ring-1 ring-black/5">
      <div className="border-b border-gray-100 p-5">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-gray-900"><MapPin className="h-5 w-5 text-primary" aria-hidden />Retiro en Panamá</h2>
        <p className="mt-0.5 text-sm text-gray-500">{pickup.name}</p>
      </div>
      <div className="space-y-4 p-5 text-sm">
        <p className="text-gray-800">{address}</p>
        {pickup.phone && <p className="flex items-center gap-2 text-gray-700"><Phone className="h-4 w-4 text-gray-400" aria-hidden />{pickup.phone}</p>}
        {pickup.email && <p className="flex items-center gap-2 text-gray-700"><Mail className="h-4 w-4 text-gray-400" aria-hidden />{pickup.email}</p>}

        {pickup.hours && pickup.hours.length > 0 && (
          <div className="rounded-lg bg-slate-50 p-4">
            <p className="mb-2 flex items-center gap-2 font-medium text-gray-900"><Clock className="h-4 w-4 text-primary" aria-hidden />Horario</p>
            <ul className="space-y-1.5">
              {pickup.hours.map((h) => (
                <li key={h.label} className="flex justify-between gap-3 text-gray-600"><span>{h.label}</span><span className="font-medium text-gray-900">{h.value}</span></li>
              ))}
            </ul>
          </div>
        )}

        <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`} target="_blank" rel="noopener noreferrer">
          <Button variant="outline" className="w-full">Abrir en Google Maps <ExternalLink className="ml-2 h-4 w-4" aria-hidden /></Button>
        </a>
      </div>
    </section>
  );
}
