import type { Notification } from '@cordel/types';

import { isNotificationList, isUnreadCount } from '@/lib/api-guards';
import { fetchTyped, type FetchJsonFailureReason } from '@/lib/api-json';

export interface NotificationFeed {
  notifications: Notification[];
  unreadCount: number;
}

export type NotificationFeedResult =
  | { readonly ok: true; readonly feed: NotificationFeed }
  | { readonly ok: false; readonly reason: FetchJsonFailureReason };

/**
 * Carga la bandeja y el contador en paralelo. Si el contador falla pero
 * el listado llega, se usa el número de no leídas del propio listado
 * para no dejar la campanita sin badge por un fallo secundario.
 */
export async function getNotificationFeed(): Promise<NotificationFeedResult> {
  const [listResult, countResult] = await Promise.all([
    fetchTyped('/api/v1/me/notifications', isNotificationList),
    fetchTyped('/api/v1/me/notifications/unread-count', isUnreadCount),
  ]);

  if (!listResult.ok) {
    return { ok: false, reason: listResult.reason };
  }

  const unreadCount = countResult.ok
    ? countResult.data.count
    : listResult.data.filter((notification) => notification.readAt === null).length;

  return { ok: true, feed: { notifications: listResult.data, unreadCount } };
}
