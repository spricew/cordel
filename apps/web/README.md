# Web de Cordel

Frontend de Cordel. Next.js 16 (App Router), React 19, Tailwind CSS 4 y TypeScript.

Consume la API de Cordel (`@cordel/api`) mediante Server Components, Server Actions y client components; comparte los contratos de TypeScript con el backend a través del paquete `@cordel/types`.

## Stack

| Tecnología      | Versión | Uso                                         |
| --------------- | ------- | ------------------------------------------- |
| Next.js         | 16.3    | Framework React (App Router)                |
| React           | 19.2    | Librería de UI                              |
| Tailwind CSS    | 4       | Estilos                                     |
| TypeScript      | 5.9     | Tipado                                      |
| ESLint          | 9       | Lint (configuración de Next.js)             |
| Vitest          | 5.1     | Pruebas de componentes y lógica             |
| Testing Library | 16.3    | Renderizado y consultas accesibles en jsdom |
| jsdom           | 31.3    | Entorno DOM para las pruebas de componentes |
| Playwright      | 1.66    | Smoke E2E en navegador real                 |

## Comandos

| Comando                        | Qué hace                                               |
| ------------------------------ | ------------------------------------------------------ |
| `pnpm dev:web`                 | Levanta la web en watch mode (puerto 3000 por defecto) |
| `pnpm --filter web dev`        | Lo mismo que arriba, desde el filtro                   |
| `pnpm --filter web build`      | Compila para producción                                |
| `pnpm --filter web start`      | Levanta la versión compilada en producción             |
| `pnpm --filter web lint`       | ESLint                                                 |
| `pnpm --filter web typecheck`  | Verificación de tipos                                  |
| `pnpm --filter web test`       | Pruebas de componentes y lógica (Vitest)               |
| `pnpm --filter web test:watch` | Vitest en watch mode                                   |
| `pnpm --filter web test:e2e`   | Smoke E2E con Playwright                               |

## Pruebas

### Vitest + Testing Library

Configuradas en `vitest.config.mts` (entorno `jsdom`, alias `@/` y `@components/`, setup en `vitest.setup.ts`). Los archivos `*.test.ts(x)` viven junto al código:

- **Componentes críticos**: `NotificationBell` (badge, carga de bandeja, marcado optimista con rollback, marcar todas, estados vacío/error y cierre con Escape/clic fuera), `LoginForm` (campos, aviso de registro/reset, envío y estado pendiente), `OrganizationCard` y `PrimaryInput` (accesibilidad de label, hint y error).
- **Lógica**: `lib/api-guards.ts` (validación de respuestas de la API), `lib/auth/redirect.ts` (anti open-redirect), `lib/organizations/accept-invitation.ts`, `lib/notifications/presentation.ts` y la Server Action `forgotPasswordAction`.
- Los Server Actions y componentes de Next se prueban con módulos simulados cuando dependen de `next/headers`, `next/link` o la API.

### Playwright (smoke E2E)

Configurado en `playwright.config.ts`; los tests viven en `e2e/`. El `webServer` levanta la API (puerto 3001, `pnpm start` en `apps/api`) y la web (puerto 3000) automáticamente, o reutiliza los que ya estén corriendo en local. Cubre:

- landing pública y navegación a registro/login;
- formulario de login accesible;
- redirección de `/organizations` a `/login?next=/organizations` sin sesión;
- login con credenciales inválidas contra la API real (correo único por ejecución, sin crear usuarios);
- enlace de recuperación de contraseña.

Los tests no crean datos persistentes. Requieren PostgreSQL y Redis activos para la API.

Antes de ejecutarlos por primera vez, instala Chromium:

```bash
pnpm --filter @cordel/web exec playwright install chromium
```

Si ya tienes Chrome instalado, puedes usarlo sin descargar navegadores:

```bash
PLAYWRIGHT_CHANNEL=chrome pnpm --filter @cordel/web test:e2e
```

En PowerShell: `$env:PLAYWRIGHT_CHANNEL = 'chrome'; pnpm --filter @cordel/web test:e2e`.

## Estructura interna

```
apps/web/
├── app/
│   ├── (auth)/                # login, registro, recuperación y reset de contraseña
│   ├── (marketing)/           # landing pública
│   ├── organizations/         # listado, detalle, equipos y tareas
│   ├── invitations/           # aceptar invitaciones
│   ├── settings/              # perfil y contraseña
│   └── verify-email/          # verificación de correo
├── actions/                   # Server Actions (*.ts)
├── components/
│   ├── layout/                # navbars, shell y banners
│   ├── marketing/             # landing y preview de producto
│   ├── notifications/         # campanita y bandeja
│   ├── organizations/         # explorador, tarjetas y detalle
│   ├── settings/              # perfil y contraseña
│   ├── teams/                 # detalle de equipo, tareas, comentarios y adjuntos
│   └── ui/                    # primitivos (Button, Modal, inputs, Chip...)
├── lib/                       # apiFetch, guards, sesión, presentación y helpers
├── e2e/                       # smoke E2E con Playwright
├── proxy.ts                   # redirect optimista según cookie de sesión
├── vitest.config.mts          # configuración de Vitest
├── vitest.setup.ts            # cleanup de Testing Library
├── playwright.config.ts       # configuración de Playwright
└── package.json
```

## Variables de entorno

La web lee `API_URL` en el servidor (Server Components, Server Actions y `authFetch`). Defínela en `.env.local`:

```bash
API_URL=http://127.0.0.1:3001
```

No uses el prefijo `NEXT_PUBLIC_` para secretos: todo lo que empieza con ese prefijo llega al navegador. La sesión se guarda en una cookie `httpOnly`; el token nunca se expone al cliente.

## Primeros pasos

Desde la raíz del monorepo:

```bash
# Instala dependencias
pnpm install

# Levanta la API y la web
pnpm dev
```

La web queda disponible en `http://localhost:3000` y la API en `http://localhost:3001/api/v1`.
