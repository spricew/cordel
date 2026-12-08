'use client';

import { IconBell, IconBellOff, IconChecks } from '@tabler/icons-react';
import type { Notification } from '@cordel/types';
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';

import {
  fetchNotificationsAction,
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from '@/actions/notificationActions';
import {
  formatNotificationDate,
  formatNotificationFullDate,
  formatNotificationRelativeDate,
  presentationFor,
} from '@/lib/notifications/presentation';

type NotificationBellProps = {
  initialNotifications: Notification[];
  initialUnreadCount: number;
};

export function NotificationBell({
  initialNotifications,
  initialUnreadCount,
}: NotificationBellProps) {
  const [notifications, setNotifications] = useState(initialNotifications);
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const bellRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  const openPanel = useCallback(async () => {
    setIsOpen(true);
    setIsLoading(true);
    setErrorMessage(null);

    const result = await fetchNotificationsAction();

    if (result.ok) {
      setNotifications(result.feed.notifications);
      setUnreadCount(result.feed.unreadCount);
    } else {
      setErrorMessage(result.message);
    }

    setIsLoading(false);
  }, []);

  function handleToggle() {
    if (isOpen) {
      setIsOpen(false);
      return;
    }

    void openPanel();
  }

  useEffect(() => {
    if (!isOpen) return;

    function handlePointerDown(event: PointerEvent) {
      if (containerRef.current?.contains(event.target as Node) !== true) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false);
        bellRef.current?.focus();
      }
    }

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  async function handleMarkRead(notification: Notification) {
    if (notification.readAt !== null) return;

    const readAt = new Date().toISOString();

    setNotifications((current) =>
      current.map((item) => (item.id === notification.id ? { ...item, readAt } : item)),
    );
    setUnreadCount((current) => Math.max(0, current - 1));
    setErrorMessage(null);

    const result = await markNotificationReadAction(notification.id);

    if (!result.ok) {
      setNotifications((current) =>
        current.map((item) =>
          item.id === notification.id ? { ...item, readAt: notification.readAt } : item,
        ),
      );
      setUnreadCount((current) => current + 1);
      setErrorMessage(result.message ?? 'No pudimos marcar la notificación como leída.');
    }
  }

  async function handleMarkAllRead() {
    if (unreadCount === 0 || isMarkingAll) return;

    const previousNotifications = notifications;
    const previousUnreadCount = unreadCount;
    const readAt = new Date().toISOString();

    setNotifications((current) =>
      current.map((item) => (item.readAt === null ? { ...item, readAt } : item)),
    );
    setUnreadCount(0);
    setIsMarkingAll(true);
    setErrorMessage(null);

    const result = await markAllNotificationsReadAction();

    if (!result.ok) {
      setNotifications(previousNotifications);
      setUnreadCount(previousUnreadCount);
      setErrorMessage(result.message ?? 'No pudimos marcar las notificaciones como leídas.');
    }

    setIsMarkingAll(false);
  }

  const badgeLabel = unreadCount > 9 ? '9+' : String(unreadCount);
  const bellLabel =
    unreadCount === 0 ? 'Notificaciones' : `Notificaciones, ${unreadCount} sin leer`;

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={bellRef}
        type="button"
        onClick={handleToggle}
        aria-label={bellLabel}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={panelId}
        className={[
          'relative grid size-10 cursor-pointer place-items-center rounded-full text-on-surface-variant transition-colors duration-150 ease-out',
          'hover:bg-hover-muted hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action',
          isOpen ? 'bg-hover-muted text-primary' : '',
        ].join(' ')}
      >
        <IconBell aria-hidden="true" className="size-5" stroke={1.75} />
        {unreadCount > 0 ? (
          <span
            aria-hidden="true"
            className="absolute -right-0.5 -top-0.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-secondary px-1 text-[0.625rem] font-semibold leading-none tabular-nums text-on-secondary"
          >
            {badgeLabel}
          </span>
        ) : null}
      </button>

      {isOpen ? (
        <div
          id={panelId}
          role="dialog"
          aria-label="Notificaciones"
          aria-busy={isLoading}
          className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-lg border border-border bg-panel shadow-level-3"
        >
          <header className="flex items-start justify-between gap-3 border-b border-border-subtle px-4 py-3">
            <div className="min-w-0">
              <h2 className="text-label-md font-semibold text-primary">Notificaciones</h2>
              <p aria-live="polite" className="text-data-sm text-muted">
                {unreadCount === 0 ? 'Todo al día' : `${unreadCount} sin leer`}
              </p>
            </div>
            <button
              type="button"
              onClick={handleMarkAllRead}
              disabled={unreadCount === 0 || isMarkingAll}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1.5 text-label-md text-action transition-colors duration-150 ease-out hover:bg-hover-muted disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
            >
              <IconChecks aria-hidden="true" className="size-4" stroke={1.75} />
              Marcar todas
            </button>
          </header>

          <div className="max-h-[min(26rem,60dvh)] overflow-y-auto scrollbar-calm">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
                <span
                  aria-hidden="true"
                  className="grid size-12 place-items-center rounded-full bg-surface-container-high text-muted"
                >
                  <IconBellOff className="size-5" stroke={1.5} />
                </span>
                <div className="flex flex-col gap-1">
                  <p className="text-label-md font-medium text-primary">Estás al día</p>
                  <p className="text-body-sm text-muted">
                    Aquí aparecerán las tareas y avisos que te involucren.
                  </p>
                </div>
              </div>
            ) : (
              <ul className="divide-y divide-border-subtle">
                {notifications.map((notification) => {
                  const presentation = presentationFor(notification.type);
                  const Icon = presentation.icon;
                  const isUnread = notification.readAt === null;

                  const inner = (
                    <>
                      <span
                        aria-hidden="true"
                        className={[
                          'grid size-9 shrink-0 place-items-center rounded-full',
                          presentation.iconClassName,
                        ].join(' ')}
                      >
                        <Icon className="size-4.5" stroke={1.75} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start justify-between gap-2">
                          <span
                            className={[
                              'block text-label-md',
                              isUnread
                                ? 'font-semibold text-primary'
                                : 'font-medium text-on-surface-variant',
                            ].join(' ')}
                          >
                            {notification.title}
                          </span>
                          {isUnread ? (
                            <span
                              aria-hidden="true"
                              className="mt-1.5 size-2 shrink-0 rounded-full bg-secondary"
                            />
                          ) : null}
                        </span>
                        <span className="mt-0.5 block text-body-sm text-muted">
                          {notification.body}
                        </span>
                        <span className="mt-1 flex items-center gap-1.5 text-data-sm text-text-subtle">
                          <NotificationTime value={notification.createdAt} />
                          <span aria-hidden="true">·</span>
                          <span>{presentation.label}</span>
                        </span>
                      </span>
                    </>
                  );

                  return (
                    <li key={notification.id}>
                      {isUnread ? (
                        <button
                          type="button"
                          onClick={() => void handleMarkRead(notification)}
                          className="flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left transition-colors duration-150 ease-out hover:bg-hover-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-action"
                        >
                          {inner}
                        </button>
                      ) : (
                        <div className="flex items-start gap-3 px-4 py-3">{inner}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {errorMessage !== null ? (
            <p
              role="alert"
              className="border-t border-border-subtle bg-error-container/50 px-4 py-2.5 text-body-sm text-on-error-container"
            >
              {errorMessage}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function subscribeToMinute(onStoreChange: () => void): () => void {
  const interval = window.setInterval(onStoreChange, 60_000);

  return () => window.clearInterval(interval);
}

function getMinuteSnapshot(): number {
  return Math.floor(Date.now() / 60_000);
}

function getServerMinuteSnapshot(): null {
  return null;
}

/**
 * La primera pintura usa una fecha absoluta estable para que servidor y
 * cliente coincidan; después de hidratar pasa a "hace X" y se refresca
 * cada minuto sin efectos que disparen renders en cascada.
 */
function NotificationTime({ value }: { value: string }) {
  const minute = useSyncExternalStore<number | null>(
    subscribeToMinute,
    getMinuteSnapshot,
    getServerMinuteSnapshot,
  );

  return (
    <time dateTime={value} title={formatNotificationFullDate(value)}>
      {minute === null
        ? formatNotificationDate(value)
        : formatNotificationRelativeDate(value, minute * 60_000)}
    </time>
  );
}
