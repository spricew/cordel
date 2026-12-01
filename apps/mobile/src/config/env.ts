export type AppEnv = 'development' | 'production';

export interface AppConfig {
  appEnv: AppEnv;
  /** URL base de la API incluyendo el prefijo global, sin barra final. */
  apiBaseUrl: string;
  /** URL del sitio web, sin barra final. Opcional: solo se usa como
   * ejemplo en la pantalla de invitaciones. */
  webUrl: string | null;
  requestTimeoutMs: number;
}

const DEFAULT_API_PREFIX = '/api/v1';
const DEFAULT_TIMEOUT_MS = 10_000;

function trimTrailingSlash(value: string): string {
  return value.replace(/\/+$/, '');
}

function normalizePrefix(value: string): string {
  const trimmed = trimTrailingSlash(value.trim());
  if (trimmed === '') return '';
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

function requireUrl(name: string, value: string | undefined): string {
  if (value === undefined || value.trim() === '') {
    throw new Error(`Falta configurar ${name}. Revisa apps/mobile/.env.example.`);
  }

  const trimmed = trimTrailingSlash(value.trim());
  if (!/^https?:\/\/[^\s]+$/.test(trimmed)) {
    throw new Error(`${name} debe ser una URL http(s) válida. Valor recibido: "${value}".`);
  }

  return trimmed;
}

function parseTimeout(value: string | undefined): number {
  if (value === undefined || value.trim() === '') return DEFAULT_TIMEOUT_MS;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_TIMEOUT_MS;
}

/*
 * Expo solo sustituye las variables EXPO_PUBLIC_* cuando se leen con
 * acceso estático (process.env.EXPO_PUBLIC_X). Por eso no se iteran ni
 * se leen con claves dinámicas.
 */
function loadConfig(): AppConfig {
  const appEnv: AppEnv = process.env.EXPO_PUBLIC_APP_ENV === 'production' ? 'production' : 'development';
  const apiUrl = requireUrl('EXPO_PUBLIC_API_URL', process.env.EXPO_PUBLIC_API_URL);

  // En producción el token viaja en cada petición: sin TLS quedaría expuesto.
  if (appEnv === 'production' && !apiUrl.startsWith('https://')) {
    throw new Error('En producción EXPO_PUBLIC_API_URL debe usar https://.');
  }

  const prefix = normalizePrefix(process.env.EXPO_PUBLIC_API_PREFIX ?? DEFAULT_API_PREFIX);

  return {
    appEnv,
    apiBaseUrl: `${apiUrl}${prefix}`,
    webUrl:
      process.env.EXPO_PUBLIC_WEB_URL === undefined || process.env.EXPO_PUBLIC_WEB_URL.trim() === ''
        ? null
        : requireUrl('EXPO_PUBLIC_WEB_URL', process.env.EXPO_PUBLIC_WEB_URL),
    requestTimeoutMs: parseTimeout(process.env.EXPO_PUBLIC_API_TIMEOUT_MS),
  };
}

export const config: AppConfig = loadConfig();
