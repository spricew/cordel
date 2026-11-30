import { authFetch } from '@/lib/api';

export type FetchJsonFailureReason =
  'unauthorized' | 'not-found' | 'forbidden' | 'unavailable' | 'invalid-response';

export type FetchJsonResult<T> =
  | { readonly ok: true; readonly data: T }
  | { readonly ok: false; readonly reason: FetchJsonFailureReason };

/**
 * GET tipado contra la API interna. Traduce los estados HTTP a un
 * resultado discriminado y valida la forma con un guard explícito:
 * el frontend nunca confía en la respuesta sin comprobarla.
 */
export async function fetchTyped<T>(
  path: string,
  guard: (value: unknown) => value is T,
): Promise<FetchJsonResult<T>> {
  const result = await authFetch(path);

  if (!result.ok) {
    return {
      ok: false,
      reason: result.reason === 'no-session' ? 'unauthorized' : 'unavailable',
    };
  }

  if (result.response.status === 401) {
    return { ok: false, reason: 'unauthorized' };
  }

  if (result.response.status === 403) {
    return { ok: false, reason: 'forbidden' };
  }

  if (result.response.status === 404) {
    return { ok: false, reason: 'not-found' };
  }

  if (!result.response.ok) {
    return { ok: false, reason: 'unavailable' };
  }

  let payload: unknown;

  try {
    payload = await result.response.json();
  } catch {
    return { ok: false, reason: 'invalid-response' };
  }

  if (!guard(payload)) {
    return { ok: false, reason: 'invalid-response' };
  }

  return { ok: true, data: payload };
}
