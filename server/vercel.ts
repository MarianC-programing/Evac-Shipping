import type { IncomingMessage, ServerResponse } from "http";
import { createApp } from "./app";

/**
 * Punto de entrada de la funcion serverless de Vercel (/api/*).
 * La app se construye una sola vez por instancia (arranque en frio) y se reutiliza.
 * El frontend y los archivos estaticos los sirve Vercel directamente (ver scripts/vercel-config.ts).
 */
const ready = createApp().then(({ app }) => app);

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const app = await ready;
  (app as unknown as (req: IncomingMessage, res: ServerResponse) => void)(req, res);
}
