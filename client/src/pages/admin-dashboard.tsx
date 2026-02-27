import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/hooks/use-toast';
import CreatePackageModal from '@/components/CreatePackageModal';
import EditPackageModal from '@/components/EditPackageModal';
import type { Contact, Package } from '@shared/schema';
import { AlertCircle, RefreshCw, Mail, User, CheckCircle2, Loader2, Filter, Edit2, Package as PackageIcon, Search } from 'lucide-react';

export default function AdminDashboard() {
  const { user } = useAuth();
  const adminToken = localStorage.getItem('ADMIN_TOKEN');
  const { toast } = useToast();
  const [updatingContactId, setUpdatingContactId] = useState<number | null>(null);
  const [filterByPending, setFilterByPending] = useState(false);
  const [packageSearchQuery, setPackageSearchQuery] = useState('');
  const [selectedPackageForEdit, setSelectedPackageForEdit] = useState<Package | null>(null);
  const [editPackageOpen, setEditPackageOpen] = useState(false);

  const {
    data: contacts = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin', 'contacts'],
    queryFn: async () => {
      if (!adminToken || !user?.id) {
        throw new Error('Token de admin o ID de usuario no configurado');
      }
      const res = await fetch('/api/admin/contacts', {
        method: 'GET',
        headers: {
          'x-admin-token': adminToken,
          'x-user-id': String(user.id),
        },
        credentials: 'include',
      });
      
      if (!res.ok) {
        throw new Error(`Error ${res.status}: ${await res.text()}`);
      }
      
      return (await res.json()) as Contact[];
    },
    enabled: !!adminToken && !!user?.id,
  });

  const {
    data: packages = [],
    isLoading: packagesLoading,
    refetch: refetchPackages,
  } = useQuery({
    queryKey: ['admin', 'packages'],
    queryFn: async () => {
      if (!adminToken || !user?.id) {
        throw new Error('Token de admin o ID de usuario no configurado');
      }
      const res = await fetch('/api/admin/packages', {
        method: 'GET',
        headers: {
          'x-admin-token': adminToken,
          'x-user-id': String(user.id),
        },
        credentials: 'include',
      });
      
      if (!res.ok) {
        throw new Error(`Error ${res.status}: ${await res.text()}`);
      }
      
      return (await res.json()) as Package[];
    },
    enabled: !!adminToken && !!user?.id,
  });

  const updateContactMutation = useMutation({
    mutationFn: async ({ contactId, resolved }: { contactId: number; resolved: boolean }) => {
      const res = await fetch(`/api/admin/contacts/${contactId}/resolved`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken!,
          'x-user-id': String(user!.id),
        },
        credentials: 'include',
        body: JSON.stringify({ resolved }),
      });

      if (!res.ok) {
        throw new Error(`Error ${res.status}: ${await res.text()}`);
      }

      return await res.json();
    },
    onSuccess: (data) => {
      toast({
        title: 'Éxito',
        description: data.message,
      });
      refetch();
    },
    onError: (error: Error) => {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    },
    onSettled: () => {
      setUpdatingContactId(null);
    },
  });

  const handleMarkResolved = (contactId: number, currentResolved: boolean) => {
    setUpdatingContactId(contactId);
    updateContactMutation.mutate({
      contactId,
      resolved: !currentResolved,
    });
  };

  if (!user) {
    return (
      <div className="container mx-auto py-10">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Debes iniciar sesión para acceder al panel de administración.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (!adminToken) {
    return (
      <div className="container mx-auto py-10">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Token de admin no configurado en localStorage.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (!user.isAdmin) {
    return (
      <div className="container mx-auto py-10">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Acceso denegado: no tienes permisos de administrador.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  // Filtrar contactos
  const filteredContacts = filterByPending
    ? contacts.filter(c => !c.resolved)
    : contacts;

  // Filtrar paquetes por búsqueda
  const filteredPackages = packages.filter(pkg =>
    pkg.trackingId.toLowerCase().includes(packageSearchQuery.toLowerCase())
  );

  return (
    <div className="container mx-auto py-10 space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-4xl font-bold">Panel de Administración</h1>
          <p className="text-gray-600 mt-2">Bienvenido, {user.firstName} {user.lastName}</p>
          <p className="text-gray-500 text-sm mt-1">Gestiona los mensajes de contacto de los usuarios</p>
        </div>
        <div className="flex gap-2">
          <CreatePackageModal
            adminToken={adminToken!}
            userId={user!.id}
            onPackageCreated={() => {
              // Aquí podrías hacer algo cuando se crea un paquete
            }}
          />
          <Button
            onClick={() => refetch()}
            disabled={isLoading}
            variant="outline"
            size="sm"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Actualizar
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5" />
            Mensajes de Contacto ({filteredContacts.length}{filterByPending ? ` pendientes de ${contacts.length}` : ''})
          </CardTitle>
          <div className="flex gap-2 mt-4">
            <Button
              onClick={() => setFilterByPending(false)}
              variant={!filterByPending ? 'default' : 'outline'}
              size="sm"
              className="gap-2"
            >
              <Mail className="h-4 w-4" />
              Todos ({contacts.length})
            </Button>
            <Button
              onClick={() => setFilterByPending(true)}
              variant={filterByPending ? 'default' : 'outline'}
              size="sm"
              className="gap-2"
            >
              <Filter className="h-4 w-4" />
              Pendientes ({contacts.filter(c => !c.resolved).length})
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : isError ? (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                Error al cargar los contactos: {(error as Error)?.message}
              </AlertDescription>
            </Alert>
          ) : contacts.length === 0 ? (
            <div className="text-center py-12">
              <User className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">No hay mensajes de contacto aún</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nombre</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Asunto</TableHead>
                    <TableHead>Mensaje</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead>Fecha</TableHead>
                    <TableHead>Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredContacts.map((contact) => (
                    <TableRow key={contact.id} className="hover:bg-gray-50">
                      <TableCell className="font-medium">
                        {contact.firstName} {contact.lastName}
                      </TableCell>
                      <TableCell className="text-sm text-blue-600 hover:underline cursor-pointer">
                        {contact.email}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{contact.type || 'General'}</Badge>
                      </TableCell>
                      <TableCell className="max-w-md truncate text-sm">
                        {contact.message}
                      </TableCell>
                      <TableCell>
                        <Badge variant={contact.resolved ? 'default' : 'secondary'}>
                          {contact.resolved ? 'Resuelto' : 'Pendiente'}
                        </Badge>
                      </TableCell>
                     <TableCell className="text-sm text-gray-600">
                       {contact.createdAt && !isNaN(new Date(contact.createdAt).getTime())
                         ? formatDistanceToNow(new Date(contact.createdAt), { addSuffix: true, locale: es })
                             : 'Fecha no disponible'}
                      </TableCell>
                      <TableCell>
                        <Button
                          onClick={() => handleMarkResolved(contact.id, !!contact.resolved)}
                          disabled={updatingContactId === contact.id}
                          size="sm"
                          variant={contact.resolved ? 'outline' : 'default'}
                        >
                          {updatingContactId === contact.id ? (
                            <>
                              <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                              Actualizando...
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="h-4 w-4 mr-1" />
                              {contact.resolved ? 'Desmarcar' : 'Marcar'}
                            </>
                          )}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PackageIcon className="h-5 w-5" />
            Gestión de Paquetes ({filteredPackages.length})
          </CardTitle>
          <div className="flex gap-2 mt-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Buscar por ID de rastreo..."
                value={packageSearchQuery}
                onChange={(e) => setPackageSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Button
              onClick={() => refetchPackages()}
              disabled={packagesLoading}
              variant="outline"
              size="sm"
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              Actualizar
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {packagesLoading ? (
            <div className="space-y-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : packages.length === 0 ? (
            <div className="text-center py-12">
              <PackageIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">No hay paquetes disponibles</p>
            </div>
          ) : filteredPackages.length === 0 ? (
            <div className="text-center py-12">
              <PackageIcon className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500">No se encontraron paquetes con ese ID de rastreo</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID Rastreo</TableHead>
                    <TableHead>Usuario ID</TableHead>
                    <TableHead>Descripción</TableHead>
                    <TableHead>Peso (lbs)</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead>Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredPackages.map((pkg) => (
                    <TableRow key={pkg.id} className="hover:bg-gray-50">
                      <TableCell className="font-mono font-medium text-blue-600">
                        {pkg.trackingId}
                      </TableCell>
                      <TableCell className="text-sm">
                        #{pkg.userId}
                      </TableCell>
                      <TableCell className="max-w-xs truncate text-sm">
                        {pkg.description}
                      </TableCell>
                      <TableCell className="text-sm">
                        {pkg.weight} lbs
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {pkg.status === 'pending' && 'Pendiente'}
                          {pkg.status === 'transit' && 'En Tránsito'}
                          {pkg.status === 'arrived' && 'Llegó'}
                          {pkg.status === 'ready' && 'Listo'}
                          {pkg.status === 'delivered' && 'Entregado'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Button
                          onClick={() => {
                            setSelectedPackageForEdit(pkg);
                            setEditPackageOpen(true);
                          }}
                          size="sm"
                          variant="outline"
                          className="gap-2"
                        >
                          <Edit2 className="h-4 w-4" />
                          Editar
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {selectedPackageForEdit && (
        <EditPackageModal
          package={selectedPackageForEdit}
          open={editPackageOpen}
          onOpenChange={setEditPackageOpen}
          adminToken={adminToken!}
          userId={user!.id}
          onPackageUpdated={() => {
            refetchPackages();
          }}
        />
      )}
    </div>
  );
}
