import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { ApiError, ApiResult } from '@/api/client';
import type { CachePolicy } from '@/repositories/workspace-repository';
import { readCache, writeCache } from '@/storage/offline-cache';

export type ResourceState<T> =
  | { status: 'loading' }
  | { status: 'error'; error: ApiError }
  | { status: 'ready'; data: T };

export interface Resource<T> {
  state: ResourceState<T>;
  /** true mientras se recarga con datos ya en pantalla (pull to refresh). */
  refreshing: boolean;
  refresh: () => Promise<void>;
  /** Reemplaza los datos locales tras una mutación, sin volver a pedirlos. */
  setData: (updater: (current: T) => T) => void;
  /** true cuando la última petición falló por red y se muestran datos guardados. */
  offline: boolean;
  /** Momento de los datos en pantalla cuando vienen de la caché o de antes de perder la red. */
  lastSyncedAt: number | null;
}

/*
 * ViewModel genérico de las pantallas de lectura. Carga el recurso cada
 * vez que la pantalla gana el foco (al volver de crear una tarea la lista
 * ya aparece actualizada). Con una CachePolicy, primero pinta lo último
 * guardado en SQLite y después lo reemplaza con la respuesta de la API;
 * si no hay red, se queda con lo guardado y marca offline.
 */
export function useApiResource<T>(
  loader: () => Promise<ApiResult<T>>,
  cache?: CachePolicy<T>,
): Resource<T> {
  const [state, setState] = useState<ResourceState<T>>({ status: 'loading' });
  const [refreshing, setRefreshing] = useState(false);
  const [offline, setOffline] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const hasData = useRef(false);
  // Solo se escribe en la caché lo que llegó de la API (o lo que se
  // modificó a partir de eso), nunca se reescribe lo leído del disco.
  const fromNetwork = useRef(false);
  // El loader y la política se guardan en refs para que objetos creados
  // en cada render no disparen recargas infinitas.
  const loaderRef = useRef(loader);
  loaderRef.current = loader;
  const cacheRef = useRef(cache);
  cacheRef.current = cache;

  const load = useCallback(async () => {
    const policy = cacheRef.current;

    if (!hasData.current && policy !== undefined) {
      const cached = await readCache(policy.key, policy.guard);
      if (cached !== null && !hasData.current) {
        hasData.current = true;
        fromNetwork.current = false;
        setLastSyncedAt(cached.savedAt);
        setState({ status: 'ready', data: cached.data });
      }
    }

    const result = await loaderRef.current();
    if (result.ok) {
      hasData.current = true;
      fromNetwork.current = true;
      setOffline(false);
      setLastSyncedAt(Date.now());
      setState({ status: 'ready', data: result.data });
    } else if (!hasData.current || result.error.reason !== 'unavailable') {
      setOffline(false);
      setState({ status: 'error', error: result.error });
    } else {
      setOffline(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  useEffect(() => {
    const policy = cacheRef.current;
    if (policy !== undefined && state.status === 'ready' && fromNetwork.current) {
      void writeCache(policy.key, state.data);
    }
  }, [state]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const setData = useCallback((updater: (current: T) => T) => {
    setState((current) =>
      current.status === 'ready' ? { status: 'ready', data: updater(current.data) } : current,
    );
  }, []);

  return { state, refreshing, refresh, setData, offline, lastSyncedAt };
}
