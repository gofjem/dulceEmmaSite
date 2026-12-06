# Dulce Emma Manager

Aplicación privada para organizar tareas entre dos personas. El tablero es compartido y cada persona inicia sesión con su propia cuenta. La app se puede instalar como PWA en escritorio o móvil; las notificaciones externas requieren HTTPS y un servidor disponible de forma continua.

## Requisitos

- Windows 11, Node.js con npm y Docker Desktop iniciado.
- Para probar notificaciones locales en el navegador, generar una pareja de claves VAPID.

## Preparación en Windows 11

Abre PowerShell en esta carpeta: `C:\Users\Asus\Documents\Dulce-Emma\dulce-emma-manager`.

1. No reemplaces tus archivos `.env` si ya existen. Estos comandos copian las plantillas solo cuando los archivos aún no existen:

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
if (!(Test-Path apps\api\.env)) { Copy-Item apps\api\.env.example apps\api\.env }
```

Revisa `apps\api\.env.example` y agrega a `apps\api\.env` los valores que falten. Vite lee el archivo `.env` de la raíz; agrega allí `VITE_API_URL=http://localhost:3000` si falta.

2. Genera una clave de sesión en PowerShell y guarda el resultado en `SESSION_SECRET` dentro de `apps\api\.env`:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

3. Genera las claves push desde la carpeta de la API:

```powershell
cd apps\api
npx web-push generate-vapid-keys
cd ..\..
```

Guarda la clave pública en `VAPID_PUBLIC_KEY` y la privada en `VAPID_PRIVATE_KEY` dentro de `apps\api\.env`. Mantén la privada fuera de Git y no la compartas. Si no configuras VAPID, el tablero funciona, pero no puede activar avisos.

4. Desde la raíz del proyecto, ejecuta:

```powershell
npm ci
docker compose up -d db
npm run db:migrate
npm run auth:setup
npm run dev
```

`auth:setup` crea las dos cuentas iniciales y no modifica cuentas existentes. Define un usuario y una contraseña segura de al menos 12 caracteres para cada persona. La consola puede mostrar lo que escribas como contraseña; ejecútalo en un lugar privado.

Abre `http://localhost:5173`. La API escucha en `http://localhost:3000`. Inicia sesión, pulsa **Activar avisos** y acepta el permiso del navegador. Para instalar la aplicación, usa la opción **Instalar aplicación** del menú del navegador cuando esté disponible.

## Horarios de avisos

Se usa la zona horaria `America/Santiago`:

- 08:00: resumen de todas las tareas pendientes para ambas cuentas.
- 12:00 y 17:00: aviso a la persona asignada si la tarea vence ese día y sigue pendiente.
- Las tareas vencidas siguen apareciendo en el resumen diario, sin alertas repetidas durante el día.

## Uso diario

Mantén abierta la base de datos con Docker Desktop y ejecuta `npm run dev` desde la raíz del proyecto. Para detener la base de datos: `docker compose down`. Los datos se conservan en el volumen de Docker. `docker compose down -v` borra los datos permanentemente.

## Uso desde el teléfono fuera de casa

El modo local `localhost` solo funciona en la PC. Para recibir avisos desde cualquier lugar, más adelante habrá que publicar la app bajo HTTPS con una API siempre activa y PostgreSQL accesible. El sitio público de la pastelería, el dominio y DNS no forman parte de esta configuración; no están modificados.

Al publicar, configura `SESSION_SECRET`, `VAPID_PUBLIC_KEY` y `VAPID_PRIVATE_KEY` solo en el servidor, limita `WEB_ORIGIN` al origen de la app y ajusta `VITE_API_URL` para apuntar a una API del mismo sitio o del mismo dominio registrable. No uses un dominio diferente para frontend y API porque el navegador puede bloquear la cookie de sesión.
