import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/auth';
import { AuthLoading } from '@/components/auth-loading';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import type { Package } from '@shared/schema';
import { AlertCircle, Package as PackageIcon, Truck, CheckCircle2, Clock, MapPin, FileText } from 'lucide-react';
import { useLocation } from 'wouter';

const statusColors: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-800',
  transit: 'bg-blue-100 text-blue-800',
  arrived: 'bg-purple-100 text-purple-800',
  ready: 'bg-green-100 text-green-800',
  delivered: 'bg-gray-100 text-gray-800',
};

const statusLabels: Record<string, string> = {
  pending: 'Pendiente',
  transit: 'En Tránsito',
  arrived: 'Llegó al Casillero',
  ready: 'Listo para Retirar',
  delivered: 'Entregado',
};

const statusIcons: Record<string, React.ReactNode> = {
  pending: <Clock className="h-4 w-4" />,
  transit: <Truck className="h-4 w-4" />,
  arrived: <MapPin className="h-4 w-4" />,
  ready: <CheckCircle2 className="h-4 w-4" />,
  delivered: <FileText className="h-4 w-4" />,
};

export default function PackagesPage() {
  const { user, status } = useAuth();
  const [, setLocation] = useLocation();

  const { data: packages = [], isLoading, isError, error } = useQuery({
    queryKey: ['packages', 'mine', user?.id],
    queryFn: async () => {
      // El servidor devuelve solo los paquetes del usuario de la sesión (no se envía ningún id).
      const res = await fetch('/api/packages/mine', { credentials: 'include' });
      if (!res.ok) throw new Error('Error al cargar paquetes');
      return (await res.json()) as Package[];
    },
    enabled: !!user,
  });

  if (status === 'loading') return <AuthLoading />;

  if (!user) {
    return (
      <div className="container mx-auto py-10">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Debes iniciar sesión para ver tus paquetes.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-10 space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-4xl font-bold">Mis Paquetes</h1>
          <p className="text-gray-600 mt-2">Bienvenido, {user.firstName} {user.lastName}</p>
          <p className="text-gray-500 text-sm mt-1">Aquí puedes ver todos tus envíos y su estado actual</p>
        </div>
        <Button onClick={() => setLocation('/tracking')} variant="outline">
          Rastrear por ID
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PackageIcon className="h-5 w-5" />
            Tus Paquetes ({packages.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : isError ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Error al cargar paquetes: {(error as Error)?.message}
              </AlertDescription>
            </Alert>
          ) : packages.length === 0 ? (
            <div className="text-center py-12">
              <PackageIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">No tienes paquetes aún</p>
              <p className="text-gray-400 text-sm mt-2">Los paquetes que recibas aparecerán aquí</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID de Rastreo</TableHead>
                    <TableHead>Descripción</TableHead>
                    <TableHead>Peso (lbs)</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead>Recibido</TableHead>
                    <TableHead>En Tránsito</TableHead>
                    <TableHead>Llegó</TableHead>
                    <TableHead>Entregado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {packages.map((pkg) => (
                    <TableRow key={pkg.id} className="hover:bg-gray-50">
                      <TableCell className="font-mono font-medium text-blue-600">
                        {pkg.trackingId}
                      </TableCell>
                      <TableCell className="text-sm">
                        {pkg.description}
                      </TableCell>
                      <TableCell className="text-sm">
                        {pkg.weight}
                      </TableCell>
                      <TableCell>
                        <Badge className={`${statusColors[pkg.status] || 'bg-gray-100 text-gray-800'} flex items-center gap-1 w-fit`}>
                          {statusIcons[pkg.status]}
                          {statusLabels[pkg.status] || pkg.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-gray-500">
                        {pkg.receivedDate ? new Date(pkg.receivedDate).toLocaleDateString('es-PA') : '-'}
                      </TableCell>
                      <TableCell className="text-sm text-gray-500">
                        {pkg.transitDate ? new Date(pkg.transitDate).toLocaleDateString('es-PA') : '-'}
                      </TableCell>
                      <TableCell className="text-sm text-gray-500">
                        {pkg.arrivedDate ? new Date(pkg.arrivedDate).toLocaleDateString('es-PA') : '-'}
                      </TableCell>
                      <TableCell className="text-sm text-gray-500">
                        {pkg.deliveredDate ? new Date(pkg.deliveredDate).toLocaleDateString('es-PA') : '-'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {packages.length > 0 && (
        <div className="grid md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Total de Paquetes</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">{packages.length}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Pendientes</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">{packages.filter(p => p.status === 'received_us').length}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">En Tránsito</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">{packages.filter(p => p.status === 'transit').length}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-600">Listos para Retirar</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">{packages.filter(p => p.status === 'ready').length}</p>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
