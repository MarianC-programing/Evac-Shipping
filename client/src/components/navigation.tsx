import { useState } from 'react';
import { Link, useLocation } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, CreditCard, LayoutDashboard, LogOut, MapPin, Menu, MessageCircle, Package, PackageSearch, X, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useAuth, type SessionUser } from '@/lib/auth';
import { cn } from '@/lib/utils';

interface NavItem {
  path: string;
  label: string;
  icon?: LucideIcon;
}

const PUBLIC_ITEMS: NavItem[] = [
  { path: '/', label: 'Inicio' },
  { path: '/plans', label: 'Planes' },
  { path: '/location', label: 'Ubicación' },
  { path: '/contact', label: 'Contacto' },
];

/** Menu del area de cliente: lo que necesita alguien que ya tiene cuenta. */
const CUSTOMER_ITEMS: NavItem[] = [
  { path: '/pedidos', label: 'Mis pedidos', icon: PackageSearch },
  { path: '/casillero', label: 'Mi casillero', icon: MapPin },
  { path: '/mi-plan', label: 'Mi plan', icon: CreditCard },
  { path: '/contact', label: 'Contacto', icon: MessageCircle },
];

const ADMIN_ITEMS: NavItem[] = [{ path: '/admin/dashboard', label: 'Panel de administración', icon: LayoutDashboard }];

const initials = (u: SessionUser) => `${u.firstName[0] ?? ''}${u.lastName[0] ?? ''}`.toUpperCase();

export function Navigation() {
  const [location, setLocation] = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, status, logout } = useAuth();
  const { data: tenant } = useQuery<{ name: string }>({ queryKey: ['/api/tenant'], staleTime: 5 * 60_000 });

  const items = status === 'loading' ? [] : user ? (user.isAdmin ? ADMIN_ITEMS : CUSTOMER_ITEMS) : PUBLIC_ITEMS;
  const home = user ? (user.isAdmin ? '/admin/dashboard' : '/pedidos') : '/';

  const isActive = (path: string) => (path === '/' ? location === '/' : location.startsWith(path));

  const handleLogout = async () => {
    setMobileOpen(false);
    await logout();
    setLocation('/login');
  };

  return (
    <nav className="fixed top-0 z-50 w-full border-b border-gray-100 bg-white/90 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-white/80">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4">
          <Link href={home} className="flex shrink-0 items-center gap-3" aria-label="Ir al inicio">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-blue-700 text-white shadow-sm">
              <Package className="h-5 w-5" aria-hidden />
            </span>
            <span className="leading-tight">
              <span className="block max-w-[11rem] truncate text-xl font-bold text-primary">{tenant?.name ?? 'EVAC'}</span>
              <span className="block text-[11px] text-gray-500">USA → Panamá</span>
            </span>
          </Link>

          {/* Escritorio */}
          <div className="hidden items-center gap-1 md:flex">
            {items.map(({ path, label, icon: Icon }) => (
              <Link
                key={path}
                href={path}
                className={cn(
                  'inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  isActive(path) ? 'bg-primary/10 text-primary' : 'text-gray-700 hover:bg-gray-100 hover:text-primary'
                )}
                aria-current={isActive(path) ? 'page' : undefined}
              >
                {Icon && <Icon className="h-4 w-4" aria-hidden />}
                {label}
              </Link>
            ))}

            {status !== 'loading' &&
              (user ? (
                <DropdownMenu>
                  <DropdownMenuTrigger className="ml-2 flex items-center gap-2 rounded-full py-1 pl-1 pr-2 transition hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary" aria-label="Menú de usuario">
                    <Avatar className="h-9 w-9">
                      <AvatarFallback className="bg-primary text-sm font-semibold text-white">{initials(user)}</AvatarFallback>
                    </Avatar>
                    <ChevronDown className="h-4 w-4 text-gray-500" aria-hidden />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-64">
                    <DropdownMenuLabel className="font-normal">
                      <p className="font-semibold text-gray-900">{user.firstName} {user.lastName}</p>
                      <p className="truncate text-xs text-gray-500">{user.email}</p>
                      <p className="mt-1.5 inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                        {user.isAdmin ? 'Administrador' : `Casillero ${user.mailboxId}`}
                      </p>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {(user.isAdmin ? ADMIN_ITEMS : CUSTOMER_ITEMS).map(({ path, label, icon: Icon }) => (
                      <DropdownMenuItem key={path} asChild className="cursor-pointer">
                        <Link href={path}>{Icon && <Icon className="mr-2 h-4 w-4" aria-hidden />}{label}</Link>
                      </DropdownMenuItem>
                    ))}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={handleLogout} className="cursor-pointer text-red-600 focus:text-red-600">
                      <LogOut className="mr-2 h-4 w-4" aria-hidden />Cerrar sesión
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <Link href="/login"><Button size="sm" className="ml-2">Iniciar sesión</Button></Link>
              ))}
          </div>

          {/* Movil */}
          <Button variant="ghost" size="sm" className="md:hidden" onClick={() => setMobileOpen((o) => !o)} aria-label={mobileOpen ? 'Cerrar menú' : 'Abrir menú'} aria-expanded={mobileOpen}>
            {mobileOpen ? <X /> : <Menu />}
          </Button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t bg-white md:hidden">
          {user && (
            <div className="flex items-center gap-3 border-b bg-slate-50 px-4 py-3">
              <Avatar className="h-10 w-10">
                <AvatarFallback className="bg-primary font-semibold text-white">{initials(user)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate font-semibold text-gray-900">{user.firstName} {user.lastName}</p>
                <p className="text-xs text-gray-500">{user.isAdmin ? 'Administrador' : `Casillero ${user.mailboxId}`}</p>
              </div>
            </div>
          )}
          <div className="space-y-1 px-2 py-3">
            {items.map(({ path, label, icon: Icon }) => (
              <Link
                key={path}
                href={path}
                onClick={() => setMobileOpen(false)}
                className={cn('flex items-center gap-3 rounded-md px-3 py-2.5 text-base font-medium', isActive(path) ? 'bg-primary/10 text-primary' : 'text-gray-700 hover:bg-gray-50 hover:text-primary')}
              >
                {Icon && <Icon className="h-5 w-5" aria-hidden />}
                {label}
              </Link>
            ))}
            {user ? (
              <button onClick={handleLogout} className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-base font-medium text-red-600 hover:bg-red-50">
                <LogOut className="h-5 w-5" aria-hidden />Cerrar sesión
              </button>
            ) : (
              status !== 'loading' && <Link href="/login" onClick={() => setMobileOpen(false)} className="block rounded-md px-3 py-2.5 text-base font-medium text-primary hover:bg-gray-50">Iniciar sesión</Link>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
