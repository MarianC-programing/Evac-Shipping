# 📦 Evac-Shipping: Logistics Management System

**Evac-Shipping** es una solución web diseñada para optimizar el proceso de envíos y rastreo de mercancía. Este proyecto demuestra la integración de una interfaz dinámica con una arquitectura de datos escalable.

## 🚀 Características Principales
- **Dashboard de Control:** Visualización clara del estado de los envíos.
- **Gestión de Usuarios:** Registro y autenticación segura.
- **Rastreo en Tiempo Real:** (Si lo tienes o planeas ponerlo).
- **Enfoque en Seguridad:** Implementación de validaciones para prevenir fugas de información.

## 🛠️ Stack Tecnológico
- **Frontend:** React + Vite / Tailwind CSS / ShadcnUI
- **Backend:** Node.js & Express (Arquitectura REST)
- **Base de Datos:** SQLite + Drizzle ORM
- **Validación:** Zod (TypeScript-first schema validation)

## 🚀 Instalación Rápida

### Requisitos
- Node.js 18+ 
- npm o bun

### Pasos

1. **Instalar dependencias:**
   ```bash
   npm install
   ```

2. **Crear la base de datos SQLite (Drizzle):**
   ```bash
   npm run db:push
   ```

3. **Iniciar el servidor (Frontend + Backend):**
   ```bash
   npm run dev
   ```

   ✅ Backend estará en `http://localhost:5000`
   ✅ Frontend estará en `http://localhost:5000` (servido por Express)
   ✅ API en `http://localhost:5000/api/*`

### Estructura del Proyecto

```
EvacShipping/
├── /client              # React + Vite (Frontend)
│   ├── src/
│   │   ├── pages/       # Páginas (login, plans, contact, tracking)
│   │   ├── components/  # Componentes reutilizables
│   │   ├── hooks/       # Custom hooks (useAuth, useToast)
│   │   ├── lib/         # Utilidades (auth, queryClient)
│   │   └── main.tsx     # Entry point
│   └── index.html
├── /server              # Express + Node.js (Backend)
│   ├── index.ts         # Servidor principal
│   ├── routes.ts        # Endpoints API
│   ├── storage.ts       # Funciones de BD (Drizzle)
│   ├── db.ts            # Configuración de Drizzle
│   └── vite.ts          # Configuración de Vite en desarrollo
├── /shared              # Código compartido
│   ├── schema.ts        # Esquemas de Zod + Drizzle
│   └── types.ts         # Tipos TypeScript
├── /data                # Base de datos (ignorada en git)
│   └── evac-test.sqlite
├── /drizzle             # Migraciones de BD
├── package.json         # Dependencies raíz
├── vite.config.ts       # Configuración Vite
├── drizzle.config.ts    # Configuración Drizzle
└── tsconfig.json        # Configuración TypeScript
```

## 🛡️ Enfoque en Ciberseguridad
*Como estudiante interesada en ciberseguridad, he implementado en este proyecto:*
- ✅ **Hashing de Contraseñas:** Bcryptjs con salt de 10 rondas
- ✅ **Validación de Datos:** Zod para validar todas las entradas
- ✅ **Variables de Entorno:** Protección de credenciales sensibles en `.env`
- ✅ **Sanitización de BD:** `.gitignore` protege bases de datos locales con contraseñas reales
- ✅ **API Segura:** Endpoints validados con TypeScript
- ✅ **Proxy CORS:** Configurado en Vite para comunicación segura frontend-backend

## 📂 Estructura del repositorio

EvacShipping/
├── index.html
├── styles/
│ └── main.css
├── scripts/
│ └── app.js
└── README.md



© 2025 | EvacShipping – Todos los derechos reservados
