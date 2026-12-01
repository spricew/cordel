import { act, renderHook, waitFor } from '@testing-library/react-native';

import type { ApiResult } from '@/api/client';
import { isTaskList } from '@/api/guards';
import { createMemoryStore } from '@/storage/memory-store';
import {
  configureOfflineCache,
  readCache,
  setOfflineCacheScope,
  writeCache,
} from '@/storage/offline-cache';
import { task } from '@/test-utils/fixtures';
import type { Task } from '@cordel/types';

import { useApiResource } from '../useApiResource';

// Fuera de un navegador, useFocusEffect se comporta como un efecto al montar.
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return { useFocusEffect: (effect: () => void) => useEffect(effect, [effect]) };
});

const policy = { key: 'tasks', guard: isTaskList };
const offline: ApiResult<Task[]> = {
  ok: false,
  error: { reason: 'unavailable', status: null, message: 'Sin red' },
};

beforeEach(() => {
  configureOfflineCache(createMemoryStore());
  setOfflineCacheScope('user-1');
});

describe('useApiResource', () => {
  it('carga desde la API y guarda en la caché', async () => {
    const loader = jest.fn(() => Promise.resolve<ApiResult<Task[]>>({ ok: true, data: [task] }));
    const { result } = await renderHook(() => useApiResource(loader, policy));

    await waitFor(() => expect(result.current.state).toEqual({ status: 'ready', data: [task] }));
    expect(result.current.offline).toBe(false);
    await waitFor(async () => expect(await readCache('tasks', isTaskList)).not.toBeNull());
  });

  it('sin red muestra lo guardado y marca offline', async () => {
    const savedAt = Date.now() - 60_000;
    await writeCache('tasks', [task], savedAt);
    const loader = jest.fn(() => Promise.resolve(offline));

    const { result } = await renderHook(() => useApiResource(loader, policy));

    await waitFor(() => expect(result.current.offline).toBe(true));
    expect(result.current.state).toEqual({ status: 'ready', data: [task] });
    expect(result.current.lastSyncedAt).toBe(savedAt);
  });

  it('sin red y sin caché muestra el error', async () => {
    const { result } = await renderHook(() =>
      useApiResource(() => Promise.resolve(offline), policy),
    );
    await waitFor(() => expect(result.current.state.status).toBe('error'));
  });

  it('un 403 reemplaza los datos guardados (no se muestran datos sin permiso)', async () => {
    await writeCache('tasks', [task]);
    const forbidden: ApiResult<Task[]> = {
      ok: false,
      error: { reason: 'forbidden', status: 403, message: 'Sin acceso' },
    };
    const { result } = await renderHook(() =>
      useApiResource(() => Promise.resolve(forbidden), policy),
    );
    await waitFor(() => expect(result.current.state.status).toBe('error'));
  });

  it('setData actualiza los datos tras una mutación', async () => {
    const { result } = await renderHook(() =>
      useApiResource(() => Promise.resolve<ApiResult<Task[]>>({ ok: true, data: [task] })),
    );
    await waitFor(() => expect(result.current.state.status).toBe('ready'));

    await act(() =>
      result.current.setData((tasks) => tasks.map((item) => ({ ...item, status: 'DONE' }))),
    );

    expect(result.current.state).toEqual({ status: 'ready', data: [{ ...task, status: 'DONE' }] });
  });
});
