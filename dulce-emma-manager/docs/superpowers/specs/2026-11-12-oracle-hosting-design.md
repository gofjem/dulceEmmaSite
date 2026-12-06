# Diseño: alojamiento inicial en Oracle Cloud Always Free

**Estado:** propuesta para revisión; no se han creado cuentas, recursos ni cambios de DNS.

## Objetivo

Publicar una instancia nueva de Dulce Emma Manager para que funcione por HTTPS desde la PC y los teléfonos, manteniendo el sitio público actual separado. La nube comienza sin tareas ni cuentas; la base local de Docker y sus datos permanecen en la PC.

## Estado que se inspeccionó

- Proyecto existente en `C:\Users\Asus\Documents\Dulce-Emma\dulce-emma-manager`.
- Monorepo npm con React/Vite (`apps/web`) y NestJS (`apps/api`).
- Prisma usa PostgreSQL; `docker-compose.yml` actual levanta solo la base de datos local.
- La API procesa recordatorios en el servidor cada minuto, con zona `America/Santiago` y ventanas de entrega de 15 minutos a las 08:00, 12:00 y 17:00. Los registros únicos de entrega evitan duplicados.
- El frontend usa `VITE_API_URL`; Nest configura `WEB_ORIGIN` y marca cookies `Secure` en producción.
- Las cuentas iniciales se crean mediante `npm run auth:setup`, que rechaza modificar cuentas ya existentes.
- No se encontró repositorio Git. No se inspeccionaron ni copiaron secretos de `.env`.

## Topología propuesta

```text
Teléfonos y navegador
        │ HTTPS (subdominio dedicado, aún por definir)
        ▼
Oracle Always Free VM (Linux ARM64)
  ├─ Caddy: TLS automático y entrega del frontend React
  ├─ NestJS API: red privada de Docker
  └─ PostgreSQL: red privada de Docker + volumen persistente
```

Caddy servirá la web y reenviará las rutas de API al contenedor NestJS bajo el mismo origen. Así se conservan las cookies de sesión y el navegador puede usar Web Push con HTTPS. La VM debe permanecer en línea para ejecutar el scheduler actual; no se añadirán cron jobs externos.

## Cambios locales propuestos

1. Añadir imágenes de producción multi-arquitectura para la API y la web, aptas para la VM ARM64; generar Prisma Client y compilar durante la construcción.
2. Añadir un archivo Compose de producción independiente, con API, frontend/Caddy y PostgreSQL; no cambiar el Compose local que ya usa el usuario.
3. En producción, no publicar el puerto de PostgreSQL ni el puerto NestJS a Internet; exponer solo HTTP/HTTPS del proxy y restringir SSH en el firewall.
4. Leer secretos desde un archivo de entorno de servidor fuera de Git. No trasladar el `.env` local ni reutilizar credenciales de base de datos; generar secretos de producción nuevos.
5. Mantener el mismo `DATABASE_URL` PostgreSQL en Prisma y ejecutar `prisma migrate deploy` al iniciar la instancia de producción.
6. Preparar instrucciones sencillas para cargar el código y los pasos manuales del portal Oracle. El usuario controla el alta de cuenta, el método de verificación y la selección de región.
7. Añadir una guía de respaldo/recuperación de la base cloud antes de usarla con tareas importantes.

## Datos y acceso

- No importar ni borrar datos locales. La base PostgreSQL en Oracle se inicializa vacía.
- Crear en la instancia cloud las dos cuentas iniciales con `auth:setup`, usando credenciales decididas para producción; no se copian hashes o sesiones locales.
- En cada teléfono y navegador, iniciar sesión en la URL cloud y activar de nuevo las notificaciones para crear nuevas suscripciones Push.
- VAPID en producción debe configurarse como secreto del servidor. La clave privada nunca se incluye en el frontend ni en el paquete de código.

## Dominio, TLS y sitio actual

- El sitio existente en Vercel no se modifica.
- El acceso público de la nueva instancia requiere un hostname para el administrador y un registro DNS que apunte a Oracle. Aún no se ha elegido el hostname ni se modificará DNS; eso se decidirá con el usuario antes de publicar.
- Caddy puede emitir TLS automáticamente una vez que el hostname resuelva a la VM y los puertos necesarios estén accesibles.
- No se recomienda usar el dominio registrado para el sitio mediante una URL distinta de origen si se puede usar un subdominio del mismo dominio; la web y la API quedarán bajo un solo origen.

## Límites y migración futura

- La cuota Always Free no equivale a un SLA y la capacidad ARM puede no estar disponible en la región de inicio elegida. Normalmente Oracle solicita teléfono y tarjeta para verificar identidad; el usuario debe revisar los términos y el límite de recursos antes de provisionar.
- La instancia, actualizaciones del sistema, firewall y respaldos requieren mantenimiento. Los respaldos deben probarse y guardarse también fuera del disco de la VM.
- Para crecer, se podrán mover PostgreSQL a un servicio administrado y la API a una plataforma de contenedores; React, NestJS, Prisma y PostgreSQL se conservan como interfaces conocidas. El despliegue concreto no impone el cambio ahora.

## Fuera de alcance de esta propuesta

- Crear una cuenta Oracle, aceptar condiciones, verificar tarjeta o aprovisionar infraestructura.
- Cambiar DNS, el sitio público, el dominio, credenciales locales o tareas locales.
- Publicar el código o activar notificaciones reales en los teléfonos.
- Elegir por el usuario el hostname público o contraseñas de producción.

## Verificación prevista después de aprobar el diseño

- Revisar cambios de Docker/Compose y configuración, sin usar secretos reales.
- Construir imágenes y comprobar compatibilidad API/web.
- Validar Compose y esquema/migraciones Prisma.
- Confirmar que el contenedor de API escucha detrás del proxy, que PostgreSQL no tiene un puerto público, y que el scheduler existente conserva `America/Santiago`.
- Entregar pasos de Windows 11 para preparar el código y pasos separados para las acciones del portal Oracle.
