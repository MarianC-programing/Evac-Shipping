import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import bcrypt from "bcryptjs";
import * as storage from "./storage";
import { insertUserSchema, loginSchema, insertContactSchema, type LoginData } from "@shared/schema";
import { z, ZodError } from "zod";

// Estados aceptados por el endpoint de cambio de estado.
// TODO Sprint 1: mover a una constante unica en shared/ y reutilizar en schema, storage y frontend.
const updateStatusSchema = z.object({
  status: z.enum(["received_us", "pending", "transit", "arrived", "ready", "delivered"]),
  date: z.string().datetime({ offset: true }).optional(),
});

// Middleware para verificar acceso de admin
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

    // Verificar que el usuario existe y es admin
    const user = await storage.getUser(parseInt(userId as string));
    if (!user) {
      return res.status(404).json({ message: "Usuario no encontrado" });
    }

    if (!user.isAdmin) {
      return res.status(403).json({ message: "Acceso denegado: no tiene permisos de administrador" });
    }

    // Pasar el usuario al siguiente middleware
    (req as any).user = user;
    next();
  } catch (error) {
    res.status(500).json({ message: "Error al verificar permisos de admin" });
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth routes
  app.post("/api/auth/register", async (req, res) => {
    try {
      const userData = insertUserSchema.parse(req.body);
      
      // Check if user already exists
      const existingUser = await storage.getUserByEmail(userData.email);
      if (existingUser) {
        return res.status(400).json({ message: "El usuario ya existe con este email" });
      }

      // Remove confirmPassword before creating user
      const { confirmPassword, ...userDataWithoutConfirm } = userData;
      const newUser = await storage.createUser(userDataWithoutConfirm);
      
      // Don't return password in response
      const { password, ...userResponse } = newUser;
      
      res.status(201).json({ 
        message: "Usuario creado exitosamente. Se ha enviado un email de confirmación.",
        user: userResponse 
      });
    } catch (error) {
      // El detalle real se registra solo en el servidor; nunca se devuelve al cliente.
      console.error("[register] error:", error);
      if (error instanceof ZodError) {
        return res.status(400).json({ message: "Datos inválidos", errors: error.errors });
      }
      res.status(500).json({ message: "Error interno del servidor" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const loginData: LoginData = loginSchema.parse(req.body);
      
      const user = await storage.getUserByEmail(loginData.email);
      
      // Validar contraseña con bcrypt
      const isPasswordValid = user && await bcrypt.compare(loginData.password, user.password);
      if (!user || !isPasswordValid) {
        return res.status(401).json({ message: "Credenciales inválidas" });
      }

      // Don't return password in response
      const { password, ...userResponse } = user;
      
      res.json({ 
        message: "Sesión iniciada exitosamente. Se ha enviado una confirmación a tu correo.",
        user: userResponse 
      });
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ 
          message: "Datos inválidos", 
          errors: error.errors 
        });
      }
      res.status(500).json({ message: "Error interno del servidor" });
    }
  });

  // Package routes
  app.get("/api/packages/user/:userId", async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      if (isNaN(userId)) {
        return res.status(400).json({ message: "ID de usuario inválido" });
      }

      const packages = await storage.getPackagesByUserId(userId);
      res.json(packages);
    } catch (error) {
      res.status(500).json({ message: "Error al obtener paquetes" });
    }
  });

  app.get("/api/packages/track/:trackingId", async (req, res) => {
    try {
      const trackingId = req.params.trackingId;
      const packageInfo = await storage.getPackageByTrackingId(trackingId);
      
      if (!packageInfo) {
        return res.status(404).json({ message: "Paquete no encontrado" });
      }

      res.json(packageInfo);
    } catch (error) {
      res.status(500).json({ message: "Error al rastrear paquete" });
    }
  });

  // Solo administradores pueden cambiar el estado de un paquete.
  app.patch("/api/packages/:trackingId/status", verifyAdminAccess, async (req, res) => {
    try {
      const { trackingId } = req.params;
      const { status, date } = updateStatusSchema.parse(req.body);

      const updatedPackage = await storage.updatePackageStatus(
        trackingId,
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
      res.status(500).json({ message: "Error al actualizar estado del paquete" });
    }
  });

  // Contact routes
  app.post("/api/contact", async (req, res) => {
    try {
      const contactData = insertContactSchema.parse(req.body);
      const newContact = await storage.createContact(contactData);
      
      res.status(201).json({ 
        message: "Mensaje enviado exitosamente. Te contactaremos dentro de 24 horas.",
        contact: newContact 
      });
    } catch (error) {
      if (error instanceof ZodError) {
        return res.status(400).json({ 
          message: "Datos inválidos", 
          errors: error.errors 
        });
      }
      res.status(500).json({ message: "Error al enviar mensaje" });
    }
  });

  // GET /api/contacts (publico) eliminado: exponia datos personales de clientes.
  // El listado vive en GET /api/admin/contacts, protegido por verifyAdminAccess.

  // Packages routes
  app.get("/api/packages/:userId", async (req, res) => {
    try {
      const { userId } = req.params;
      const userIdNum = parseInt(userId);
      
      if (isNaN(userIdNum)) {
        return res.status(400).json({ message: "ID de usuario inválido" });
      }

      // Verificar que el usuario existe
      const user = await storage.getUser(userIdNum);
      if (!user) {
        return res.status(404).json({ message: "Usuario no encontrado" });
      }

      const packages = await storage.getPackagesByUserId(userIdNum);
      res.json(packages);
    } catch (error) {
      res.status(500).json({ message: "Error al obtener paquetes" });
    }
  });

  // Admin routes (protected with middleware)
  app.post("/api/admin/packages", verifyAdminAccess, async (req, res) => {
    try {
      const { trackingId, userId, description, weight, status } = req.body;

      // Validación de campos requeridos
      if (!trackingId || !userId || !description || !weight) {
        return res.status(400).json({ 
          message: "Campos requeridos: trackingId, userId, description, weight" 
        });
      }

      // Verificar que el usuario exista
      const user = await storage.getUser(parseInt(userId));
      if (!user) {
        return res.status(404).json({ message: "Usuario no encontrado" });
      }

      // Crear el paquete
      const newPackage = await storage.createPackage({
        userId: parseInt(userId),
        description,
        weight,
        status: status || 'pending',
      });

      res.status(201).json({
        message: `Paquete ${newPackage.trackingId} creado exitosamente`,
        package: newPackage,
      });
    } catch (error) {
      console.error("Error creando paquete:", error);
      if (error instanceof Error) {
        return res.status(400).json({ message: error.message });
      }
      res.status(500).json({ message: "Error al crear paquete" });
    }
  });

  app.get("/api/admin/packages", verifyAdminAccess, async (req, res) => {
    try {
      const allPackages = await storage.getAllPackages();
      res.json(allPackages);
    } catch (error) {
      res.status(500).json({ message: "Error al obtener paquetes" });
    }
  });

  app.patch("/api/admin/packages/:packageId", verifyAdminAccess, async (req, res) => {
    try {
      const { packageId } = req.params;
      const { description, weight, status } = req.body;

      if (!description || !weight || !status) {
        return res.status(400).json({
          message: "Campos requeridos: description, weight, status",
        });
      }

      const updatedPackage = await storage.updatePackage(
        parseInt(packageId),
        { description, weight, status }
      );

      if (!updatedPackage) {
        return res.status(404).json({ message: "Paquete no encontrado" });
      }

      res.json({
        message: `Paquete actualizado exitosamente`,
        package: updatedPackage,
      });
    } catch (error) {
      console.error("Error actualizando paquete:", error);
      if (error instanceof Error) {
        return res.status(400).json({ message: error.message });
      }
      res.status(500).json({ message: "Error al actualizar paquete" });
    }
  });
  app.get("/api/admin/users", verifyAdminAccess, async (req, res) => {
    try {
      const users = await storage.getAllUsers();
      // No retornar contraseñas en la respuesta
      const usersWithoutPasswords = users.map(({ password, ...user }) => user);
      res.json(usersWithoutPasswords);
    } catch (error) {
      res.status(500).json({ message: "Error al obtener usuarios" });
    }
  });

  app.get("/api/admin/contacts", verifyAdminAccess, async (req, res) => {
    try {
      const contacts = await storage.getContacts();
      res.json(contacts);
    } catch (error) {
      res.status(500).json({ message: "Error al obtener contactos" });
    }
  });

  app.patch("/api/admin/contacts/:contactId/resolved", verifyAdminAccess, async (req, res) => {
    try {
      const { contactId } = req.params;
      const { resolved } = req.body;

      if (typeof resolved !== "boolean") {
        return res.status(400).json({ message: "Campo 'resolved' debe ser boolean" });
      }

      const updatedContact = await storage.updateContactResolved(parseInt(contactId), resolved);

      if (!updatedContact) {
        return res.status(404).json({ message: "Contacto no encontrado" });
      }

      res.json({
        message: `Contacto marcado como ${resolved ? "resuelto" : "pendiente"}`,
        contact: updatedContact,
      });
    } catch (error) {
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
