# Auditoría de la app móvil contra los requisitos del curso

Fecha: 1 de diciembre de 2026. Alcance: solo `apps/mobile` (Expo SDK 58, React Native 0.88, TypeScript, expo-router).

Los requisitos están escritos pensando en Flutter. Para cada uno se indica el equivalente en React Native que usa Cordel.

## Resumen

| # | Requisito | Antes | Ahora |
| :-: | :-- | :-- | :-- |
| 1 | Arquitectura de software | Cumplía en parte | Cumple |
| 2 | Almacenamiento / offline | Cumplía en parte (solo token) | Cumple |
| 3 | Consumo de APIs y networking | Cumple | Cumple |
| 4 | Theming, componentes, DI, rutas, servicios, repositorios | Cumplía en parte (sin repositorios) | Cumple |
| 5 | Código seguro / OWASP Mobile Top 10 | Cumplía en parte | Cumple, con pendientes documentados |
| 6 | Testing | No cumplía (sin pruebas) | Cumple: 51 pruebas |
| 7 | Permisos | Sin control explícito | Cumple: permisos mínimos |
| 8 | Versiones | Versión duplicada y sin estrategia | Cumple |
| 9 | Liberaciones (APK firmado / AAB) | Cumple (perfiles EAS) | Cumple, documentado |
| 10 | Distribución | Cumple en la práctica, sin documentar | Cumple, documentado |

Verificación hecha: `tsc --noEmit` sin errores, 51 de 51 pruebas en verde con Jest, `expo export -p android` y `expo export -p web` generan el bundle, y `expo prebuild` produce un `AndroidManifest.xml` con `allowBackup="false"` y solo los permisos esperados.

---

## 1. Arquitectura de software

Equivalente en Flutter: Provider / MVVM / BLoC. En React Native: Context + hooks como ViewModel.

**Estado:** cumple.

La app sigue MVVM con capas separadas:

| Capa | Rol | Archivos |
| :-- | :-- | :-- |
| View | Pantallas y componentes, sin lógica de datos | `src/app/**`, `src/components/**` |
| ViewModel | Estado de pantalla y acciones | `src/hooks/useApiResource.ts` (carga, recarga, offline), `src/auth/AuthProvider.tsx` (sesión, equivalente a un Provider/BLoC de autenticación) |
| Repositorio | Une varias llamadas en el modelo que pide cada pantalla y define su política de caché | `src/repositories/workspace-repository.ts` |
| Servicios de datos | Cliente HTTP y un módulo por recurso de la API | `src/api/client.ts`, `src/api/{auth,organizations,teams,tasks,invitations}.ts` |
| Almacenamiento | Token seguro y caché offline | `src/auth/session-storage.ts`, `src/storage/**` |
| Modelo | Tipos compartidos con la API y la web | paquete `@cordel/types` |

**Cambios:** las pantallas de organización, equipo y tarea armaban sus datos con varias llamadas dentro del componente. Esa lógica pasó a `workspace-repository.ts` (`loadOrganizationDetail`, `loadTeamDetail`, `loadTaskDetail`) y las pantallas solo consumen el resultado.

## 2. Almacenamiento, base de datos y offline storage

Equivalente en Flutter: Hive / sqflite / Firestore. En React Native: `expo-sqlite` y `expo-secure-store`.

**Estado antes:** solo se guardaba la sesión en SecureStore. Sin red, cada pantalla mostraba "Sin conexión" y nada más.

**Cambios:**

- Base SQLite `cordel-cache.db` con la tabla `cache_entries (key, value, saved_at)` en `src/storage/sqlite-store.ts`.
- La app depende de la interfaz `KeyValueStore` (`src/storage/key-value-store.ts`). En iOS y Android se usa SQLite (`default-store.native.ts`); en web y en pruebas, memoria (`memory-store.ts`).
- `src/storage/offline-cache.ts` guarda cada respuesta con la clave del usuario (`<userId>:<recurso>`), valida con los mismos guards que una respuesta de la API al leer, y descarta entradas de más de 7 días.
- `useApiResource` pinta primero lo guardado y luego lo reemplaza con la respuesta de la API. Si no hay red se queda con lo guardado y muestra `OfflineBanner` ("Sin conexión. Mostrando datos guardados el …").
- Pantallas con caché: lista de organizaciones, organización, equipo y detalle de tarea.

**Mitigaciones y límites:**

- La caché es de solo lectura: crear o editar sin red muestra el error de conexión y no se encola. Una cola de escritura con resolución de conflictos queda fuera de alcance.
- Si la API responde 403 o 404, los datos guardados se reemplazan por el error, así que no se muestran datos a los que la persona perdió acceso.
- La caché se borra al cerrar sesión y cuando la API responde 401.

## 3. Consumo de APIs, networking y protocolos

**Estado:** cumple, sin cambios funcionales.

Evidencia en `src/api/client.ts`:

- `fetch` sobre HTTPS a la API REST NestJS (`https://cordel-production.up.railway.app/api/v1`), JSON en ambos sentidos.
- Autenticación con cabecera `Authorization: Bearer <token>`.
- Tiempo máximo por petición con `AbortController` (`EXPO_PUBLIC_API_TIMEOUT_MS`).
- Errores tipados (`ApiResult` con `reason`: `unauthorized`, `forbidden`, `validation`, `rate-limited`, `unavailable`, …) en lugar de excepciones.
- Cada respuesta se valida con guards de `src/api/guards.ts` antes de usarse.
- URLs por entorno con variables `EXPO_PUBLIC_*` (`src/config/env.ts`, `eas.json`).

**Cambio:** en producción `EXPO_PUBLIC_API_URL` debe empezar con `https://`; si no, la app falla al arrancar con un mensaje claro.

## 4. Theming, UI widgets, inyección de dependencias, rutas, componentes, servicios y repositorios

**Estado:** cumple.

| Tema | Evidencia |
| :-- | :-- |
| Theming | `src/theme/tokens.ts` (colores, tipografía Rethink Sans, radios, espaciado y elevación según DESIGN.md), `src/theme/navigation.ts` |
| Componentes propios | `src/components/ui/` (`Button`, `TextField`, `Card`, `Chip`, `Avatar`, `OptionGroup`, `StateView`, …), `src/components/layout/` (`Screen`, `ErrorStateFor`, `OfflineBanner`) y piezas de dominio (`TaskRow`, `TaskForm`, `SubtaskList`) |
| Rutas | expo-router por archivos en `src/app/`: grupo `(auth)` y grupo `(app)` protegido por `src/app/(app)/_layout.tsx`; rutas dinámicas `[orgSlug]`, `[teamSlug]`, `[taskId]`; modales |
| Servicios | `src/api/*.ts` |
| Repositorios | `src/repositories/workspace-repository.ts` (nuevo) |
| Inyección de dependencias | `AuthProvider` inyecta la sesión por Context; `configureApiClient` inyecta al cliente HTTP cómo obtener el token y qué hacer ante un 401; `configureOfflineCache` inyecta el almacenamiento (SQLite en el teléfono, memoria en pruebas) |

## 5. Código seguro, mecanismos de seguridad y OWASP Mobile Top 10

Equivalente a Firebase login: Cordel no usa Firebase. La autenticación es propia de la API: registro y login con contraseña, token de sesión guardado en base de datos (revocable en el servidor), enviado como Bearer y con límite de intentos de login en Redis.

**Cambios hechos:**

- Token en SecureStore con `keychainAccessible: WHEN_UNLOCKED_THIS_DEVICE_ONLY` (`src/auth/session-storage.ts`): no se lee con el teléfono bloqueado ni pasa a respaldos o a otro dispositivo.
- `android.allowBackup: false` (`app.config.ts`): ni el token ni la caché SQLite salen en un respaldo de Android.
- HTTPS obligatorio en producción (`src/config/env.ts`).
- Caché con alcance por usuario, validada al leer, con caducidad de 7 días y borrada al cerrar sesión o ante un 401.

| OWASP Mobile 2024 | Situación en Cordel |
| :-- | :-- |
| M1 Uso inadecuado de credenciales | No hay secretos en el bundle: las `EXPO_PUBLIC_*` son URLs públicas. El keystore y `credentials.json` están fuera de git. |
| M2 Cadena de suministro | Versiones exactas sin `^` en `apps/mobile/package.json`, `pnpm-lock.yaml` con `--frozen-lockfile`, `allowBuilds` limita qué paquetes ejecutan scripts. |
| M3 Autenticación y autorización | Token revocable en servidor; 401 cierra la sesión local; los permisos se piden a la API (`/effective-role`) en vez de deducirlos en el cliente. |
| M4 Validación de entrada y salida | Validación de formularios en el cliente y guards de tipo en todas las respuestas y en lo leído del disco. |
| M5 Comunicación insegura | HTTPS obligatorio en producción. Pendiente: certificate pinning. |
| M6 Privacidad | Solo se guardan datos de trabajo de la propia cuenta; se borran al cerrar sesión. Sin analítica ni rastreo. |
| M7 Protección del binario | El JS se distribuye como bytecode de Hermes. Pendiente: detección de root/jailbreak. |
| M8 Configuración insegura | `allowBackup=false`, permisos mínimos, identificador distinto para builds de desarrollo (`app.cordel.mobile.dev`). |
| M9 Almacenamiento inseguro | Token en Keychain/Keystore (SecureStore). La caché SQLite no está cifrada: se mitiga con el sandbox de la app, sin respaldos, caducidad y borrado al salir. Opción futura: SQLCipher, que `expo-sqlite` admite con su plugin. |
| M10 Criptografía insuficiente | No hay criptografía propia: TLS del sistema y Keychain/Keystore. |

## 6. Testing: unitarias, de componentes e integración

Equivalente a `flutter_test` / widget tests / integration tests: Jest (`jest-expo`) y `@testing-library/react-native`.

**Estado antes:** no había pruebas ni configuración de pruebas.

**Cambios:** se agregaron `jest`, `jest-expo`, `@testing-library/react-native`, `test-renderer`, `@react-native/jest-preset` y `@types/jest` (versiones exactas), la configuración en `package.json` y `jest.setup.ts`, y los scripts `test`, `test:watch` y `test:coverage`. El `pnpm test` de la raíz ya incluye la app.

| Tipo | Archivos | Qué prueban |
| :-- | :-- | :-- |
| Unitarias | `src/config/__tests__/env.test.ts`, `src/api/__tests__/client.test.ts`, `src/api/__tests__/guards.test.ts`, `src/lib/__tests__/presentation.test.ts`, `src/storage/__tests__/offline-cache.test.ts`, `src/auth/__tests__/session-storage.test.ts`, `src/repositories/__tests__/workspace-repository.test.ts` | Variables de entorno y HTTPS obligatorio, cliente HTTP (Bearer, 401, errores de validación, sin red, respuestas inválidas), guards, utilidades, caché offline por usuario y caducidad, SecureStore, repositorio |
| Hooks | `src/hooks/__tests__/useApiResource.test.tsx` | Caché primero, modo offline, 403 que reemplaza la caché, mutaciones locales |
| Componentes | `src/components/__tests__/Button.test.tsx`, `TaskRow.test.tsx`, `OfflineBanner.test.tsx` | Accesibilidad, estados deshabilitado/cargando, textos según datos |
| Integración | `src/__tests__/integration/auth-flow.test.tsx` | Pantalla de login + AuthProvider + cliente HTTP + SecureStore + caché: validación, credenciales inválidas, login correcto, token enviado y cierre de sesión ante 401 con borrado de caché |

Resultado: 12 suites, 51 pruebas, todas en verde. Cobertura de líneas global: 66 %, con `src/app` excluido.

Pendiente: pruebas de extremo a extremo en dispositivo (Maestro o Detox), que necesitan un emulador.

Cómo correrlas:

```bash
pnpm install
pnpm --filter @cordel/mobile test
pnpm --filter @cordel/mobile test:coverage
```

## 7. Permisos

**Estado antes:** sin lista explícita; Android recibía los permisos por defecto de la plantilla, como `VIBRATE`.

**Cambios en `app.config.ts`:**

- `android.permissions`: solo `INTERNET` y `ACCESS_NETWORK_STATE`.
- `android.blockedPermissions`: cámara, micrófono, ubicación, almacenamiento externo, medios, `SYSTEM_ALERT_WINDOW` y `VIBRATE`, por si alguna dependencia los agrega.
- iOS no declara ninguna descripción de uso (`NS*UsageDescription`) porque la app no usa cámara, fotos, ubicación ni contactos.

Comprobado con `expo prebuild`: el manifiesto solo concede `INTERNET` y `ACCESS_NETWORK_STATE`, y los demás quedan con `tools:node="remove"`.

La app no pide permisos en tiempo de ejecución porque no los necesita. Si en el futuro se agregan adjuntos con la cámara, se pedirán con el flujo de permisos en tiempo de ejecución, justo antes de usarlos.

## 8. Versiones

**Estado antes:** la versión estaba escrita dos veces (`package.json` y `app.config.ts`) y no había estrategia escrita.

**Cambios:**

- `app.config.ts` lee la versión de `package.json` (una sola fuente).
- El número de build lo lleva EAS (`appVersionSource: remote`, `autoIncrement` en `production`).
- `CHANGELOG.md` con formato Keep a Changelog.
- La versión se muestra en login y registro (`src/config/version.ts`).
- Estrategia SemVer, etiquetas `mobile-vX.Y.Z` y pasos de liberación en [versiones-y-liberaciones.md](./versiones-y-liberaciones.md).

**Recomendación:** agregar `"autoIncrement": true` al perfil `preview` de `eas.json` para que cada APK de prueba se pueda instalar encima del anterior. No se cambió ahora para no tocar `eas.json` mientras se genera el APK firmado.

## 9. Liberaciones (APK firmado o App Bundle)

**Estado:** cumple.

- Perfil `preview`: APK firmado con el keystore local `up-keystore.jks`, declarado en `credentials.json` (`credentialsSource: local`). Ambos archivos están en `.gitignore`.
- Perfil `production`: AAB para Google Play, firmado con credenciales administradas por EAS.
- Comandos, comprobación de la firma con `apksigner` y respaldo del keystore en [versiones-y-liberaciones.md](./versiones-y-liberaciones.md).

**Importante:** `expo-sqlite` es un módulo nativo nuevo. El APK que se generó antes de este cambio no lo incluye; hay que compilar un APK nuevo después de `pnpm install` para tener el modo offline.

## 10. Distribución

**Estado:** cumple.

- **SaaS:** EAS internal distribution (`"distribution": "internal"`) da un enlace y un QR por build.
- **GitHub:** el código está en el repo `spricew/cordel`; el APK se puede adjuntar a un Release sobre la etiqueta `mobile-vX.Y.Z`.
- **Carpeta compartida:** el APK descargado de EAS se copia a la carpeta del equipo con su versión en el nombre.
- **Google Play (opcional):** `eas submit --platform android --profile production`.

El detalle está en [versiones-y-liberaciones.md](./versiones-y-liberaciones.md).

---

## Archivos cambiados

Nuevos:

- `src/storage/` (`key-value-store.ts`, `memory-store.ts`, `sqlite-store.ts`, `default-store.ts`, `default-store.native.ts`, `offline-cache.ts`)
- `src/repositories/workspace-repository.ts`
- `src/components/layout/OfflineBanner.tsx`
- `src/config/version.ts`
- Pruebas: `src/**/__tests__/`, `src/test-utils/`, `__mocks__/expo-secure-store.ts`, `jest.setup.ts`
- `CHANGELOG.md`, `docs/auditoria-requisitos.md`, `docs/versiones-y-liberaciones.md`

Modificados:

- `app.config.ts`: versión desde `package.json`, `allowBackup`, permisos, plugin `expo-sqlite`
- `package.json`: `expo-sqlite`, dependencias de pruebas, scripts y configuración de Jest
- `tsconfig.json`: tipos de Jest
- `src/hooks/useApiResource.ts`: caché y estado offline
- `src/auth/AuthProvider.tsx`: alcance y borrado de la caché
- `src/auth/session-storage.ts`: opciones de SecureStore
- `src/config/env.ts`: HTTPS obligatorio en producción
- `src/api/guards.ts`: exporta `isRecord`
- `src/components/auth/AuthShell.tsx`: muestra la versión
- Pantallas de organizaciones, organización, equipo y tarea: usan el repositorio y muestran el aviso offline
- Raíz: `pnpm-lock.yaml` y `pnpm-workspace.yaml` (`@parcel/watcher: false` en `allowBuilds`, lo trae jest-expo)

Sin tocar: `eas.json`, `credentials.json`, `up-keystore.jks`, `.gitignore`.

## Pendientes recomendados

1. `"autoIncrement": true` en el perfil `preview` de `eas.json`.
2. Certificate pinning para la API.
3. Cifrar la caché con SQLCipher si se van a guardar datos más sensibles.
4. Pruebas E2E en emulador con Maestro.
5. Reemplazar los íconos de la plantilla de Expo en `assets/`.
