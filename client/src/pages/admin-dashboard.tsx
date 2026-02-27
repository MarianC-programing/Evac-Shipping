import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/hooks/use-toast';
import type { Contact } from '@shared/schema';
import { AlertCircle, RefreshCw, Mail, User, CheckCircle2, Loader2 } from 'lucide-react';

export default function AdminDashboard() {
  const { user } = useAuth();
  const adminToken = localStorage.getItem('ADMIN_TOKEN');
  const { toast } = useToast();
  const [updatingContactId, setUpdatingContactId] = useState<number | null>(null);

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

  return (
    <div className="container mx-auto py-10 space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-4xl font-bold">Panel de Administración</h1>
          <p className="text-gray-600 mt-2">Bienvenido, {user.firstName} {user.lastName}</p>
          <p className="text-gray-500 text-sm mt-1">Gestiona los mensajes de contacto de los usuarios</p>
        </div>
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

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5" />
            Mensajes de Contacto ({contacts.length})
          </CardTitle>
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
                  {contacts.map((contact) => (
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
                        {contact.createdAt
                          ? new Date(contact.createdAt).toLocaleDateString('es-ES')
                          : '-'}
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
    </div>
  );
}

