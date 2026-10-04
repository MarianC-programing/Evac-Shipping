# 📦 EvacShipping - Sistema de Logística y Casilleros

EvacShipping es una plataforma **Full Stack** diseñada para la gestión de envíos desde USA a Panamá. Permite a los usuarios registrarse, rastrear sus paquetes y a los administradores gestionar la base de datos de clientes y mensajes de soporte.

## Vista Previa del Proyecto

### Panel de Administración
Gestiona contactos y paquetes con filtros avanzados y actualizaciones de estado en tiempo real.
![Admin Dashboard](https://github.com/MarianC-programing/Evac-Shipping/blob/719370229e96b6fd5bd263c2334afa3e1e295654/attached_assets/admin%20dashboard.png)

### Panel de Usuario (Dashboard)
Interfaz intuitiva para que el cliente final visualice el progreso de sus envíos.
![User Dashboard](https://github.com/MarianC-programing/Evac-Shipping/blob/719370229e96b6fd5bd263c2334afa3e1e295654/attached_assets/usuario%20dashboard.png)



## Funcionalidades Principales
* **Panel de Usuario**: Visualización de paquetes asignados, detalles de peso y estados de envío.
* **Panel de Administración**: Gestión centralizada de mensajes de contacto con capacidad de marcar resoluciones.
* **Seguridad Robustecida**: Autenticación con encriptación de contraseñas mediante **bcrypt** y protección de rutas administrativas.
* **Gestión de Paquetes (CRUD)**: Capacidad para que el administrador cree, edite y actualice información de envíos.

## Tecnologías Usadas
* **Frontend**: React, Tailwind CSS, Shadcn UI, Lucide React.
* **Backend**: Node.js, Express.
* **Base de Datos**: PostgreSQL (**Neon** en producción, **PGlite** local en desarrollo) con **Drizzle ORM**. Modelo **multi-tenant**: cada empresa (casillero/courier) es un `tenant` y todos sus datos van aislados por `tenant_id`.
* **Validación**: Esquemas de **Zod** para asegurar la integridad de los datos de entrada.

## Seguridad

* **Sesiones**: cookie `evac.sid` (`HttpOnly`, `SameSite=Lax`, `Secure` en producción, 7 días). El id se regenera al iniciar sesión (anti *session fixation*) y los datos de sesión viven en PostgreSQL (tabla `sessions`), por lo que cerrar sesión la invalida también en el servidor.
* **Autorización**: `requireAuth` / `requireAdmin` leen al usuario de la base de datos en cada petición (un cambio de rol es inmediato). Un usuario solo puede consultar sus propios paquetes (`GET /api/packages/mine`); no existe ninguna ruta que acepte el id de otro usuario.
* **Aislamiento entre empresas**: la sesión queda ligada al *tenant* donde se creó y es inválida en cualquier otro.
* **Contraseñas**: bcrypt; nunca se devuelven en la API. El login tarda lo mismo si el correo existe o no.
* **Defensas**: cabeceras de `helmet` con CSP estricta (solo compilado), verificación de `Origin` en escrituras (anti-CSRF), límites de intentos de login (por IP y por cuenta), de registro y de contacto, validación **Zod** en todos los endpoints con límites de longitud, y logs sin cuerpos de respuesta.
* **Rastreo público** (`/api/packages/track/:id`): solo estado y fechas, nunca datos del cliente.
* El sistema anterior de `x-admin-token` fue **eliminado**: ya no hay secretos compartidos que rotar.

## Experiencias Ganadas y Aprendizajes Técnicos

Durante el desarrollo de este proyecto, fortalecí mis habilidades enfrentando retos reales de ingeniería de software:

* **Gestión de Bases de Datos Relacionales**: Diseñé esquemas para Usuarios, Paquetes y Contactos, manejando relaciones y persistencia de datos con Drizzle.
* **Seguridad y Autenticación**: Implementé flujos seguros de inicio de sesión y middlewares de protección de rutas para prevenir accesos no autorizados.
* **Arquitectura de API REST**: Construí una API escalable con endpoints para operaciones de lectura y escritura, manejando códigos de estado HTTP apropiados.
* **Interfaz de Usuario Dinámica (UX/UI)**: Creé dashboards reactivos que proporcionan feedback inmediato al usuario mediante estados de carga y notificaciones.
* **Resolución de Problemas (Debugging)**: Identifiqué y corregí errores críticos en el manejo de variables de entorno y en el parsing de fechas para asegurar la estabilidad del sistema.

---

## Desarrollo local

Requisitos: Node 20+ y [pnpm](https://pnpm.io).

```bash
pnpm install
cp .env.example .env      # define SESSION_SECRET (openssl rand -hex 32)
pnpm demo:local           # (una vez) llena la BD LOCAL con un admin, un cliente, paquetes y mensajes de ejemplo
pnpm dev:local            # http://localhost:5000 usando SIEMPRE la BD local (PGlite en ./data/pglite)
# pnpm dev                # igual, pero si .env tiene DATABASE_URL se conecta a Neon (datos reales)
pnpm test                 # pruebas de integracion, incluido el aislamiento entre empresas
```

Usuarios de demostración: `admin@demo.com` / `Admin1234`, `cliente@demo.com` / `Cliente1234` (plan Básico) y `premium@demo.com` / `Premium1234` (plan Premium). La demo incluye 9 usuarios, 29 pedidos en los 5 estados y 8 mensajes de contacto. Existen en la BD local (`pnpm demo:local`) y en la empresa **`demo`** de Neon (`pnpm demo:remote`); nunca en una empresa real.

Comandos de base de datos:

| Comando | Qué hace |
|---|---|
| `pnpm db:generate` | Genera una migración SQL en `./drizzle` tras cambiar `shared/schema.ts` |
| `pnpm db:migrate` | Aplica las migraciones (Neon si hay `DATABASE_URL`, si no PGlite) |
| `pnpm db:seed -- slug "Nombre" PREFIJO` | Crea una empresa (tenant) |
| `pnpm create-admin correo@x.com "Nombre Apellido" [slug]` | Crea el administrador de una empresa con contraseña aleatoria (se imprime una sola vez). Idempotente |
| `pnpm demo:remote` | Crea la empresa **`demo`** en Neon con datos ficticios (admin, cliente, pedidos, mensajes). Solo permite el tenant `demo` |
| `pnpm demo:reset` | Borra y recrea los datos de `demo` (úsalo antes de cada reunión de ventas) |
| `pnpm tenant:locker <slug> <archivo.json>` | Configura la dirección de la bodega en EE.UU. y el punto de retiro en Panamá de una empresa (ver `scripts/locker.example.json`) |
| `pnpm make-admin correo@x.com [slug]` | Convierte a un usuario ya registrado en administrador |

### Producción (Neon)

1. Crea un proyecto en [Neon](https://console.neon.tech) y define `DATABASE_URL` y `SESSION_SECRET` (ambas obligatorias en producción).
2. `pnpm db:migrate && pnpm db:seed && pnpm create-admin correo@x.com "Nombre Apellido"`
3. Con `TENANT_BASE_DOMAIN=tudominio.com`, la empresa se elige por subdominio (`acme.tudominio.com`).

## Despliegue en Vercel

La app se despliega como **frontend estático + una función serverless** (`/api/*`) que empaqueta todo el Express en un solo archivo. `pnpm build:vercel` genera `.vercel/output` (Build Output API v3) y `vercel.json` ya define los comandos de instalación y build.

**Variables de entorno** (Vercel → Project → Settings → Environment Variables, al menos en *Production*):

| Variable | Valor |
|---|---|
| `DATABASE_URL` | Connection string de Neon (la del pooler) |
| `SESSION_SECRET` | Un secreto **nuevo** para producción: `openssl rand -hex 32` |
| `DEFAULT_TENANT_SLUG` | Empresa que se muestra en el dominio principal. `demo` para el sitio de demostración de ventas (muestra botones de acceso directo en el login) |
| `DEFAULT_TENANT_NAME` | `Evac Shipping` |
| `TENANT_BASE_DOMAIN` | *(opcional)* tu dominio, para elegir empresa por subdominio (`pps.tudominio.com`) |

**Pasos:** importar el repositorio en Vercel (framework *Other*; el resto lo toma de `vercel.json`) → pegar las variables → *Deploy*.
Las migraciones **no** se ejecutan en cada despliegue: aplícalas tú antes con `pnpm db:migrate` (con `DATABASE_URL` apuntando a Neon).

**Probar el paquete antes de subirlo:** `pnpm build:vercel && NODE_ENV=production pnpm preview:vercel` (http://localhost:3000) emula el enrutamiento de Vercel con el mismo `config.json`.

> Los *Preview Deployments* de otras ramas usarían la misma base de datos si les das las mismas variables. Limita `DATABASE_URL` a *Production* o crea una rama de Neon para previews.

## Calidad y seguridad

- **CI** (`.github/workflows/ci.yml`): en cada Pull Request corre tipos, las pruebas, el build de Vercel y la auditoría de dependencias de producción (bloquea las críticas).
- **Pruebas** (`pnpm test`): API, seguridad, aislamiento entre empresas, datos de demo y comportamiento de la interfaz (scroll, sesión expirada, errores, 404). No necesitan base de datos externa.
- **Vulnerabilidades conocidas y aceptadas** (`pnpm audit`): `braces` (vía tailwind, solo se ejecuta al compilar y aún no existe versión corregida en npm) y vite/vitest/esbuild del ejecutor de pruebas (solo desarrollo; corregirlas exige subir a Vite 6 y Vitest 4). Ninguna forma parte del código que corre en Vercel. Los `overrides` de `pnpm-workspace.yaml` fuerzan versiones corregidas de las dependencias transitivas dentro de su misma versión mayor.
