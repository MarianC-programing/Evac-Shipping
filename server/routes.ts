import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { ZodError } from "zod";
import * as storage from "./storage";
import { resolveTenant } from "./tenant";
import { buildLocker } from "./locker";
import { applySecurity, createLimiters, sameOriginGuard } from "./security";
import {
  sessionMiddleware,
  loadUser,
  requireAuth,
  requireAdmin,
  startSession,
  endSession,
  verifyCredentials,
  publicUser,
} from "./auth";
import {
  insertUserSchema,
  loginSchema,
  insertContactSchema,
  adminCreatePackageSchema,
  adminUpdatePackageSchema,
  updatePackageStatusSchema,
  setContactResolvedSchema,
  idParamSchema,
  trackingIdParamSchema,
} from "@shared/validation";

/** Tenant de la peticion (lo garantiza el middleware resolveTenant en todo /api). */
const tenantIdOf = (req: Request): number => req.tenant!.id;

/** Zod -> 400 con detalle; cualquier otro error -> 500 generico (el detalle solo va al log). */
function fail(res: Response, error: unknown, context: string, message: string) {
  if (error instanceof ZodError) {
    return res.status(400).json({ message: "Datos inválidos", errors: error.errors });
  }
  console.error(`[${context}]`, error);
  return res.status(500).json({ message });
}

export async function registerRoutes(app: Express): Promise<Server> {
  applySecurity(app);
  const limits = createLimiters();

  // Respuestas de la API: nunca cacheables (datos privados del usuario).
  app.use("/api", (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });

  // Toda la API: origen, sesion, empresa (tenant) y usuario autenticado, en ese orden.
  app.use("/api", sameOriginGuard, sessionMiddleware(), resolveTenant, loadUser);

  // ----------------------------- Empresa ------------------------------
  /** Datos publicos de la empresa (marca) para el encabezado del sitio. */
  app.get("/api/tenant", (req, res) => {
    const { slug, name, logoUrl, primaryColor } = req.tenant!;
    res.json({ slug, name, logoUrl, primaryColor });
  });

  // ------------------------------- Auth -------------------------------
  app.post("/api/auth/register", limits.register, async (req, res) => {
    try {
      const { confirmPassword, ...userData } = insertUserSchema.parse(req.body);
      const tenantId = tenantIdOf(req);

      if (await storage.getUserByEmail(tenantId, userData.email)) {
        return res.status(400).json({ message: "El usuario ya existe con este email" });
      }

      const newUser = await storage.createUser(tenantId, userData);
      res.status(201).json({ message: "Usuario creado exitosamente.", user: publicUser(newUser) });
    } catch (error) {
      if (error instanceof storage.DuplicateEmailError) {
        return res.status(400).json({ message: "El usuario ya existe con este email" });
      }
      fail(res, error, "register", "Error interno del servidor");
    }
  });

  app.post("/api/auth/login", limits.loginByIp, limits.loginByAccount, async (req, res) => {
    try {
      const { email, password } = loginSchema.parse(req.body);
      const user = await verifyCredentials(tenantIdOf(req), email, password);
      if (!user) {
        return res.status(401).json({ message: "Credenciales inválidas" });
      }
      await startSession(req, user);
      res.json({ message: "Sesión iniciada exitosamente.", user: publicUser(user) });
    } catch (error) {
      fail(res, error, "login", "Error interno del servidor");
    }
  });

  app.post("/api/auth/logout", async (req, res) => {
    try {
      await endSession(req, res);
      res.json({ message: "Sesión cerrada" });
    } catch (error) {
      fail(res, error, "logout", "Error al cerrar sesión");
    }
  });

  /** El frontend pregunta aqui quien es el usuario: la cookie es la unica fuente de verdad. */
  app.get("/api/auth/me", requireAuth, (req, res) => {
    res.json({ user: publicUser(req.authUser!) });
  });

  // ------------------------------ Packages ----------------------------
  /** Direccion personalizada del casillero del usuario (EE.UU.) y punto de retiro en Panama. */
  app.get("/api/locker", requireAuth, (req, res) => {
    res.json(buildLocker(req.tenant!, req.authUser!));
  });

  /** Paquetes del usuario autenticado. No acepta ids: no hay forma de pedir los de otro usuario. */
  app.get("/api/packages/mine", requireAuth, async (req, res) => {
    try {
      res.json(await storage.getPackagesByUserId(tenantIdOf(req), req.authUser!.id));
    } catch (error) {
      fail(res, error, "packages", "Error al obtener paquetes");
    }
  });

  /** Rastreo publico por codigo: solo estado y fechas, nunca datos del cliente ni costos. */
  app.get("/api/packages/track/:trackingId", limits.track, async (req, res) => {
    try {
      const trackingId = trackingIdParamSchema.parse(req.params.trackingId);
      const pkg = await storage.getPackageByTrackingId(tenantIdOf(req), trackingId);
      if (!pkg) {
        return res.status(404).json({ message: "Paquete no encontrado" });
      }
      res.json({
        trackingId: pkg.trackingId,
        status: pkg.status,
        estimatedDate: pkg.estimatedDate,
        receivedDate: pkg.receivedDate,
        transitDate: pkg.transitDate,
        arrivedDate: pkg.arrivedDate,
        readyDate: pkg.readyDate,
        deliveredDate: pkg.deliveredDate,
      });
    } catch (error) {
      fail(res, error, "track", "Error al rastrear paquete");
    }
  });

  app.patch("/api/packages/:trackingId/status", requireAdmin, async (req, res) => {
    try {
      const trackingId = trackingIdParamSchema.parse(req.params.trackingId);
      const { status, date } = updatePackageStatusSchema.parse(req.body);
      const updated = await storage.updatePackageStatus(tenantIdOf(req), trackingId, status, date ? new Date(date) : undefined);
      if (!updated) {
        return res.status(404).json({ message: "Paquete no encontrado" });
      }
      res.json(updated);
    } catch (error) {
      fail(res, error, "status", "Error al actualizar estado del paquete");
    }
  });

  // ------------------------------ Contacts ----------------------------
  app.post("/api/contact", limits.contact, async (req, res) => {
    try {
      const contactData = insertContactSchema.parse(req.body);
      const contact = await storage.createContact(tenantIdOf(req), contactData);
      res.status(201).json({
        message: "Mensaje enviado exitosamente. Te contactaremos dentro de 24 horas.",
        contact,
      });
    } catch (error) {
      fail(res, error, "contact", "Error al enviar mensaje");
    }
  });

  // ------------------------------- Admin ------------------------------
  app.post("/api/admin/packages", requireAdmin, async (req, res) => {
    try {
      const { userId, description, weight, status } = adminCreatePackageSchema.parse(req.body);
      const tenantId = tenantIdOf(req);

      if (!(await storage.getUser(tenantId, userId))) {
        return res.status(404).json({ message: "Usuario no encontrado" });
      }

      const newPackage = await storage.createPackage(tenantId, { userId, description, weight, status });
      res.status(201).json({ message: `Paquete ${newPackage.trackingId} creado exitosamente`, package: newPackage });
    } catch (error) {
      fail(res, error, "admin:create-package", "Error al crear paquete");
    }
  });

  app.get("/api/admin/packages", requireAdmin, async (req, res) => {
    try {
      res.json(await storage.getAllPackages(tenantIdOf(req)));
    } catch (error) {
      fail(res, error, "admin:packages", "Error al obtener paquetes");
    }
  });

  app.patch("/api/admin/packages/:packageId", requireAdmin, async (req, res) => {
    try {
      const packageId = idParamSchema.parse(req.params.packageId);
      const data = adminUpdatePackageSchema.parse(req.body);
      const updated = await storage.updatePackage(tenantIdOf(req), packageId, data);
      if (!updated) {
        return res.status(404).json({ message: "Paquete no encontrado" });
      }
      res.json({ message: "Paquete actualizado exitosamente", package: updated });
    } catch (error) {
      fail(res, error, "admin:update-package", "Error al actualizar paquete");
    }
  });

  app.get("/api/admin/users", requireAdmin, async (req, res) => {
    try {
      const all = await storage.getAllUsers(tenantIdOf(req));
      res.json(all.map(publicUser));
    } catch (error) {
      fail(res, error, "admin:users", "Error al obtener usuarios");
    }
  });

  app.get("/api/admin/contacts", requireAdmin, async (req, res) => {
    try {
      res.json(await storage.getContacts(tenantIdOf(req)));
    } catch (error) {
      fail(res, error, "admin:contacts", "Error al obtener contactos");
    }
  });

  app.patch("/api/admin/contacts/:contactId/resolved", requireAdmin, async (req, res) => {
    try {
      const contactId = idParamSchema.parse(req.params.contactId);
      const { resolved } = setContactResolvedSchema.parse(req.body);
      const updated = await storage.updateContactResolved(tenantIdOf(req), contactId, resolved);
      if (!updated) {
        return res.status(404).json({ message: "Contacto no encontrado" });
      }
      res.json({ message: `Contacto marcado como ${resolved ? "resuelto" : "pendiente"}`, contact: updated });
    } catch (error) {
      fail(res, error, "admin:contact-resolved", "Error al actualizar estado del contacto");
    }
  });

  // Cualquier /api no definido responde 404 JSON (evita que caiga al fallback HTML de la SPA).
  app.use("/api", (_req, res) => {
    res.status(404).json({ message: "Ruta no encontrada" });
  });

  // Errores no capturados (p. ej. JSON mal formado -> 400, fallo de BD -> 500): respuesta generica, detalle solo en log.
  app.use("/api", (err: any, _req: Request, res: Response, _next: unknown) => {
    const status = err?.status ?? err?.statusCode ?? 500;
    if (status >= 500) console.error("[api] error no controlado:", err);
    res.status(status).json({ message: status < 500 ? "Solicitud inválida" : "Error interno del servidor" });
  });

  return createServer(app);
}
