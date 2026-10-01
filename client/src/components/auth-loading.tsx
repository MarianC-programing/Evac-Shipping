import { Loader2 } from 'lucide-react';

/** Se muestra mientras se comprueba la sesión, para no parpadear "debes iniciar sesión". */
export function AuthLoading() {
  return (
    <div className="container mx-auto py-20 flex justify-center" role="status" aria-label="Comprobando sesión">
      <Loader2 className="h-8 w-8 animate-spin text-gray-400" />
    </div>
  );
}
