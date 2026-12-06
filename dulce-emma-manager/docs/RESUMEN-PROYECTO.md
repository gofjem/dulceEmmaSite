# Dulce Emma Manager — resumen del proyecto

**Actualizado:** 10 de noviembre de 2026  
**Carpeta del proyecto:** `C:\Users\Asus\Documents\Dulce-Emma\dulce-emma-manager`  
**Estado:** aplicación local iniciada y acceso con cuentas verificado por el usuario.

## Propósito

Dulce Emma Manager es un tablero privado y compartido para organizar manualmente las tareas del negocio entre dos personas. Cada persona inicia sesión con su propia cuenta; las tareas siguen siendo visibles para ambas.

## Arquitectura

- **Web:** React, Vite y TypeScript en `apps/web`.
- **API:** NestJS en `apps/api`.
- **Datos:** PostgreSQL con Docker Compose y Prisma.
- **Avisos:** programación en NestJS y Web Push mediante VAPID.
- **Instalación:** PWA con manifiesto y service worker, para escritorio y móviles compatibles.

## Funcionalidad implementada

### Tablero de tareas

- Captura manual de tarea, detalle, responsable, prioridad y fecha límite.
- Estados pendiente y completada; filtros y eliminación.
- Responsables existentes `YOU` y `WIFE`.
- El tablero es compartido por las dos cuentas.

### Cuentas y acceso privado

- Inicio y cierre de sesión; consulta de la sesión actual.
- Dos cuentas iniciales, asociadas respectivamente a `YOU` y `WIFE`.
- No hay registro público ni edición de usuarios por la web.
- Las contraseñas se guardan con hash scrypt.
- La sesión usa una cookie HttpOnly, SameSite=Lax, con duración de siete días; en producción se marca Secure.
- El comando `auth:setup` crea las cuentas iniciales y se niega a sobrescribir cuentas existentes.
- Los endpoints de tareas y las acciones privadas de recordatorios requieren sesión.

### Recordatorios

Los horarios usan `America/Santiago`:

- **08:00:** ambas cuentas reciben el resumen de todas las tareas pendientes, no solo las propias.
- **12:00 y 17:00:** recibe el aviso únicamente la persona asignada, si la tarea vence ese día y sigue pendiente.
- Las tareas vencidas permanecen en los resúmenes diarios, pero no generan avisos intradía repetidos.
- Tareas completadas y tareas sin fecha no generan avisos de vencimiento.
- La notificación muestra cantidad y vista previa; al abrirla lleva al tablero.
- Cada usuario puede activar avisos en sus dispositivos; puede desactivarlos y volver a activarlos.
- Los registros de entrega en PostgreSQL controlan duplicados y reintentos; suscripciones expiradas se eliminan.

### PWA

- Manifiesto de instalación, icono SVG y service worker en `apps/web/public`.
- Solicita permiso de notificaciones desde una acción del usuario.
- Estado por cuenta y dispositivo; la app muestra errores recuperables de permiso o suscripción.

## Base de datos y migraciones

El esquema Prisma incluye:

- `Task`: tareas del tablero.
- `User`: dos cuentas vinculadas al responsable.
- `PushSubscription`: suscripciones por dispositivo y cuenta.
- `NotificationDelivery`: estado, intentos y clave única de cada entrega.

La migración inicial crea las tareas; la migración `20261110150800_add_auth_and_push_reminders` agrega cuentas, suscripciones y registros de entrega. El usuario ejecutó la migración y creó las cuentas; después confirmó que el inicio de sesión funciona.

## API principal

| Método | Ruta | Acceso | Uso |
|---|---|---|---|
| `POST` | `/auth/login` | Público | Iniciar sesión y establecer la cookie |
| `GET` | `/auth/me` | Sesión | Consultar la cuenta actual |
| `POST` | `/auth/logout` | Público | Cerrar sesión |
| `GET` | `/tasks` | Sesión | Listar tareas compartidas |
| `POST` | `/tasks` | Sesión | Crear una tarea |
| `PATCH` | `/tasks/:id` | Sesión | Actualizar estado o campos |
| `DELETE` | `/tasks/:id` | Sesión | Eliminar una tarea |
| `GET` | `/reminders/public-config` | Público | Obtener solo la clave pública VAPID |
| `GET` | `/reminders/status` | Sesión | Ver configuración y dispositivos de la cuenta |
| `POST` | `/reminders/subscriptions` | Sesión | Registrar el dispositivo actual |
| `DELETE` | `/reminders/subscriptions` | Sesión | Quitar el dispositivo actual |

## Configuración local

1. Mantener Docker Desktop activo y PostgreSQL arriba.
2. Abrir PowerShell en la carpeta del Manager y ejecutar `npm run dev`.
3. Abrir `http://localhost:5173`; la API usa `http://localhost:3000`.
4. Iniciar sesión y pulsar **Activar avisos** en cada dispositivo.

Los archivos de ejemplo son [.env.example](../.env.example) y [apps/api/.env.example](../apps/api/.env.example). El primero configura la URL de la API para Vite; el segundo contiene las variables del servidor. Los `.env` reales no se incluyen en este resumen y no deben compartirse.

Para los avisos locales, el servidor debe tener `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` y `VAPID_SUBJECT` configurados en `apps/api/.env`. `VAPID_PRIVATE_KEY` y `SESSION_SECRET` son secretos y no deben guardarse en Git ni copiarse a la web. La generación de claves y los pasos de Windows están en [README.md](../README.md).

## Comandos del proyecto

| Comando | Función |
|---|---|
| `npm run dev` | Inicia API y web en modo desarrollo |
| `npm run db:up` | Inicia PostgreSQL con Docker Compose |
| `npm run db:down` | Detiene los servicios de Compose |
| `npm run db:migrate` | Genera Prisma Client y aplica migraciones |
| `npm run auth:setup` | Prepara las dos cuentas iniciales si aún no existen |
| `npm run db:studio` | Abre Prisma Studio para inspeccionar datos |
| `npm run test:api` | Ejecuta las pruebas de API |
| `npm run build -w @dulce-emma/api` | Compila la API |
| `npm run build -w @dulce-emma/web` | Compila la aplicación web |

## Uso desde el teléfono fuera de casa

La versión actual funciona en `localhost` en la PC. Para que el teléfono reciba avisos desde cualquier lugar falta publicar la aplicación con HTTPS, una API que permanezca activa y una base PostgreSQL accesible. También hay que configurar el origen web permitido y conservar los secretos solo en el servidor. **No se ha publicado la app ni se han cambiado el dominio, DNS o el sitio público de la pastelería.**

## Archivos principales

- `apps/api/src/modules/auth/`: sesión, validación de credenciales y protección de rutas.
- `apps/api/src/auth-setup.ts`: creación inicial de las dos cuentas.
- `apps/api/src/modules/reminders/`: reglas horarias, scheduler, Web Push y registros de entrega.
- `apps/api/prisma/schema.prisma` y `apps/api/prisma/migrations/`: esquema y migraciones.
- `apps/web/src/login-page.tsx`: inicio de sesión.
- `apps/web/src/tasks-page.tsx`: tablero y controles de avisos.
- `apps/web/src/notifications.ts`: conexión del navegador con la API push.
- `apps/web/public/manifest.webmanifest` y `apps/web/public/sw.js`: instalación PWA y recepción de notificaciones.
- `README.md`: instrucciones de instalación y operación en Windows 11.

## Verificación y resolución del error de inicio

Durante la integración se encontró que NestJS no podía inyectar `JwtService` al crear `AuthGuard`; por eso la API se cerraba y el puerto 3000 rechazaba conexiones. Se exportó `JwtModule` desde `AuthModule`. La prueba de regresión del módulo y la comprobación TypeScript pasaron; luego el usuario confirmó que el inicio de sesión funciona.

Verificaciones previas de la implementación: 19 pruebas API, 2 pruebas web, compilaciones de API y web, validación del esquema Prisma y validación de Docker Compose. Tras el último ajuste de inyección, la prueba de regresión del módulo y la comprobación TypeScript también pasaron. La entrega push en un teléfono real y la publicación HTTPS todavía requieren configuración y comprobación aparte.

## Documentos relacionados

- [README de instalación y operación](../README.md)
- [Diseño de avisos](superpowers/specs/2026-11-10-task-push-reminders-design.md)
- [Plan de implementación](superpowers/plans/2026-11-10-task-push-reminders.md)
