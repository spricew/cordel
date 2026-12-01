import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import type { ApiError, ApiResult } from '@/api/client';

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
}

/*
 * Carga un recurso cada vez que la pantalla gana el foco: al volver de
 * crear una tarea o una organización la lista ya aparece actualizada.
 */
export function useApiResource<T>(loader: () => Promise<ApiResult<T>>): Resource<T> {
  const [state, setState] = useState<ResourceState<T>>({ status: 'loading' });
  const [refreshing, setRefreshing] = useState(false);
  const hasData = useRef(false);
  // El loader se guarda en una ref para que una función creada en cada
  // render no dispare recargas infinitas.
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  const load = useCallback(async () => {
    const result = await loaderRef.current();
    if (result.ok) {
      hasData.current = true;
      setState({ status: 'ready', data: result.data });
    } else if (!hasData.current || result.error.reason !== 'unavailable') {
      setState({ status: 'error', error: result.error });
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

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

  return { state, refreshing, refresh, setData };
}
