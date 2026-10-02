import { Link } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BadgeCheck, CalendarDays, Mailbox, MessageCircle, PackageSearch } from 'lucide-react';
import type { Package } from '@shared/schema';
import { useAuth } from '@/lib/auth';
import { PLANS, getPlan } from '@/lib/plans';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { PageHeader, HeaderChip } from '@/components/portal/page-header';
import { RequireAuth } from '@/components/portal/require-auth';

export default function MyPlanPage() {
  return (
    <RequireAuth>
      <MyPlan />
    </RequireAuth>
  );
}

function MyPlan() {
  const { user } = useAuth();
  const { data: packages } = useQuery<Package[]>({ queryKey: ['/api/packages/mine'] });
  const current = getPlan(user!.plan);
  const others = PLANS.filter((p) => p.id !== current.id);
  const since = new Date(user!.memberSince).toLocaleDateString('es-PA', { month: 'long', year: 'numeric' });

  const requestChange = (name: string) => `/contact?type=billing&message=${encodeURIComponent(`Quiero cambiar mi plan a ${name}.`)}`;

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50 pb-16">
      <PageHeader eyebrow="Mi plan" title={current.name} subtitle={current.description}>
        <HeaderChip icon={CalendarDays}>Miembro desde {since}</HeaderChip>
        <HeaderChip icon={Mailbox}>Casillero {user!.mailboxId}</HeaderChip>
      </PageHeader>

      <div className="container relative mx-auto -mt-10 space-y-8 px-4">
        {/* Plan actual */}
        <section className="rounded-2xl bg-white p-6 shadow-md ring-2 ring-primary sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary"><BadgeCheck className="h-4 w-4" aria-hidden />Tu plan actual</span>
              <h2 className="mt-3 text-2xl font-bold text-gray-900">{current.name}</h2>
              <p className="mt-1 text-gray-600">{current.description}</p>
            </div>
            <div className="text-right">
              <p className="text-4xl font-bold text-gray-900">{current.price}</p>
              <p className="text-sm text-gray-500">{current.unit}</p>
            </div>
          </div>

          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {current.features.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 rounded-lg bg-slate-50 px-4 py-3 text-gray-800">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary"><Icon className="h-4 w-4" aria-hidden /></span>
                {text}
              </li>
            ))}
          </ul>

          <div className="mt-6 flex flex-wrap items-center gap-6 border-t border-gray-100 pt-5 text-sm text-gray-600">
            <span className="inline-flex items-center gap-2"><PackageSearch className="h-4 w-4 text-primary" aria-hidden /><strong className="text-gray-900">{packages ? packages.length : '–'}</strong> pedidos registrados</span>
          </div>
        </section>

        {/* Otros planes */}
        {others.length > 0 && (
          <section>
            <h2 className="mb-1 text-xl font-semibold text-gray-900">¿Necesitas más?</h2>
            <p className="mb-4 text-gray-600">Cambiar de plan es simple: envíanos tu solicitud y lo activamos.</p>
            <div className="grid gap-5 md:grid-cols-2">
              {others.map((plan) => (
                <article key={plan.id} className={cn('relative flex flex-col rounded-xl bg-white p-6 shadow-sm ring-1 ring-black/5', plan.highlighted && 'ring-2 ring-amber-400')}>
                  {plan.highlighted && <span className="absolute -top-3 right-5 rounded-full bg-amber-400 px-3 py-0.5 text-xs font-bold text-amber-950">Más popular</span>}
                  <div className="flex items-baseline justify-between">
                    <h3 className="text-lg font-semibold text-gray-900">{plan.name}</h3>
                    <p className="text-right"><span className="text-2xl font-bold text-gray-900">{plan.price}</span> <span className="text-sm text-gray-500">{plan.unit}</span></p>
                  </div>
                  <p className="mt-1 text-sm text-gray-600">{plan.description}</p>
                  <ul className="mt-4 flex-1 space-y-2 text-sm text-gray-700">
                    {plan.features.slice(0, 4).map(({ icon: Icon, text }) => (
                      <li key={text} className="flex items-center gap-2"><Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden />{text}</li>
                    ))}
                  </ul>
                  <Link href={requestChange(plan.name)}>
                    <Button variant={plan.highlighted ? 'default' : 'outline'} className="mt-5 w-full">Solicitar cambio a {plan.name}<ArrowRight className="ml-2 h-4 w-4" aria-hidden /></Button>
                  </Link>
                </article>
              ))}
            </div>
          </section>
        )}

        <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-5 shadow-sm ring-1 ring-black/5">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary"><MessageCircle className="h-5 w-5" aria-hidden /></span>
            <p className="text-gray-700"><strong className="text-gray-900">¿Dudas sobre tu plan?</strong> Escríbenos y te ayudamos.</p>
          </div>
          <Link href="/contact?type=billing"><Button variant="outline">Contactar</Button></Link>
        </section>
      </div>
    </div>
  );
}
