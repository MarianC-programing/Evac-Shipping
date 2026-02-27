import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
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
import { Loader2 } from 'lucide-react';
import type { Package } from '@shared/schema';

const editPackageSchema = z.object({
  description: z.string().min(1, "La descripción es requerida"),
  weight: z.string().min(1, "El peso es requerido"),
  status: z.string().min(1, "Selecciona un estado"),
});

type EditPackageForm = z.infer<typeof editPackageSchema>;

interface EditPackageModalProps {
  package: Package;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  adminToken: string;
  userId: number;
  onPackageUpdated?: () => void;
}

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Pendiente' },
  { value: 'transit', label: 'En Tránsito' },
  { value: 'arrived', label: 'Llegó al Casillero' },
  { value: 'ready', label: 'Listo para Retirar' },
  { value: 'delivered', label: 'Entregado' },
];

export default function EditPackageModal({
  package: pkg,
  open,
  onOpenChange,
  adminToken,
  userId,
  onPackageUpdated,
}: EditPackageModalProps) {
  const { toast } = useToast();

  const form = useForm<EditPackageForm>({
    resolver: zodResolver(editPackageSchema),
    defaultValues: {
      description: pkg.description,
      weight: pkg.weight,
      status: pkg.status,
    },
  });

  const updatePackageMutation = useMutation({
    mutationFn: async (data: EditPackageForm) => {
      const res = await fetch(`/api/admin/packages/${pkg.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken,
          'x-user-id': String(userId),
        },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const error = await res.text();
        throw new Error(error || 'Error al actualizar paquete');
      }

      return await res.json();
    },
    onSuccess: (data) => {
      toast({
        title: 'Éxito',
        description: data.message || 'Paquete actualizado exitosamente',
      });
      onOpenChange(false);
      onPackageUpdated?.();
    },
    onError: (error: Error) => {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const onSubmit = (data: EditPackageForm) => {
    updatePackageMutation.mutate(data);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Editar Paquete</DialogTitle>
          <DialogDescription>
            ID: {pkg.trackingId} • Usuario ID: {pkg.userId}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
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
                      disabled={updatePackageMutation.isPending}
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
                      disabled={updatePackageMutation.isPending}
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
                  <FormLabel>Estado</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                    disabled={updatePackageMutation.isPending}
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
                onClick={() => onOpenChange(false)}
                disabled={updatePackageMutation.isPending}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={updatePackageMutation.isPending}
                className="gap-2"
              >
                {updatePackageMutation.isPending && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                {updatePackageMutation.isPending ? 'Guardando...' : 'Guardar Cambios'}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
