import type { ApiResult } from '@/api/client';

type Unwrapped<T extends readonly ApiResult<unknown>[]> = {
  [K in keyof T]: T[K] extends ApiResult<infer U> ? U : never;
};

/* Une varias peticiones paralelas en un solo resultado: el primer
 * error gana, igual que Promise.all pero sin lanzar excepciones. */
export async function combine<T extends readonly ApiResult<unknown>[]>(
  pending: readonly [...{ [K in keyof T]: Promise<T[K]> }],
): Promise<ApiResult<Unwrapped<T>>> {
  const results = (await Promise.all(pending)) as unknown as T;
  for (const result of results) {
    if (!result.ok) return { ok: false, error: result.error };
  }
  return {
    ok: true,
    data: results.map((result) => (result.ok ? result.data : null)) as Unwrapped<T>,
  };
}
