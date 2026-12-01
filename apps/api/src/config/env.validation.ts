import { z } from 'zod';

// Valida las variables de entorno al arrancar (ver .env.example).
// Se enchufa en `ConfigModule.forRoot({ validationSchema: envSchema })`
// (ver Fase C, registro en app.module.ts). Si algo no cuadra, Nest no
// arranca: fallar al inicio es mejor que fallar con datos a medias.
// * Todo llega como string desde process.env, por eso los números usan coerce.
export const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3001),
  // Supabase muestra sus cadenas como postgresql:// o postgres://; ambas valen.
  DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//),
  // Conexión directa (sin pooler) que usa la CLI de Prisma para migrar.
  // Solo hace falta si DATABASE_URL apunta al pooler en modo transacción.
  DIRECT_URL: z
    .string()
    .regex(/^postgres(ql)?:\/\//)
    .optional(),
  SHADOW_DATABASE_URL: z
    .string()
    .regex(/^postgres(ql)?:\/\//)
    .optional(),
  // TLS hacia Postgres. Supabase lo exige: `require` cifra sin validar el
  // certificado y `verify-full` además lo valida con DATABASE_SSL_CA_PATH.
  DATABASE_SSL: z.enum(['disable', 'require', 'verify-full']).default('disable'),
  DATABASE_SSL_CA_PATH: z.string().min(1).optional(),
  // Conexiones máximas del pool de `pg`. En Supabase el pooler en modo
  // sesión tiene un límite por plan; mantenerlo bajo evita agotarlo.
  DATABASE_POOL_MAX: z.coerce.number().int().positive().default(10),
  FREE_MAX_ORGANIZATIONS_PER_USER: z.coerce.number().int().positive().default(3),
  FREE_MAX_MEMBERS_PER_ORGANIZATION: z.coerce.number().int().positive().default(10),
  // URL pública del frontend: se usa para armar los enlaces profundos
  // de invitación que viajan en el correo.
  APP_URL: z.string().url().default('http://localhost:3000'),
  // Redis para BullMQ (colas de trabajos) y rate limiting. Sin Redis
  // la API no arranca — es infraestructura base, no opcional.
  // rediss:// es Redis con TLS (Upstash, Redis Cloud y similares).
  REDIS_URL: z
    .string()
    .regex(/^rediss?:\/\//)
    .default('redis://127.0.0.1:6379'),
  // SMTP para emails reales. Si falta SMTP_HOST se usa el modo
  // desarrollo: los emails se escriben como .txt en storage/emails.
  SMTP_HOST: z.string().min(1).optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().min(1).optional(),
  SMTP_PASS: z.string().min(1).optional(),
  SMTP_FROM: z.string().min(3).optional(),
  SEED_PASSWORD: z.string().min(8).optional(),
});

export type Env = z.infer<typeof envSchema>;
