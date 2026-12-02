import * as SQLite from 'expo-sqlite';

import type { KeyValueStore, StoredEntry } from './key-value-store';

const DATABASE_NAME = 'cordel-cache.db';

const SCHEMA = `
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS cache_entries (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL,
  saved_at INTEGER NOT NULL
);
`;

interface CacheRow {
  value: string;
  saved_at: number;
}

/*
 * Caché de lectura en SQLite dentro del sandbox de la app. Solo guarda
 * respuestas de la API ya validadas; el token de sesión nunca pasa por
 * aquí (vive en SecureStore). La base se abre la primera vez que se usa.
 */
export function createSqliteStore(): KeyValueStore {
  let database: Promise<SQLite.SQLiteDatabase> | null = null;

  function open(): Promise<SQLite.SQLiteDatabase> {
    database ??= SQLite.openDatabaseAsync(DATABASE_NAME).then(async (db) => {
      await db.execAsync(SCHEMA);
      return db;
    });
    return database;
  }

  return {
    async get(key): Promise<StoredEntry | null> {
      const db = await open();
      const row = await db.getFirstAsync<CacheRow>(
        'SELECT value, saved_at FROM cache_entries WHERE key = ?',
        key,
      );
      return row === null ? null : { value: row.value, savedAt: row.saved_at };
    },
    async set(key, value, savedAt) {
      const db = await open();
      await db.runAsync(
        'INSERT OR REPLACE INTO cache_entries (key, value, saved_at) VALUES (?, ?, ?)',
        key,
        value,
        savedAt,
      );
    },
    async clear() {
      const db = await open();
      await db.runAsync('DELETE FROM cache_entries');
    },
  };
}
