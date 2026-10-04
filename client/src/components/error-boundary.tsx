import { Component, type ErrorInfo, type ReactNode } from 'react';
import { TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface Props {
  children: ReactNode;
}

/**
 * Evita la pantalla en blanco si un componente falla al renderizar. Muestra un mensaje amable
 * (nunca el detalle tecnico del error, que va solo a la consola) con salidas claras.
 * En App se usa con `key={ruta}`: al navegar a otra pagina se recupera solo.
 */
export class ErrorBoundary extends Component<Props, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div role="alert" className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
        <span className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-full bg-amber-50 text-amber-600">
          <TriangleAlert className="h-8 w-8" aria-hidden />
        </span>
        <h1 className="text-2xl font-bold text-gray-900">Algo no salió como esperábamos</h1>
        <p className="mt-2 text-gray-600">Ocurrió un error al mostrar esta página. Tus datos están a salvo; puedes intentarlo de nuevo.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button onClick={() => window.location.reload()}>Recargar la página</Button>
          <Button variant="outline" onClick={() => window.location.assign('/')}>Ir al inicio</Button>
        </div>
      </div>
    );
  }
}
