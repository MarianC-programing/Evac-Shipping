import express from "express";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { registerRoutes } from "../server/routes";

export interface Reply {
  status: number;
  json: any;
  /** Cabeceras Set-Cookie crudas de esta respuesta */
  setCookie: string[];
  headers: http.IncomingHttpHeaders;
}

/** Arranca una app Express real (mismas rutas y middlewares que produccion) en un puerto libre. */
export async function startApp() {
  const app = express();
  app.use(express.json({ limit: "100kb" }));
  const server = await registerRoutes(app);
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const port = (server.address() as AddressInfo).port;
  return { port, close: () => new Promise<void>((r) => server.close(() => r())) };
}

/**
 * Cliente HTTP con cookie jar (como un navegador). El Host selecciona la empresa:
 * "acme.test.local" -> tenant "acme".
 */
export class Client {
  cookies = new Map<string, string>();

  constructor(private port: number, public tenant = "acme") {}

  get sid(): string | undefined {
    return this.cookies.get("evac.sid");
  }

  request(
    method: string,
    path: string,
    opts: { body?: unknown; rawBody?: string; headers?: Record<string, string>; tenant?: string; noCookies?: boolean } = {}
  ): Promise<Reply> {
    return new Promise((resolve, reject) => {
      const payload = opts.rawBody ?? (opts.body === undefined ? undefined : JSON.stringify(opts.body));
      const cookie = opts.noCookies ? "" : [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
      const req = http.request(
        {
          host: "127.0.0.1",
          port: this.port,
          method,
          path,
          headers: {
            host: `${opts.tenant ?? this.tenant}.test.local`,
            ...(cookie ? { cookie } : {}),
            ...(payload ? { "content-type": "application/json", "content-length": Buffer.byteLength(payload) } : {}),
            ...opts.headers,
          },
        },
        (res) => {
          let data = "";
          res.on("data", (c) => (data += c));
          res.on("end", () => {
            const setCookie = (res.headers["set-cookie"] ?? []) as string[];
            for (const line of setCookie) {
              const [pair, ...attrs] = line.split(";").map((p) => p.trim());
              const eq = pair.indexOf("=");
              const name = pair.slice(0, eq);
              const value = pair.slice(eq + 1);
              const expired = attrs.some((a) => /^max-age=0$/i.test(a)) || attrs.some((a) => /^expires=/i.test(a) && new Date(a.slice(8)).getTime() < Date.now());
              if (expired || value === "") this.cookies.delete(name);
              else this.cookies.set(name, value);
            }
            let json: any = null;
            try { json = JSON.parse(data); } catch { /* respuesta no JSON */ }
            resolve({ status: res.statusCode ?? 0, json, setCookie, headers: res.headers });
          });
        }
      );
      req.on("error", reject);
      if (payload) req.write(payload);
      req.end();
    });
  }

  get = (path: string, o = {}) => this.request("GET", path, o);
  post = (path: string, body?: unknown, o = {}) => this.request("POST", path, { body, ...o });
  patch = (path: string, body?: unknown, o = {}) => this.request("PATCH", path, { body, ...o });

  register(email: string, first = "Ana", password = "secreto1") {
    return this.post("/api/auth/register", { firstName: first, lastName: "Prueba", email, password, confirmPassword: password });
  }

  login(email: string, password = "secreto1") {
    return this.post("/api/auth/login", { email, password });
  }
}
