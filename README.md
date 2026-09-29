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
* **Base de Datos**: SQLite con **Drizzle ORM** para una gestión de datos relacional eficiente.
* **Validación**: Esquemas de **Zod** para asegurar la integridad de los datos de entrada.

## Configuración de Seguridad
Para proteger el acceso administrativo, el sistema implementa una verificación doble:
1.  **Token de Acceso**: Se requiere un `x-admin-token` que debe coincidir con la variable de entorno `ADMIN_TOKEN` del servidor (ver `.env.example`; nunca se versiona el valor real).
2.  **Rol de Usuario**: El usuario debe existir en la base de datos y tener el campo `isAdmin` habilitado.

## Experiencias Ganadas y Aprendizajes Técnicos

Durante el desarrollo de este proyecto, fortalecí mis habilidades enfrentando retos reales de ingeniería de software:

* **Gestión de Bases de Datos Relacionales**: Diseñé esquemas para Usuarios, Paquetes y Contactos, manejando relaciones y persistencia de datos con Drizzle.
* **Seguridad y Autenticación**: Implementé flujos seguros de inicio de sesión y middlewares de protección de rutas para prevenir accesos no autorizados.
* **Arquitectura de API REST**: Construí una API escalable con endpoints para operaciones de lectura y escritura, manejando códigos de estado HTTP apropiados.
* **Interfaz de Usuario Dinámica (UX/UI)**: Creé dashboards reactivos que proporcionan feedback inmediato al usuario mediante estados de carga y notificaciones.
* **Resolución de Problemas (Debugging)**: Identifiqué y corregí errores críticos en el manejo de variables de entorno y en el parsing de fechas para asegurar la estabilidad del sistema.

---
