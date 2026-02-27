import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Plus } from 'lucide-react';
import type { User } from '@shared/schema';

const createPackageSchema = z.object({
  trackingId: z.string().min(5, "ID de rastreo debe tener al menos 5 caracteres"),
  userId: z.string().min(1, "Selecciona un usuario"),
  description: z.string().min(1, "La descripción es requerida"),
  weight: z.string().min(1, "El peso es requerido"),
  status: z.string().min(1, "Selecciona un estado"),
});

type CreatePackageForm = z.infer<typeof createPackageSchema>;

interface CreatePackageModalProps {
  adminToken: string;
  userId: number;
  onPackageCreated?: () => void;
}

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Pendiente' },
  { value: 'transit', label: 'En Tránsito' },
  { value: 'arrived', label: 'Llegó al Casillero' },
  { value: 'ready', label: 'Listo para Retirar' },
  { value: 'delivered', label: 'Entregado' },
];

export default function CreatePackageModal({
  adminToken,
  userId,
  onPackageCreated,
}: CreatePackageModalProps) {
  const [open, setOpen] = useState(false);
  const { toast } = useToast();

  const form = useForm<CreatePackageForm>({
    resolver: zodResolver(createPackageSchema),
    defaultValues: {
      trackingId: '',
      userId: '',
      description: '',
      weight: '',
      status: 'pending',
    },
  });

  // Fetch all users para el dropdown
  const { data: users = [] } = useQuery({
    queryKey: ['admin', 'users'],
    queryFn: async () => {
      const res = await fetch('/api/admin/users', {
        method: 'GET',
        headers: {
          'x-admin-token': adminToken,
          'x-user-id': String(userId),
        },
      });
      if (!res.ok) throw new Error('Error al cargar usuarios');
      return (await res.json()) as Omit<User, 'password'>[];
    },
    enabled: !!adminToken && !!userId,
  });

  const createPackageMutation = useMutation({
    mutationFn: async (data: CreatePackageForm) => {
      const res = await fetch('/api/admin/packages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken,
          'x-user-id': String(userId),
        },
        body: JSON.stringify({
          trackingId: data.trackingId,
          userId: parseInt(data.userId),
          description: data.description,
          weight: data.weight,
          status: data.status,
        }),
      });

      if (!res.ok) {
        const error = await res.text();
        throw new Error(error || 'Error al crear paquete');
      }

      return await res.json();
    },
    onSuccess: (data) => {
      toast({
        title: 'Éxito',
        description: data.message || 'Paquete creado exitosamente',
      });
      form.reset();
      setOpen(false);
      onPackageCreated?.();
    },
    onError: (error: Error) => {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const onSubmit = (data: CreatePackageForm) => {
    createPackageMutation.mutate(data);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2">
          <Plus className="h-4 w-4" />
          Crear Paquete
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Crear Nuevo Paquete</DialogTitle>
          <DialogDescription>
            Ingresa los detalles del paquete que deseas crear
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
            <FormField
              control={form.control}
              name="trackingId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>ID de Rastreo</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="#EV20260227-001"
                      {...field}
                      disabled={createPackageMutation.isPending}
                    />
                  </FormControl>
                  <FormDescription>
                    Identificador único del paquete
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="userId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Usuario</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                    disabled={createPackageMutation.isPending}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecciona un usuario" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {users.map((user) => (
                        <SelectItem key={user.id} value={String(user.id)}>
                          {user.firstName} {user.lastName} ({user.email})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Descripción</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Describe el contenido del paquete..."
                      {...field}
                      disabled={createPackageMutation.isPending}
                      rows={3}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="weight"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Peso (lbs)</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="5.2"
                      type="text"
                      {...field}
                      disabled={createPackageMutation.isPending}
                    />
                  </FormControl>
                  <FormDescription>
                    Peso del paquete en libras
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Estado Inicial</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                    disabled={createPackageMutation.isPending}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {STATUS_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={createPackageMutation.isPending}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={createPackageMutation.isPending}
                className="gap-2"
              >
                {createPackageMutation.isPending && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                {createPackageMutation.isPending ? 'Creando...' : 'Crear Paquete'}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
