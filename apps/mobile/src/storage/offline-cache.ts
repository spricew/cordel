import { createDefaultStore } from './default-store';
import type { KeyValueStore } from './key-value-store';

/** Pasado este tiempo una entrada se ignora: mejor un error claro que datos muy viejos. */
export const CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export interface CachedValue<T> {
  data: T;
  savedAt: number;
}

/*
 * Caché offline de solo lectura. Las claves se guardan con el id de la
 * persona que inició sesión, así que dos cuentas en el mismo teléfono no
 * comparten datos. AuthProvider fija el alcance al iniciar sesión y borra
 * todo al cerrarla o cuando la API responde 401.
 */
let store: KeyValueStore | null = null;
let scope: string | null = null;

function currentStore(): KeyValueStore {
  store ??= createDefaultStore();
  return store;
}

/** Inyecta el almacenamiento. Las pruebas usan createMemoryStore(). */
export function configureOfflineCache(next: KeyValueStore): void {
  store = next;
}

export function setOfflineCacheScope(userId: string | null): void {
  scope = userId;
}

function scopedKey(key: string): string | null {
  return scope === null ? null : `${scope}:${key}`;
}

export async function readCache<T>(
  key: string,
  guard: (value: unknown) => value is T,
  now: number = Date.now(),
): Promise<CachedValue<T> | null> {
  const fullKey = scopedKey(key);
  if (fullKey === null) return null;

  try {
    const entry = await currentStore().get(fullKey);
    if (entry === null || now - entry.savedAt > CACHE_MAX_AGE_MS) return null;

    // Lo que está en disco se valida igual que una respuesta de la API.
    const parsed: unknown = JSON.parse(entry.value);
    return guard(parsed) ? { data: parsed, savedAt: entry.savedAt } : null;
  } catch {
    return null;
  }
}

export async function writeCache(
  key: string,
  data: unknown,
  now: number = Date.now(),
): Promise<void> {
  const fullKey = scopedKey(key);
  if (fullKey === null) return;

  try {
    await currentStore().set(fullKey, JSON.stringify(data), now);
  } catch {
    // La caché es una mejora: si falla, la app sigue funcionando en línea.
  }
}

export async function clearOfflineCache(): Promise<void> {
  try {
    await currentStore().clear();
  } catch {
    // Igual que en clearSession: los datos ya no se muestran en memoria.
  }
}
