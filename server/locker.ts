import type { Tenant, User } from "@shared/schema";
import { lockerInfoSchema } from "@shared/validation";

/**
 * Arma la vista personalizada del casillero de UN usuario a partir de la configuracion de su empresa.
 * Se calcula en el servidor: el cliente no puede alterar el casillero ni ver el de otra empresa.
 */
export function buildLocker(tenant: Tenant, user: Pick<User, "firstName" | "lastName" | "mailboxId">) {
  // Si la configuracion guardada fuera invalida se trata como "sin configurar" en vez de fallar.
  const parsed = lockerInfoSchema.safeParse(tenant.lockerInfo ?? {});
  const info = parsed.success ? parsed.data : {};
  const wh = info.usWarehouse;
  const recipient = `${user.firstName} ${user.lastName}`.trim();

  return {
    tenantName: tenant.name,
    mailboxId: user.mailboxId,
    recipient,
    usAddress: wh
      ? {
          name: recipient,
          line1: wh.line1,
          // El numero de casillero identifica al cliente dentro de la bodega: va como "Suite EV00002"
          line2: `${wh.suiteLabel} ${user.mailboxId.replace(/^#/, "")}`,
          city: wh.city,
          state: wh.state,
          zip: wh.zip,
          country: wh.country,
          phone: wh.phone ?? null,
        }
      : null,
    pickup: info.pickup ?? null,
  };
}
