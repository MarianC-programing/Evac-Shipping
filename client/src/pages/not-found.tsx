import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { Package, ArrowLeft, Frown } from "lucide-react";

export default function NotFound() {
  const [, setLocation] = useLocation();

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 px-4">
      <div className="text-center max-w-md">
        {/* Paquete perdido - Ilustración ASCII */}
        <div className="mb-8 relative">
          <div className="inline-block">
            <div className="text-6xl mb-4">
              <Package className="h-24 w-24 text-gray-400 mx-auto opacity-50" />
            </div>
            <div className="absolute top-0 right-0">
              <Frown className="h-12 w-12 text-red-400" />
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <h1 className="text-5xl font-black text-gray-900">404</h1>
          <h2 className="text-3xl font-bold text-gray-800">Paquete Perdido</h2>
          
          <p className="text-gray-600 text-lg">
            Parece que el paquete que buscas se perdió en el camino. 📦❌
          </p>
          
          <p className="text-gray-500 text-sm">
            La página que intentas acceder no existe. No te preocupes, vuelve al inicio y continúa navegando.
          </p>

          <div className="flex gap-3 justify-center pt-6">
            <Button
              onClick={() => setLocation("/")}
              size="lg"
              className="gap-2"
            >
              <ArrowLeft className="h-4 w-4" />
              Volver al Inicio
            </Button>
            <Button
              onClick={() => setLocation("/tracking")}
              variant="outline"
              size="lg"
              className="gap-2"
            >
              <Package className="h-4 w-4" />
              Rastrear Paquete
            </Button>
          </div>
        </div>

        <p className="text-gray-400 text-xs mt-12">
          Código de error: 404 • Página no encontrada
        </p>
      </div>
    </div>
  );
}
