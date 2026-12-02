import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type { StoredSession } from '@/api/auth';
import { isStoredSession } from '@/api/guards';

const SESSION_KEY = 'cordel.session';

/* El token solo se puede leer con el teléfono desbloqueado y no viaja en
 * respaldos de iCloud ni se restaura en otro dispositivo. */
const SECURE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

/*
 * En iOS y Android el token vive en el llavero del sistema (SecureStore).
 * En web, que solo se usa para desarrollo, no hay SecureStore y se usa
 * localStorage.
 */
async function readRaw(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return globalThis.localStorage?.getItem(SESSION_KEY) ?? null;
  }
  return SecureStore.getItemAsync(SESSION_KEY, SECURE_OPTIONS);
}

async function writeRaw(value: string): Promise<void> {
  if (Platform.OS === 'web') {
    globalThis.localStorage?.setItem(SESSION_KEY, value);
    return;
  }
  await SecureStore.setItemAsync(SESSION_KEY, value, SECURE_OPTIONS);
}

async function deleteRaw(): Promise<void> {
  if (Platform.OS === 'web') {
    globalThis.localStorage?.removeItem(SESSION_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(SESSION_KEY, SECURE_OPTIONS);
}

export async function loadSession(): Promise<StoredSession | null> {
  try {
    const raw = await readRaw();
    if (raw === null) return null;

    const parsed: unknown = JSON.parse(raw);
    if (!isStoredSession(parsed)) {
      await deleteRaw();
      return null;
    }

    if (new Date(parsed.expiresAt).getTime() <= Date.now()) {
      await deleteRaw();
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export async function saveSession(session: StoredSession): Promise<void> {
  await writeRaw(JSON.stringify(session));
}

export async function clearSession(): Promise<void> {
  try {
    await deleteRaw();
  } catch {
    // Si el almacenamiento falla al borrar, la sesión ya se descartó en memoria.
  }
}
