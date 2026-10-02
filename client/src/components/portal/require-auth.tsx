import { useEffect, type ReactNode } from 'react';
import { useLocation } from 'wouter';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { AuthLoading } from '@/components/auth-loading';

/** Protege una pagina: espera a conocer la sesion, redirige a /login si no hay y (opcional) exige rol admin. */
export function RequireAuth({ children, admin = false }: { children: ReactNode; admin?: boolean }) {
  const { user, status } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (status === 'anonymous') setLocation('/login');
  }, [status, setLocation]);

  if (status === 'loading') return <AuthLoading />;
  if (!user) return null;

  if (admin && !user.isAdmin) {
    return (
      <div className="container mx-auto flex flex-col items-center px-4 py-24 text-center">
        <ShieldAlert className="mb-4 h-12 w-12 text-amber-500" />
        <h1 className="text-2xl font-bold text-gray-900">Acceso restringido</h1>
        <p className="mt-2 text-gray-600">Esta sección es solo para administradores.</p>
      </div>
    );
  }
  return <>{children}</>;
}
