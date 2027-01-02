import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Notification } from '@cordel/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { FetchNotificationsResult } from '@/actions/notificationActions';
import type { MutationResult } from '@/types';

const actions = vi.hoisted(() => ({
  fetchNotificationsAction: vi.fn<() => Promise<FetchNotificationsResult>>(),
  markNotificationReadAction: vi.fn<(notificationId: string) => Promise<MutationResult>>(),
  markAllNotificationsReadAction: vi.fn<() => Promise<MutationResult>>(),
}));

vi.mock('@/actions/notificationActions', () => actions);

import { NotificationBell } from './NotificationBell';

function createNotification(overrides: Partial<Notification> = {}): Notification {
  return {
    id: 'n1',
    organizationId: 'o1',
    teamId: 't1',
    userId: 'u1',
    type: 'TASK_ASSIGNED',
    title: 'Revisar contrato',
    body: 'Te asignaron una tarea en el equipo',
    taskId: 'task1',
    subtaskId: null,
    readAt: null,
    createdAt: '2026-01-01T12:00:00.000Z',
    ...overrides,
  };
}

function renderBell(notifications: Notification[], unreadCount?: number) {
  const unread = unreadCount ?? notifications.filter((item) => item.readAt === null).length;
  return render(
    <NotificationBell initialNotifications={notifications} initialUnreadCount={unread} />,
  );
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe('NotificationBell', () => {
  beforeEach(() => {
    actions.fetchNotificationsAction.mockReset();
    actions.markNotificationReadAction.mockReset();
    actions.markAllNotificationsReadAction.mockReset();
  });

  it('muestra el contador en la campanita y mantiene el panel cerrado', () => {
    renderBell([createNotification(), createNotification({ id: 'n2' })], 12);

    const bell = screen.getByRole('button', { name: 'Notificaciones, 12 sin leer' });

    expect(bell.getAttribute('aria-expanded')).toBe('false');
    expect(bell.textContent).toContain('9+');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('abre el panel, carga la bandeja y muestra las notificaciones', async () => {
    const initial = createNotification({
      id: 'n0',
      title: 'Notificación inicial',
      readAt: '2026-01-01T13:00:00.000Z',
    });
    const fresh = [
      createNotification({
        id: 'n1',
        title: 'Revisar contrato',
        body: 'Te asignaron una tarea en el equipo',
      }),
      createNotification({
        id: 'n2',
        type: 'SUBTASK_BLOCKED',
        title: 'Esperando accesos',
        body: 'Una subtarea quedó bloqueada',
        readAt: '2026-01-02T00:00:00.000Z',
      }),
    ];
    const pending = deferred<FetchNotificationsResult>();
    actions.fetchNotificationsAction.mockReturnValue(pending.promise);

    renderBell([initial], 0);
    fireEvent.click(screen.getByRole('button', { name: 'Notificaciones' }));

    const dialog = await screen.findByRole('dialog', { name: 'Notificaciones' });
    expect(dialog.getAttribute('aria-busy')).toBe('true');
    expect(actions.fetchNotificationsAction).toHaveBeenCalledTimes(1);

    pending.resolve({ ok: true, feed: { notifications: fresh, unreadCount: 1 } });

    await waitFor(() => expect(dialog.getAttribute('aria-busy')).toBe('false'));
    expect(screen.queryByText('Notificación inicial')).toBeNull();
    expect(screen.getByText('Revisar contrato')).toBeTruthy();
    expect(screen.getByText('Te asignaron una tarea en el equipo')).toBeTruthy();
    expect(screen.getByText('Esperando accesos')).toBeTruthy();
    expect(screen.getByText('1 sin leer')).toBeTruthy();
    expect(screen.getByText('Tarea asignada')).toBeTruthy();
    expect(screen.getByText('Subtarea bloqueada')).toBeTruthy();
    const time = dialog.querySelector('time');
    expect(time?.getAttribute('datetime')).toBe('2026-01-01T12:00:00.000Z');
  });

  it('muestra el estado vacío y deshabilita marcar todas', async () => {
    actions.fetchNotificationsAction.mockResolvedValue({
      ok: true,
      feed: { notifications: [], unreadCount: 0 },
    });
    renderBell([createNotification()], 1);

    fireEvent.click(screen.getByRole('button', { name: 'Notificaciones, 1 sin leer' }));

    expect(await screen.findByText('Estás al día')).toBeTruthy();
    expect(screen.getByText('Todo al día')).toBeTruthy();
    const markAll = screen.getByRole('button', { name: 'Marcar todas' }) as HTMLButtonElement;
    expect(markAll.disabled).toBe(true);
  });

  it('marca una notificación como leída de forma optimista', async () => {
    const notification = createNotification({ id: 'n1', title: 'Revisar contrato' });
    actions.fetchNotificationsAction.mockResolvedValue({
      ok: true,
      feed: { notifications: [notification], unreadCount: 1 },
    });
    actions.markNotificationReadAction.mockResolvedValue({ ok: true });
    renderBell([notification], 1);

    fireEvent.click(screen.getByRole('button', { name: 'Notificaciones, 1 sin leer' }));
    const item = await screen.findByRole('button', { name: /Revisar contrato/ });
    fireEvent.click(item);

    await waitFor(() => expect(actions.markNotificationReadAction).toHaveBeenCalledWith('n1'));
    await waitFor(() => expect(screen.getByText('Todo al día')).toBeTruthy());
    expect(screen.queryByRole('button', { name: /Revisar contrato/ })).toBeNull();
    expect(screen.getByText('Revisar contrato')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Notificaciones' }).getAttribute('aria-label')).toBe(
      'Notificaciones',
    );
  });

  it('revierte el estado optimista si falla marcar una notificación', async () => {
    const notification = createNotification({ id: 'n1', title: 'Revisar contrato' });
    actions.fetchNotificationsAction.mockResolvedValue({
      ok: true,
      feed: { notifications: [notification], unreadCount: 1 },
    });
    const pending = deferred<MutationResult>();
    actions.markNotificationReadAction.mockReturnValue(pending.promise);
    renderBell([notification], 1);

    fireEvent.click(screen.getByRole('button', { name: 'Notificaciones, 1 sin leer' }));
    fireEvent.click(await screen.findByRole('button', { name: /Revisar contrato/ }));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Notificaciones' })).toBeTruthy(),
    );
    expect(screen.queryByRole('button', { name: /Revisar contrato/ })).toBeNull();

    pending.resolve({ ok: false, message: 'No pudimos marcar la notificación como leída.' });

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('No pudimos marcar la notificación como leída.');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Notificaciones, 1 sin leer' })).toBeTruthy(),
    );
    expect(screen.getByRole('button', { name: /Revisar contrato/ })).toBeTruthy();
  });

  it('marca todas como leídas y deshabilita la acción al terminar', async () => {
    const notifications = [
      createNotification({ id: 'n1', title: 'Primera tarea' }),
      createNotification({ id: 'n2', title: 'Segunda tarea', type: 'SUBTASK_BLOCKED' }),
    ];
    actions.fetchNotificationsAction.mockResolvedValue({
      ok: true,
      feed: { notifications, unreadCount: 2 },
    });
    actions.markAllNotificationsReadAction.mockResolvedValue({ ok: true });
    renderBell(notifications, 2);

    fireEvent.click(screen.getByRole('button', { name: 'Notificaciones, 2 sin leer' }));
    await screen.findByRole('button', { name: /Primera tarea/ });
    const markAll = screen.getByRole('button', { name: 'Marcar todas' }) as HTMLButtonElement;
    expect(markAll.disabled).toBe(false);

    fireEvent.click(markAll);

    await waitFor(() => expect(actions.markAllNotificationsReadAction).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByText('Todo al día')).toBeTruthy());
    expect(screen.queryByRole('button', { name: /Primera tarea/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Segunda tarea/ })).toBeNull();
    await waitFor(() =>
      expect(
        (screen.getByRole('button', { name: 'Marcar todas' }) as HTMLButtonElement).disabled,
      ).toBe(true),
    );
  });

  it('restaura la bandeja y usa un mensaje por defecto si falla marcar todas', async () => {
    const notifications = [
      createNotification({ id: 'n1', title: 'Primera tarea' }),
      createNotification({ id: 'n2', title: 'Segunda tarea', type: 'SUBTASK_BLOCKED' }),
    ];
    actions.fetchNotificationsAction.mockResolvedValue({
      ok: true,
      feed: { notifications, unreadCount: 2 },
    });
    actions.markAllNotificationsReadAction.mockResolvedValue({ ok: false });
    renderBell(notifications, 2);

    fireEvent.click(screen.getByRole('button', { name: 'Notificaciones, 2 sin leer' }));
    await screen.findByRole('button', { name: /Primera tarea/ });
    fireEvent.click(screen.getByRole('button', { name: 'Marcar todas' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('No pudimos marcar las notificaciones como leídas.');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Notificaciones, 2 sin leer' })).toBeTruthy(),
    );
    expect(screen.getByRole('button', { name: /Primera tarea/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Segunda tarea/ })).toBeTruthy();
  });

  it('conserva la lista inicial y muestra el error si falla cargar la bandeja', async () => {
    actions.fetchNotificationsAction.mockResolvedValue({
      ok: false,
      message: 'Tu sesión expiró. Vuelve a iniciar sesión.',
    });
    renderBell([createNotification({ title: 'Previa' })], 1);

    fireEvent.click(screen.getByRole('button', { name: 'Notificaciones, 1 sin leer' }));

    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(dialog.getAttribute('aria-busy')).toBe('false'));
    expect(screen.getByText('Previa')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('Tu sesión expiró');
  });

  it('cierra el panel con Escape y con un clic fuera', async () => {
    const notification = createNotification();
    actions.fetchNotificationsAction.mockResolvedValue({
      ok: true,
      feed: { notifications: [notification], unreadCount: 1 },
    });
    renderBell([notification], 1);

    const bell = screen.getByRole('button', { name: 'Notificaciones, 1 sin leer' });
    fireEvent.click(bell);
    await screen.findByRole('dialog');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(bell);

    fireEvent.click(bell);
    await screen.findByRole('dialog');
    fireEvent.pointerDown(document.body);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});
