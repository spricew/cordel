# @cordel/mobile

App móvil de Cordel con Expo y React Native. Consume la API NestJS de `apps/api` con el mismo token de sesión (Bearer) que usa la web.

## Flujo cubierto

1. Registro e inicio de sesión (`/auth/register`, `/auth/login`). El token se guarda en el llavero del sistema con `expo-secure-store`.
2. Organizaciones del usuario (`GET /organizations`), crear una (`POST /organizations`) y unirse con una invitación (`POST /me/invitations/accept`).
3. Detalle de la organización: equipos y miembros. Crear equipo si el rol lo permite.
4. Detalle del equipo: tareas con filtros, integrantes y rol efectivo (`/effective-role`). Si la persona no pertenece al equipo se muestra "sin acceso" (aislamiento estricto, ADR 001).
5. Crear tarea, cambiar estado, editar, eliminar.
6. Subtareas: agregar, marcar como completadas y eliminar. El responsable de la tarea puede gestionarlas aunque sea `MEMBER` (ADR 002).

Al cerrar sesión se invalida el token en la API. Si la API responde 401, la app vuelve al login con el aviso de sesión vencida.

## Variables de entorno

Todas las URLs salen de variables `EXPO_PUBLIC_*` (ver `.env.example`):

| Variable                     | Uso                                                       |
| :--------------------------- | :-------------------------------------------------------- |
| `EXPO_PUBLIC_APP_ENV`        | `development` o `production`. Cambia nombre e identificador de la app. |
| `EXPO_PUBLIC_API_URL`        | URL base de la API, sin `/api/v1`.                        |
| `EXPO_PUBLIC_API_PREFIX`     | Prefijo global de la API. Por defecto `/api/v1`.          |
| `EXPO_PUBLIC_WEB_URL`        | Opcional. URL de la web, solo como ejemplo en la pantalla de invitaciones. |
| `EXPO_PUBLIC_API_TIMEOUT_MS` | Tiempo máximo por petición.                               |

Expo elige el archivo según el comando:

| Comando                    | Archivo cargado    |
| :------------------------- | :----------------- |
| `pnpm --filter @cordel/mobile start` | `.env.development` |
| `pnpm --filter @cordel/mobile start:prod` | `.env.production`  |
| `expo export` / EAS Build  | `.env.production`  |

Un `.env.local` sobrescribe ambos solo en tu máquina, útil para poner la IP de tu PC. Los `.env.*` no se suben al repo; el único versionado es `.env.example`. Las variables `EXPO_PUBLIC_*` quedan dentro del bundle, así que nunca pongas secretos en ellas.

### Qué URL usar para la API en desarrollo

- Simulador de iOS o navegador: `http://localhost:3001`
- Emulador de Android: `http://10.0.2.2:3001`
- Teléfono físico con Expo Go: `http://<IP-de-tu-PC>:3001` (misma red Wi-Fi). En Windows puede hacer falta permitir el puerto 3001 en el firewall.

## Arranque

```bash
pnpm install
cp apps/mobile/.env.example apps/mobile/.env.development
pnpm dev:api                         # API en :3001
pnpm --filter @cordel/mobile start   # abre Expo; escanea el QR con Expo Go
```

`pnpm --filter @cordel/mobile typecheck` verifica los tipos.

## Pruebas

```bash
pnpm --filter @cordel/mobile test            # Jest: unitarias, componentes e integración
pnpm --filter @cordel/mobile test:coverage   # con reporte de cobertura
```

Las pruebas viven en carpetas `__tests__` junto al código. `fetch` y SecureStore se simulan; el resto (cliente HTTP, AuthProvider, caché) corre real.

## Modo offline

Las pantallas de organizaciones, organización, equipo y tarea guardan la última respuesta en SQLite (`expo-sqlite`). Sin red muestran esos datos con un aviso; los cambios necesitan conexión. La caché se separa por usuario, caduca a los 7 días y se borra al cerrar sesión.

## Versiones y liberaciones

Ver [docs/versiones-y-liberaciones.md](./docs/versiones-y-liberaciones.md) y [CHANGELOG.md](./CHANGELOG.md). La auditoría contra los requisitos del curso está en [docs/auditoria-requisitos.md](./docs/auditoria-requisitos.md).

## Estructura

```text
src/
├── app/            # rutas (expo-router): (auth) login/registro, (app) flujo autenticado
├── api/            # cliente HTTP, guards de respuesta y un módulo por recurso
├── repositories/   # combinan llamadas de api/ en modelos de pantalla y su política de caché
├── storage/        # caché offline (SQLite en el teléfono, memoria en web y pruebas)
├── auth/           # AuthProvider y almacenamiento seguro de la sesión
├── components/     # ui/ (sistema de diseño), layout/ y piezas de dominio
├── config/env.ts   # lectura y validación de variables de entorno
├── hooks/          # useApiResource: carga, caché offline, recarga al enfocar y pull to refresh
├── lib/            # textos, formatos y utilidades compartidas
└── theme/          # tokens de DESIGN.md (colores, tipografía, radios, sombras)
```

Los tipos de dominio vienen de `@cordel/types`, igual que en la API y la web.

## Diseño

Los tokens de `theme/tokens.ts` replican `DESIGN.md` y `apps/web/app/globals.css`: paleta mineral, Rethink Sans (cargada con `@expo-google-fonts/rethink-sans`, porque React Native no lee `.woff2`), controles en cápsula de al menos 44pt, tarjetas de 20px con borde `#E7E4DF` y chips de estado calmados.

Los iconos de `assets/` son los de la plantilla de Expo y hay que reemplazarlos por los de la marca.
