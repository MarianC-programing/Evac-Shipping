import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import bcrypt from "bcryptjs";
import { z, ZodError } from "zod";
import * as storage from "./storage";
import { resolveTenant } from "./tenant";
import { insertUserSchema, loginSchema, insertContactSchema, packageStatusSchema, type LoginData } from "@shared/validation";

/** Tenant de la peticion (lo garantiza el middleware resolveTenant en todo /api). */
const tenantIdOf = (req: Request): number => req.tenant!.id;

const updateStatusSchema = z.object({
  status: packageStatusSchema,
  date: z.string().datetime({ offset: true }).optional(),
});

// Middleware para verificar acceso de admin (se reemplaza por sesiones en el Sprint 2)
async function verifyAdminAccess(req: Request, res: Response, next: NextFunction) {
  try {
    const adminToken = req.headers["x-admin-token"];
    const userId = req.headers["x-user-id"];

    if (!adminToken || !userId) {
      return res.status(401).json({ message: "Token o ID de usuario faltante" });
    }

    if (adminToken !== process.env.ADMIN_TOKEN) {
      return res.status(403).json({ message: "Token de admin inválido" });
    }

    const id = Number(userId);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(401).json({ message: "ID de usuario inválido" });
    }

    // El usuario debe existir EN ESTE tenant y ser admin
    const user = await storage.getUser(tenantIdOf(req), id);
    if (!user) {
      return res.status(404).json({ message: "Usuario no encontrado" });
    }

    if (!user.isAdmin) {
      return res.status(403).json({ message: "Acceso denegado: no tiene permisos de administrador" });
    }

    (req as any).user = user;
    next();
  } catch (error) {
    console.error("[admin] error verificando permisos:", error);
    res.status(500).json({ message: "Error al verificar permisos de admin" });
  }
}

const parseId = (value: string): number | null => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
};

export async function registerRoutes(app: Express): Promise<Server> {
  // Toda la API opera dentro de un tenant
  app.use("/api", resolveTenant);

  // ------------------------------- Auth -------------------------------
  app.post("/api/auth/register", async (req, res) => {
    try {
      const userData = insertUserSchema.parse(req.body);
      const tenantId = tenantIdOf(req);

      const existingUser = await storage.getUserByEmail(tenantId, userData.email);
      if (existingUser) {
        return res.status(400).json({ message: "El usuario ya existe con este email" });
      }

      const { confirmPassword, ...userDataWithoutConfirm } = userData;
      const newUser = await storage.createUser(tenantId, userDataWithoutConfirm);

      const { password, ...userResponse } = newUser;
      res.status(201).json({ message: "Usuario creado exitosamente.", user: userResponse });
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ message: "Datos inválidos", errors: error.errors });
      }
      if (error instanceof storage.DuplicateEmailError) {
        return res.status(400).json({ message: "El usuario ya existe con este email" });
      }
      console.error("[register] error:", error);
      res.status(500).json({ message: "Error interno del servidor" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const loginData: LoginData = loginSchema.parse(req.body);

      const user = await storage.getUserByEmail(tenantIdOf(req), loginData.email);
      const isPasswordValid = user && (await bcrypt.compare(loginData.password, user.password));
      if (!user || !isPasswordValid) {
        return res.status(401).json({ message: "Credenciales inválidas" });
      }

      const { password, ...userResponse } = user;
      res.json({ message: "Sesión iniciada exitosamente.", user: userResponse });
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ message: "Datos inválidos", errors: error.errors });
      }
      console.error("[login] error:", error);
      res.status(500).json({ message: "Error interno del servidor" });
    }
  });

  // ------------------------------ Packages ----------------------------
  // TODO Sprint 2: estas rutas deben exigir sesion y devolver solo los paquetes del usuario autenticado.
  app.get("/api/packages/user/:userId", async (req, res) => {
    try {
      const userId = parseId(req.params.userId);
      if (userId === null) {
        return res.status(400).json({ message: "ID de usuario inválido" });
      }
      res.json(await storage.getPackagesByUserId(tenantIdOf(req), userId));
    } catch (error) {
      console.error("[packages] error:", error);
      res.status(500).json({ message: "Error al obtener paquetes" });
    }
  });

  app.get("/api/packages/track/:trackingId", async (req, res) => {
    try {
      const packageInfo = await storage.getPackageByTrackingId(tenantIdOf(req), req.params.trackingId);
      if (!packageInfo) {
        return res.status(404).json({ message: "Paquete no encontrado" });
      }
      res.json(packageInfo);
    } catch (error) {
      console.error("[track] error:", error);
      res.status(500).json({ message: "Error al rastrear paquete" });
    }
  });

  // Solo administradores pueden cambiar el estado de un paquete.
  app.patch("/api/packages/:trackingId/status", verifyAdminAccess, async (req, res) => {
    try {
      const { status, date } = updateStatusSchema.parse(req.body);
      const updatedPackage = await storage.updatePackageStatus(
        tenantIdOf(req),
        req.params.trackingId,
        status,
        date ? new Date(date) : undefined
      );
      if (!updatedPackage) {
        return res.status(404).json({ message: "Paquete no encontrado" });
      }
      res.json(updatedPackage);
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ message: "Datos inválidos", errors: error.errors });
      }
      console.error("[status] error:", error);
      res.status(500).json({ message: "Error al actualizar estado del paquete" });
    }
  });

  // TODO Sprint 2: duplicada de /api/packages/user/:userId (ambas las usa el frontend hoy).
  app.get("/api/packages/:userId", async (req, res) => {
    try {
      const userId = parseId(req.params.userId);
      if (userId === null) {
        return res.status(400).json({ message: "ID de usuario inválido" });
      }
      const tenantId = tenantIdOf(req);
      const user = await storage.getUser(tenantId, userId);
      if (!user) {
        return res.status(404).json({ message: "Usuario no encontrado" });
      }
      res.json(await storage.getPackagesByUserId(tenantId, userId));
    } catch (error) {
      console.error("[packages] error:", error);
      res.status(500).json({ message: "Error al obtener paquetes" });
    }
  });

  // ------------------------------ Contacts ----------------------------
  app.post("/api/contact", async (req, res) => {
    try {
      const contactData = insertContactSchema.parse(req.body);
      const newContact = await storage.createContact(tenantIdOf(req), contactData);
      res.status(201).json({
        message: "Mensaje enviado exitosamente. Te contactaremos dentro de 24 horas.",
        contact: newContact,
      });
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ message: "Datos inválidos", errors: error.errors });
      }
      console.error("[contact] error:", error);
      res.status(500).json({ message: "Error al enviar mensaje" });
    }
  });

  // ------------------------------- Admin ------------------------------
  app.post("/api/admin/packages", verifyAdminAccess, async (req, res) => {
    try {
      // trackingId del cliente se ignora: lo genera el servidor
      const { userId, description, weight, status } = req.body;

      if (!userId || !description || !weight) {
        return res.status(400).json({ message: "Campos requeridos: userId, description, weight" });
      }
      const parsedStatus = packageStatusSchema.default("received_us").safeParse(status || undefined);
      if (!parsedStatus.success) {
        return res.status(400).json({ message: "Estado inválido" });
      }
      const uid = parseId(String(userId));
      if (uid === null) {
        return res.status(400).json({ message: "userId inválido" });
      }

      const tenantId = tenantIdOf(req);
      const user = await storage.getUser(tenantId, uid);
      if (!user) {
        return res.status(404).json({ message: "Usuario no encontrado" });
      }

      const newPackage = await storage.createPackage(tenantId, {
        userId: uid,
        description: String(description),
        weight: String(weight),
        status: parsedStatus.data,
      });

      res.status(201).json({
        message: `Paquete ${newPackage.trackingId} creado exitosamente`,
        package: newPackage,
      });
    } catch (error) {
      console.error("[admin] error creando paquete:", error);
      res.status(500).json({ message: "Error al crear paquete" });
    }
  });

  app.get("/api/admin/packages", verifyAdminAccess, async (req, res) => {
    try {
      res.json(await storage.getAllPackages(tenantIdOf(req)));
    } catch (error) {
      console.error("[admin] error listando paquetes:", error);
      res.status(500).json({ message: "Error al obtener paquetes" });
    }
  });

  app.patch("/api/admin/packages/:packageId", verifyAdminAccess, async (req, res) => {
    try {
      const { description, weight, status } = req.body;

      if (!description || !weight || !status) {
        return res.status(400).json({ message: "Campos requeridos: description, weight, status" });
      }
      const parsedStatus = packageStatusSchema.safeParse(status);
      if (!parsedStatus.success) {
        return res.status(400).json({ message: "Estado inválido" });
      }
      const packageId = parseId(req.params.packageId);
      if (packageId === null) {
        return res.status(400).json({ message: "ID de paquete inválido" });
      }

      const updatedPackage = await storage.updatePackage(tenantIdOf(req), packageId, {
        description: String(description),
        weight: String(weight),
        status: parsedStatus.data,
      });
      if (!updatedPackage) {
        return res.status(404).json({ message: "Paquete no encontrado" });
      }

      res.json({ message: "Paquete actualizado exitosamente", package: updatedPackage });
    } catch (error) {
      console.error("[admin] error actualizando paquete:", error);
      res.status(500).json({ message: "Error al actualizar paquete" });
    }
  });

  app.get("/api/admin/users", verifyAdminAccess, async (req, res) => {
    try {
      const allUsers = await storage.getAllUsers(tenantIdOf(req));
      res.json(allUsers.map(({ password, ...user }) => user));
    } catch (error) {
      console.error("[admin] error listando usuarios:", error);
      res.status(500).json({ message: "Error al obtener usuarios" });
    }
  });

  app.get("/api/admin/contacts", verifyAdminAccess, async (req, res) => {
    try {
      res.json(await storage.getContacts(tenantIdOf(req)));
    } catch (error) {
      console.error("[admin] error listando contactos:", error);
      res.status(500).json({ message: "Error al obtener contactos" });
    }
  });

  app.patch("/api/admin/contacts/:contactId/resolved", verifyAdminAccess, async (req, res) => {
    try {
      const { resolved } = req.body;
      if (typeof resolved !== "boolean") {
        return res.status(400).json({ message: "Campo 'resolved' debe ser boolean" });
      }
      const contactId = parseId(req.params.contactId);
      if (contactId === null) {
        return res.status(400).json({ message: "ID de contacto inválido" });
      }

      const updatedContact = await storage.updateContactResolved(tenantIdOf(req), contactId, resolved);
      if (!updatedContact) {
        return res.status(404).json({ message: "Contacto no encontrado" });
      }

      res.json({
        message: `Contacto marcado como ${resolved ? "resuelto" : "pendiente"}`,
        contact: updatedContact,
      });
    } catch (error) {
      console.error("[admin] error actualizando contacto:", error);
      res.status(500).json({ message: "Error al actualizar estado del contacto" });
    }
  });

  // Cualquier /api no definido responde 404 JSON (evita que caiga al fallback HTML de la SPA).
  app.use("/api", (_req, res) => {
    res.status(404).json({ message: "Ruta no encontrada" });
  });

  const httpServer = createServer(app);
  return httpServer;
}
