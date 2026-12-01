/* Contrato del almacenamiento local de la caché offline. La app solo
 * depende de esta interfaz: en el dispositivo se usa SQLite y en pruebas
 * o en web una implementación en memoria. */
export interface StoredEntry {
  value: string;
  /** Momento en que se guardó, en milisegundos desde epoch. */
  savedAt: number;
}

export interface KeyValueStore {
  get(key: string): Promise<StoredEntry | null>;
  set(key: string, value: string, savedAt: number): Promise<void>;
  clear(): Promise<void>;
}
