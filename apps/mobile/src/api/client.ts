import { config } from '@/config/env';

export type ApiErrorReason =
  | 'unauthorized'
  | 'forbidden'
  | 'not-found'
  | 'conflict'
  | 'validation'
  | 'rate-limited'
  | 'unavailable'
  | 'invalid-response'
  | 'unknown';

export interface ApiError {
  reason: ApiErrorReason;
  status: number | null;
  /** Mensaje listo para mostrar. Si la API manda uno en español, se usa ese. */
  message: string;
}

export type ApiResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly error: ApiError };

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE';

interface RequestOptions<T> {
  method?: Method;
  body?: unknown;
  /** Valida la forma de la respuesta. Las respuestas 204 no lo necesitan. */
  guard?: (value: unknown) => value is T;
  /** false para rutas públicas (login, registro). */
  auth?: boolean;
}

/*
 * El cliente no conoce el almacenamiento de la sesión: el AuthProvider
 * registra aquí cómo obtener el token y qué hacer cuando la API responde
 * 401 (sesión vencida o revocada).
 */
let getToken: () => string | null = () => null;
let onUnauthorized: () => void = () => undefined;

export function configureApiClient(options: {
  getToken: () => string | null;
  onUnauthorized: () => void;
}): void {
  getToken = options.getToken;
  onUnauthorized = options.onUnauthorized;
}

const FALLBACK_MESSAGES: Record<ApiErrorReason, string> = {
  unauthorized: 'Tu sesión venció. Inicia sesión de nuevo.',
  forbidden: 'No tienes permiso para esta acción.',
  'not-found': 'No encontramos lo que buscabas.',
  conflict: 'Ya existe un registro con esos datos.',
  validation: 'Revisa los datos e inténtalo de nuevo.',
  'rate-limited': 'Demasiados intentos. Espera unos minutos.',
  unavailable: 'No pudimos conectar con Cordel. Revisa tu conexión.',
  'invalid-response': 'La respuesta del servidor no es válida.',
  unknown: 'Ocurrió un error inesperado.',
};

function reasonForStatus(status: number): ApiErrorReason {
  if (status === 400 || status === 422) return 'validation';
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'not-found';
  if (status === 409) return 'conflict';
  if (status === 429) return 'rate-limited';
  if (status >= 500) return 'unavailable';
  return 'unknown';
}

/* El AllExceptionsFilter de la API responde { statusCode, message, ... }.
 * Si message es un arreglo de errores de validación llega serializado. */
function extractMessage(payload: unknown): string | null {
  if (typeof payload !== 'object' || payload === null || !('message' in payload)) return null;
  const { message } = payload as { message: unknown };
  if (typeof message !== 'string' || message.trim() === '') return null;

  if (message.startsWith('[')) {
    try {
      const list: unknown = JSON.parse(message);
      if (Array.isArray(list) && typeof list[0] === 'string') return list[0];
    } catch {
      return message;
    }
  }
  return message;
}

function failure(reason: ApiErrorReason, status: number | null, message?: string | null): ApiError {
  return { reason, status, message: message ?? FALLBACK_MESSAGES[reason] };
}

export function buildUrl(path: string): string {
  return `${config.apiBaseUrl}${path.startsWith('/') ? path : `/${path}`}`;
}

export async function request<T>(path: string, options: RequestOptions<T> = {}): Promise<ApiResult<T>> {
  const { method = 'GET', body, guard, auth = true } = options;
  const headers: Record<string, string> = { Accept: 'application/json' };

  if (body !== undefined) headers['Content-Type'] = 'application/json';

  if (auth) {
    const token = getToken();
    if (token === null) {
      return { ok: false, error: failure('unauthorized', null) };
    }
    headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.requestTimeoutMs);

  let response: Response;
  try {
    response = await fetch(buildUrl(path), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    return { ok: false, error: failure('unavailable', null) };
  } finally {
    clearTimeout(timeout);
  }

  if (response.status === 204) {
    return { ok: true, data: undefined as T };
  }

  let payload: unknown = null;
  const text = await response.text().catch(() => '');
  if (text !== '') {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const reason = reasonForStatus(response.status);
    // Un 401 en una ruta protegida significa que la sesión ya no sirve.
    // En login un 401 es "credenciales inválidas" y no cierra nada.
    if (reason === 'unauthorized' && auth) onUnauthorized();
    return { ok: false, error: failure(reason, response.status, extractMessage(payload)) };
  }

  if (guard !== undefined && !guard(payload)) {
    return { ok: false, error: failure('invalid-response', response.status) };
  }

  return { ok: true, data: payload as T };
}
