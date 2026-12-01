# Versiones, liberaciones y distribución de la app móvil

## Versiones

La app tiene dos números distintos:

| Número | Dónde vive | Quién lo cambia | Ejemplo |
| :-- | :-- | :-- | :-- |
| Versión visible (`version`) | `apps/mobile/package.json` | La persona que libera, a mano | `0.2.0` |
| Número de build (`versionCode` en Android, `buildNumber` en iOS) | Servidores de EAS (`"appVersionSource": "remote"` en `eas.json`) | EAS, automáticamente | `7` |

`app.config.ts` lee la versión de `package.json`, así que hay una sola fuente. La app la muestra en las pantallas de login y registro.

### Reglas (SemVer)

- **MAJOR** (`1.0.0`): cambio que rompe compatibilidad, por ejemplo la app deja de funcionar con una versión anterior de la API.
- **MINOR** (`0.2.0`): funcionalidad nueva compatible (pantalla nueva, modo offline).
- **PATCH** (`0.1.1`): corrección de errores sin funcionalidad nueva.
- Mientras la versión empiece con `0.`, la app se considera en desarrollo.

### Pasos para una versión nueva

```bash
cd apps/mobile
pnpm version minor --no-git-tag-version   # o patch / major
# mover las entradas de "Sin publicar" a la versión nueva en CHANGELOG.md
git commit -am "chore(mobile): release 0.2.0"
git tag mobile-v0.2.0
```

El prefijo `mobile-v` evita choques con etiquetas de la API o la web en el monorepo.

`versionCode` debe subir en cada APK o AAB que se instale encima de otro. El perfil `production` ya tiene `"autoIncrement": true`. El perfil `preview` no lo tiene: si se instalan dos APK de `preview` seguidos con el mismo `versionCode`, Android rechaza la actualización y hay que desinstalar antes. Se recomienda agregar `"autoIncrement": true` también a `preview` cuando termine el build de firma en curso.

## Liberaciones (APK firmado y App Bundle)

| Perfil EAS | Artefacto | Firma | Uso |
| :-- | :-- | :-- | :-- |
| `preview` | APK (`"buildType": "apk"`) | Keystore local `apps/mobile/up-keystore.jks`, declarado en `apps/mobile/credentials.json` (`"credentialsSource": "local"`) | Instalar directo en teléfonos de prueba |
| `production` | AAB (formato por defecto) | Credenciales administradas por EAS | Subir a Google Play |

`up-keystore.jks` y `credentials.json` están en `.gitignore` y nunca se suben al repositorio. Guarda una copia del keystore y sus contraseñas fuera del repo (gestor de contraseñas o almacenamiento cifrado): sin ese archivo no se pueden publicar actualizaciones firmadas con la misma clave.

Comandos (desde `apps/mobile`):

```bash
eas build --platform android --profile preview      # APK firmado
eas build --platform android --profile production   # AAB para Google Play
```

Antes de compilar:

1. `pnpm install` en la raíz y commit de `pnpm-lock.yaml` (EAS instala con `--frozen-lockfile`).
2. `pnpm --filter @cordel/mobile typecheck` y `pnpm --filter @cordel/mobile test` en verde.
3. Versión y `CHANGELOG.md` actualizados.

Para revisar la firma de un APK descargado:

```bash
apksigner verify --print-certs cordel.apk
```

## Distribución

| Canal | Qué se distribuye | Cómo |
| :-- | :-- | :-- |
| EAS (SaaS) | APK de `preview` | `"distribution": "internal"`: EAS da un enlace y un QR para descargarlo |
| Repositorio de GitHub | Código fuente y, opcionalmente, el APK | `github.com/spricew/cordel`. El APK se puede adjuntar a un GitHub Release creado sobre la etiqueta `mobile-vX.Y.Z` |
| Carpeta compartida | APK | Copiar el `.apk` descargado de EAS a la carpeta compartida del equipo (Drive, OneDrive) junto con el número de versión |
| Google Play | AAB de `production` | `eas submit --platform android --profile production` (requiere cuenta de desarrollador) |

El APK no se versiona en git: `*.apk` está en `.gitignore`.
