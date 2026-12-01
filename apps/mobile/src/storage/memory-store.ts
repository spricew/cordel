import type { KeyValueStore, StoredEntry } from './key-value-store';

/* Implementación en memoria: se pierde al cerrar la app. La usan las
 * pruebas y la versión web, que solo sirve para desarrollo. */
export function createMemoryStore(): KeyValueStore {
  const entries = new Map<string, StoredEntry>();

  return {
    get: (key) => Promise.resolve(entries.get(key) ?? null),
    set: (key, value, savedAt) => {
      entries.set(key, { value, savedAt });
      return Promise.resolve();
    },
    clear: () => {
      entries.clear();
      return Promise.resolve();
    },
  };
}
