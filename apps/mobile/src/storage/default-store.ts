import type { KeyValueStore } from './key-value-store';
import { createMemoryStore } from './memory-store';

/* Web no usa SQLite (necesitaría WebAssembly y cabeceras COOP/COEP solo
 * para desarrollo). Metro toma default-store.native.ts en iOS y Android. */
export function createDefaultStore(): KeyValueStore {
  return createMemoryStore();
}
