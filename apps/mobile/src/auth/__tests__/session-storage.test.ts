import * as SecureStore from 'expo-secure-store';

import { user } from '@/test-utils/fixtures';

import { clearSession, loadSession, saveSession } from '../session-storage';

const secureStore = SecureStore as typeof SecureStore & { __reset: () => void };

beforeEach(() => secureStore.__reset());

describe('auth/session-storage', () => {
  const session = { token: 'secreto', expiresAt: '2099-01-01T00:00:00.000Z', user };

  it('guarda la sesión en SecureStore solo para este dispositivo', async () => {
    await saveSession(session);
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
      'cordel.session',
      JSON.stringify(session),
      {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      },
    );
    await expect(loadSession()).resolves.toEqual(session);
  });

  it('descarta y borra una sesión vencida', async () => {
    await saveSession({ ...session, expiresAt: '2000-01-01T00:00:00.000Z' });
    await expect(loadSession()).resolves.toBeNull();
    expect(SecureStore.deleteItemAsync).toHaveBeenCalled();
  });

  it('descarta datos corruptos', async () => {
    await SecureStore.setItemAsync('cordel.session', '{"token":1}');
    await expect(loadSession()).resolves.toBeNull();
  });

  it('borra la sesión', async () => {
    await saveSession(session);
    await clearSession();
    await expect(loadSession()).resolves.toBeNull();
  });
});
