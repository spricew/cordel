'use server';

import { authFetch } from '@/lib/api';
import { getNotificationFeed, type NotificationFeed } from '@/lib/notifications/get-notifications';
import type { MutationResult } from '@/types';

export type FetchNotificationsResult =
  | { readonly ok: true; readonly feed: NotificationFeed }
  | { readonly ok: false; readonly message: string };

function feedFailureMessage(reason: string): string {
  if (reason === 'unauthorized') return 'Tu sesión expiró. Vuelve a iniciar sesión.';
  if (reason === 'invalid-response') return 'La respuesta de la bandeja no fue válida.';
  return 'No pudimos cargar las notificaciones. Intenta de nuevo.';
}

/** Vuelve a leer la bandeja al abrir el panel para no mostrar datos viejos. */
export async function fetchNotificationsAction(): Promise<FetchNotificationsResult> {
  try {
    const result = await getNotificationFeed();

    if (!result.ok) {
      return { ok: false, message: feedFailureMessage(result.reason) };
    }

    return { ok: true, feed: result.feed };
  } catch {
    return { ok: false, message: 'No pudimos cargar las notificaciones. Intenta de nuevo.' };
  }
}

export async function markNotificationReadAction(notificationId: string): Promise<MutationResult> {
  if (notificationId.length === 0) {
    return { ok: false, message: 'No pudimos identificar la notificación.' };
  }

  try {
    const result = await authFetch(
      `/api/v1/me/notifications/${encodeURIComponent(notificationId)}/read`,
      { method: 'PATCH' },
    );

    if (!result.ok) {
      return {
        ok: false,
        message:
          result.reason === 'no-session'
            ? 'Tu sesión expiró. Vuelve a iniciar sesión.'
            : 'No pudimos conectar con el servidor. Intenta de nuevo.',
      };
    }

    if (!result.response.ok) {
      return { ok: false, message: 'No pudimos marcar la notificación como leída.' };
    }
  } catch {
    return { ok: false, message: 'No pudimos preparar la solicitud. Intenta de nuevo.' };
  }

  return { ok: true };
}

export async function markAllNotificationsReadAction(): Promise<MutationResult> {
  try {
    const result = await authFetch('/api/v1/me/notifications/read-all', { method: 'PATCH' });

    if (!result.ok) {
      return {
        ok: false,
        message:
          result.reason === 'no-session'
            ? 'Tu sesión expiró. Vuelve a iniciar sesión.'
            : 'No pudimos conectar con el servidor. Intenta de nuevo.',
      };
    }

    if (!result.response.ok) {
      return { ok: false, message: 'No pudimos marcar las notificaciones como leídas.' };
    }
  } catch {
    return { ok: false, message: 'No pudimos preparar la solicitud. Intenta de nuevo.' };
  }

  return { ok: true };
}
