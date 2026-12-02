import type { KeyValueStore } from './key-value-store';
import { createSqliteStore } from './sqlite-store';

export function createDefaultStore(): KeyValueStore {
  return createSqliteStore();
}
