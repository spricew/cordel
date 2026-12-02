import { isTaskList } from '@/api/guards';
import { task } from '@/test-utils/fixtures';

import { createMemoryStore } from '../memory-store';
import {
  CACHE_MAX_AGE_MS,
  clearOfflineCache,
  configureOfflineCache,
  readCache,
  setOfflineCacheScope,
  writeCache,
} from '../offline-cache';

beforeEach(() => {
  configureOfflineCache(createMemoryStore());
  setOfflineCacheScope('user-1');
});

describe('storage/offline-cache', () => {
  it('guarda y lee datos validados con su fecha', async () => {
    await writeCache('tasks', [task], 1000);
    await expect(readCache('tasks', isTaskList, 2000)).resolves.toEqual({
      data: [task],
      savedAt: 1000,
    });
  });

  it('separa los datos de cada cuenta', async () => {
    await writeCache('tasks', [task]);
    setOfflineCacheScope('user-2');
    await expect(readCache('tasks', isTaskList)).resolves.toBeNull();
  });

  it('no guarda nada sin sesión', async () => {
    setOfflineCacheScope(null);
    await writeCache('tasks', [task]);
    setOfflineCacheScope('user-1');
    await expect(readCache('tasks', isTaskList)).resolves.toBeNull();
  });

  it('descarta datos con forma inválida o demasiado viejos', async () => {
    await writeCache('tasks', [{ id: 1 }], 0);
    await expect(readCache('tasks', isTaskList, 1)).resolves.toBeNull();

    await writeCache('tasks', [task], 0);
    await expect(readCache('tasks', isTaskList, CACHE_MAX_AGE_MS + 1)).resolves.toBeNull();
  });

  it('borra todo al cerrar sesión', async () => {
    await writeCache('tasks', [task]);
    await clearOfflineCache();
    await expect(readCache('tasks', isTaskList)).resolves.toBeNull();
  });
});
