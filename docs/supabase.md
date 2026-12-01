# Conectar la API a Supabase

La API usa Prisma 7 con el adaptador `@prisma/adapter-pg` sobre un pool de `pg`. Supabase es un Postgres administrado, así que no hace falta cambiar el ORM ni el schema: solo las variables de entorno.

## 1. Obtener las cadenas de conexión

En Supabase: **Project Settings > Database > Connection string** (botón **Connect** arriba en el panel).

| Opción en Supabase            | Puerto | Para qué usarla en Cordel                                   |
| :---------------------------- | :----- | :---------------------------------------------------------- |
| Session pooler                | 5432   | `DATABASE_URL` de la API y migraciones. Recomendada.        |
| Transaction pooler            | 6543   | Solo si la API corre en serverless. Exige `DIRECT_URL`.     |
| Direct connection             | 5432   | Solo IPv6 salvo que contrates el add-on IPv4.               |

La API de Cordel es un servidor NestJS que corre siempre (más BullMQ y Redis), así que el **Session pooler** es la opción correcta para todo. Reemplaza `[YOUR-PASSWORD]` por la contraseña de la base que definiste al crear el proyecto (se puede reiniciar en la misma pantalla).

## 2. Configurar las variables

Copia la plantilla y complétala:

```bash
cp apps/api/.env.production.example apps/api/.env.production
```

| Variable               | Valor                                                                 |
| :--------------------- | :-------------------------------------------------------------------- |
| `DATABASE_URL`         | Cadena del Session pooler, **sin** `?sslmode=...`                     |
| `DIRECT_URL`           | La misma cadena con `?sslmode=require` al final                       |
| `DATABASE_SSL`         | `require` (o `verify-full` con el certificado, ver abajo)              |
| `DATABASE_POOL_MAX`    | 5 en el plan gratuito                                                 |
| `REDIS_URL`            | Un Redis gestionado (Upstash, Redis Cloud). Supabase no ofrece Redis. |
| `APP_URL`, `SMTP_*`    | Dominio de la web y proveedor de correo                               |

Por qué el TLS va en `DATABASE_SSL` y no en la URL: `pg` deja que el `sslmode` de la cadena pise la configuración del pool, y desde la versión 8 trata `sslmode=require` como `verify-full`, que falla con el certificado de Supabase si no se le entrega su CA. `DIRECT_URL` sí lleva `sslmode=require` porque la lee la CLI de Prisma, no `pg`.

### Validar el certificado (opcional, recomendado)

1. En **Database Settings > SSL Configuration** descarga el certificado (`prod-ca-2021.crt`).
2. Guárdalo fuera del repo o en una carpeta ignorada, por ejemplo `apps/api/certs/`.
3. Usa `DATABASE_SSL="verify-full"` y `DATABASE_SSL_CA_PATH="./certs/prod-ca-2021.crt"`.

## 3. Crear las tablas en Supabase

Las migraciones de `apps/api/prisma/migrations` se aplican tal cual:

```bash
pnpm --filter @cordel/api db:generate
pnpm --filter @cordel/api db:deploy:prod   # prisma migrate deploy con .env.production
```

Usa siempre `migrate deploy` contra Supabase, nunca `migrate dev`: `dev` necesita una base sombra y puede proponer reiniciar la base. Las migraciones nuevas se crean en local con `db:migrate` y después se aplican a Supabase con `db:deploy:prod`.

El seed (`db:seed`) es solo para desarrollo; no lo corras contra producción.

## 4. Arrancar la API apuntando a Supabase

```bash
pnpm --filter @cordel/api build
pnpm --filter @cordel/api start:prod   # carga .env.production si existe
```

Comprueba la conexión con `GET /api/v1/health`, que responde el estado de la API y de Postgres.

En un hosting (Railway, Render, Fly, etc.) no subas `.env.production`: copia cada variable en su panel. Las variables del sistema tienen prioridad sobre el archivo.

## 5. Probar Supabase desde tu máquina sin tocar el entorno local

`pnpm dev:api` solo lee `apps/api/.env`. Para probar contra Supabase en desarrollo, guarda una copia de tu `.env` y cambia en él `DATABASE_URL`, `DIRECT_URL` y `DATABASE_SSL`. Restaura la copia para volver a la base local. Evita correr `db:migrate` (migrate dev) mientras apunta a Supabase.

## Notas

- Supabase activa por defecto la API REST (PostgREST) sobre el schema `public`. Cordel no la usa y sus tablas quedan expuestas a quien tenga la `anon key` si RLS está desactivado. Como la app solo habla con NestJS, activa RLS en las tablas (sin políticas) o desactiva la Data API en **Project Settings > API**. Prisma se conecta como `postgres`, que no se ve afectado por RLS.
- La API no usa Supabase Auth ni las claves `anon`/`service_role`: la autenticación sigue siendo la de sesiones propia de la API. No hace falta poner esas claves en ningún `.env`.
