# Desplegar Cordel y conectar la app móvil

Guía para llevar a producción la base de datos, Redis, la API, la web y la app móvil, en el orden en que dependen unos de otros. Los proveedores son sugerencias con plan gratuito; cualquier equivalente sirve mientras entregue las mismas variables.

```text
Supabase (Postgres) ─┐
Upstash (Redis) ─────┼──> API NestJS (Railway) ──> Web Next.js (Vercel)
Proveedor SMTP ──────┘                         └──> App móvil (EAS Build)
```

| Orden | Servicio        | Proveedor sugerido   | Qué produce                     |
| :---: | :-------------- | :------------------- | :------------------------------ |
| 1     | Postgres        | Supabase             | `DATABASE_URL`, `DIRECT_URL`    |
| 2     | Redis           | Upstash              | `REDIS_URL`                     |
| 3     | Correo (opcional) | Resend, Brevo, SES | `SMTP_*`                        |
| 4     | API             | Railway              | URL pública de la API           |
| 5     | Web             | Vercel               | URL pública de la web           |
| 6     | App móvil       | Expo EAS             | APK / AAB / IPA                 |

Antes de empezar: el código tiene que estar en GitHub (Railway y Vercel despliegan desde el repo) y `pnpm-lock.yaml` actualizado (`pnpm install` en la raíz y commit del lockfile).

---

## 1. Base de datos: Supabase

Sigue [supabase.md](./supabase.md). Al terminar debes tener:

- `DATABASE_URL`: cadena del Session pooler, sin `sslmode`.
- `DIRECT_URL`: la misma con `?sslmode=require`.
- Las tablas creadas con `pnpm --filter @cordel/api db:deploy:prod`.

**Verificación:** en Supabase, **Table Editor** muestra las tablas `User`, `Organization`, `Team`, `Task`, etc., y `_prisma_migrations` lista todas las migraciones de `apps/api/prisma/migrations`.

## 2. Redis: Upstash

La API no arranca sin Redis (colas de correo con BullMQ y límite de intentos del login).

1. En [upstash.com](https://upstash.com) crea una base **Redis** en la región más cercana a la API.
2. Copia la URL con TLS del panel (empieza con `rediss://`).
3. Guárdala como `REDIS_URL`.

BullMQ mantiene conexiones abiertas y consulta Redis de forma constante. Revisa el consumo en el plan gratuito de Upstash durante los primeros días; si se queda corto, Railway también ofrece Redis dentro del mismo proyecto que la API.

**Verificación:** el botón **Connect** del panel de Upstash permite hacer `PING` y responde `PONG`.

## 3. Correo: SMTP (opcional)

Puedes desplegar sin este paso y agregarlo después. `SMTP_*` es opcional en la validación de la API.

**Sin SMTP:**

| Funciona                                             | No funciona                                  |
| :--------------------------------------------------- | :------------------------------------------- |
| Registro, login, organizaciones, equipos, tareas     | El correo de invitación no llega             |
| Crear invitaciones (la API devuelve el token)        |                                              |
| Aceptar invitaciones pegando el token o el enlace    |                                              |

Mientras tanto, quien invita copia el token desde la sección de invitaciones de la web (botón **Copiar**) y se lo pasa a la persona invitada. Esa persona lo pega en la web (`/invitations?token=<token>`) o en la app (**Invitación**). Cada correo no enviado deja un aviso `SMTP_HOST no configurado` en los logs de la API.

Para no configurarlo ahora, no definas ninguna variable `SMTP_*` en Railway y pasa al paso 4. Cuando tengas proveedor:

1. Crea una cuenta en un proveedor SMTP (Resend, Brevo, Amazon SES, Mailgun).
2. Verifica tu dominio de envío (registros SPF/DKIM que te indique el proveedor).
3. Anota `SMTP_HOST`, `SMTP_PORT` (normalmente 587), `SMTP_USER`, `SMTP_PASS` y define `SMTP_FROM`, por ejemplo `Cordel <no-reply@tudominio.com>`.

## 4. API NestJS: Railway

1. En [railway.com](https://railway.com) crea un proyecto desde el repo de GitHub.
2. En el servicio, **Settings**:
   - **Root directory:** déjalo en la raíz del repo (`/`). La API depende de `packages/types` del workspace.
   - **Build command** (Railpack ya corre `pnpm install` antes, no lo repitas):
     ```bash
     pnpm --filter @cordel/api db:generate && pnpm --filter @cordel/api build
     ```
   - **Pre-deploy command** (aplica migraciones nuevas en cada despliegue):
     ```bash
     pnpm --filter @cordel/api db:deploy
     ```
   - **Start command:**
     ```bash
     pnpm --filter @cordel/api start:prod
     ```
   - **Healthcheck path:** `/api/v1/health`
   - **Versión de Node:** el repo la fija en 24 con `.node-version` y `engines` en el `package.json` raíz. Railpack usa por defecto la LTS más reciente (26), que Prisma 7 no soporta. Si Railway la ignora, agrega la variable `RAILPACK_NODE_VERSION=24`.
   - **Scripts de instalación:** pnpm 12 falla con `ERR_PNPM_IGNORED_BUILDS` si un paquete con script de instalación no está aprobado en `allowBuilds` de `pnpm-workspace.yaml`. Si aparece otro, apruébalo en local con `pnpm approve-builds`, haz commit de `pnpm-workspace.yaml` y vuelve a desplegar.
   - **Lockfile:** el build usa `--frozen-lockfile`. Después de agregar paquetes (por ejemplo al subir `apps/mobile`) corre `pnpm install` en local y sube `pnpm-lock.yaml` en el mismo push.
3. En **Variables**, copia el contenido de `apps/api/.env.production` (Railway acepta pegarlo con **Raw Editor**):
   | Variable                           | Valor                                         |
    | :--------------------------------- | :-------------------------------------------- |
    | `DATABASE_URL`                     | Session pooler de Supabase, sin `sslmode`     |
    | `DIRECT_URL`                       | La misma con `?sslmode=require`               |
    | `DATABASE_SSL`                     | `require`                                     |
    | `DATABASE_POOL_MAX`                | `5`                                           |
    | `REDIS_URL`                        | `rediss://...` de Upstash                     |
    | `APP_URL`                          | URL de la web (paso 5). Pon un valor temporal y actualízalo después. |
    | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Del paso 3. Omítelas si aún no tienes SMTP. |
    | `FREE_MAX_ORGANIZATIONS_PER_USER`  | `3`                                           |
    | `FREE_MAX_MEMBERS_PER_ORGANIZATION`| `10`                                          |

    No definas `PORT`: Railway lo inyecta y la API lo lee.
4. **Adjuntos:** la API guarda los archivos adjuntos en `apps/api/storage/attachments`, en el disco del servidor. El disco de Railway se borra en cada despliegue, así que agrega un **Volume** montado en esa ruta (`/app/apps/api/storage`) o los adjuntos se perderán.
5. En **Settings > Networking** genera un dominio público (o conecta el tuyo, por ejemplo `api.tudominio.com`).

**Verificación:**

```bash
curl https://<url-de-la-api>/api/v1/health
# {"status":"ok","database":"up"}
```

Si responde 500, revisa los logs: casi siempre es `DATABASE_SSL`, la contraseña de Supabase o `REDIS_URL`.

## 5. Web Next.js: Vercel

1. En [vercel.com](https://vercel.com) importa el repo.
2. **Root Directory:** `apps/web`. Vercel detecta pnpm y el workspace.
3. **Environment Variables:**
   | Variable  | Valor                                    |
    | :-------- | :--------------------------------------- |
    | `API_URL` | `https://<url-de-la-api>` (sin `/api/v1`) |

    La web llama a la API desde el servidor, así que la API no necesita CORS.
4. Despliega y, si tienes dominio, conéctalo en **Settings > Domains**.
5. Vuelve a Railway y cambia `APP_URL` a la URL final de la web. Los enlaces de los correos de invitación se arman con esa variable.

**Verificación:** registra una cuenta en la web, crea una organización e invita a otro correo. El correo debe llegar con un enlace a `https://<web>/invitations?token=...`.

## 6. App móvil: Expo EAS

La app lee la URL de la API de variables `EXPO_PUBLIC_*`, que se escriben dentro del build. Para EAS van en `apps/mobile/eas.json`, porque los archivos `.env.*` están en `.gitignore` y EAS no los sube.

### 6.1 Preparar el proyecto (una sola vez)

```bash
npm install -g eas-cli
eas login
cd apps/mobile
eas init
```

`eas init` crea el proyecto en Expo y te pide agregar el `projectId`. Como la configuración está en `app.config.ts`, agrégalo a mano:

```ts
// app.config.ts, dentro del objeto que se exporta
owner: '<tu-usuario-de-expo>',
extra: {
  appEnv: APP_ENV,
  eas: { projectId: '<id-que-muestra-eas-init>' },
},
```

### 6.2 Apuntar la app a producción

En `apps/mobile/eas.json` reemplaza en los perfiles `preview` y `production`:

| Variable                  | Valor                       |
| :------------------------ | :-------------------------- |
| `EXPO_PUBLIC_API_URL`     | `https://<url-de-la-api>`   |

`EXPO_PUBLIC_WEB_URL` es opcional: la app solo la muestra como ejemplo en la pantalla de invitaciones y acepta el enlace o el token sin ella. Puedes agregarla al `env` de cada perfil cuando tengas la web desplegada.

Copia los mismos valores en `apps/mobile/.env.production` para probar en local con `pnpm --filter @cordel/mobile start:prod` antes de compilar.

Estos valores no son secretos (cualquiera puede leerlos dentro del APK), por eso pueden ir en `eas.json`.

### 6.3 Compilar

```bash
cd apps/mobile

# APK instalable para probar en Android (se comparte con un enlace)
eas build --platform android --profile preview

# Builds de tienda
eas build --platform android --profile production   # AAB para Google Play
eas build --platform ios --profile production       # requiere cuenta de Apple Developer
```

Al terminar, EAS muestra un enlace y un QR para descargar el build.

### 6.4 Publicar en las tiendas (opcional)

```bash
eas submit --platform android --profile production
eas submit --platform ios --profile production
```

Google Play pide una cuenta de desarrollador y una ficha de la app; App Store pide la cuenta de Apple Developer y la app creada en App Store Connect. Antes de publicar reemplaza los íconos de `apps/mobile/assets`, que son los de la plantilla de Expo.

**Verificación:** instala el APK de `preview`, inicia sesión con la cuenta creada en la web y abre una organización. Deben aparecer los mismos equipos y tareas que en la web. Si la app dice "No pudimos conectar con Cordel", revisa `EXPO_PUBLIC_API_URL` en `eas.json` y que la URL use `https`.

---

## Resumen de variables por servicio

| Servicio   | Variables                                                                                       |
| :--------- | :---------------------------------------------------------------------------------------------- |
| API        | `DATABASE_URL`, `DIRECT_URL`, `DATABASE_SSL`, `DATABASE_POOL_MAX`, `REDIS_URL`, `APP_URL`, `FREE_MAX_*` y, opcional, `SMTP_*` |
| Web        | `API_URL`                                                                                       |
| App móvil  | `EXPO_PUBLIC_APP_ENV`, `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_API_PREFIX`, `EXPO_PUBLIC_API_TIMEOUT_MS` y, opcional, `EXPO_PUBLIC_WEB_URL` |

## Lista de comprobación final

- [ ] `GET /api/v1/health` responde `{"status":"ok","database":"up"}`.
- [ ] Registro e inicio de sesión funcionan en la web.
- [ ] Una invitación llega por correo y el enlace abre la web de producción (o, sin SMTP, el token copiado desde la web se acepta en la app).
- [ ] La app móvil inicia sesión con la misma cuenta y ve los mismos datos.
- [ ] Un adjunto subido sigue disponible después de volver a desplegar la API (volumen montado).
- [ ] En Supabase, la Data API está desactivada o las tablas tienen RLS activado (ver supabase.md).

## Actualizaciones posteriores

- **API:** cada push a la rama conectada redepliega en Railway y el pre-deploy aplica las migraciones nuevas.
- **Web:** cada push redepliega en Vercel.
- **App:** los cambios de código necesitan un build nuevo (`eas build`). Si cambia la URL de la API, también hay que recompilar, porque la URL queda dentro del build.
