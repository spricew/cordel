# Changelog de @cordel/mobile

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y versiones [SemVer](https://semver.org/lang/es/). La estrategia completa está en [docs/versiones-y-liberaciones.md](./docs/versiones-y-liberaciones.md).

## [Sin publicar]

### Agregado

- Caché offline en SQLite (`expo-sqlite`): organizaciones, organización, equipo y tarea se pueden consultar sin red con un aviso de "Sin conexión".
- Repositorio `src/repositories/workspace-repository.ts` que separa la composición de datos de las pantallas.
- Pruebas con Jest y Testing Library: unitarias, de componentes y de integración (`pnpm --filter @cordel/mobile test`).
- Versión visible en las pantallas de acceso.

### Seguridad

- El token en SecureStore usa `WHEN_UNLOCKED_THIS_DEVICE_ONLY`.
- `android:allowBackup="false"` y permisos de Android reducidos a `INTERNET` y `ACCESS_NETWORK_STATE`.
- En producción la URL de la API debe usar `https://`.
- La caché offline se borra al cerrar sesión o cuando la API responde 401.

## [0.1.0] - 2026-12-01

### Agregado

- Primera versión: registro, inicio de sesión, organizaciones, equipos, tareas y subtareas contra la API NestJS.
