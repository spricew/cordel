import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service.js';
import { NotificationsService } from './notifications.service.js';

/* Mocks con la forma del cliente Prisma. El filtro por userId es la
 * única autorización de /me/notifications: se verifica en cada caso. */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */

/* eslint-disable @typescript-eslint/require-await */

const NOW = new Date('2026-01-15T12:00:00.000Z');

interface NotificationRow {
  id: string;
  organizationId: string;
  teamId: string | null;
  userId: string;
  type:
    'TASK_ASSIGNED' | 'TASK_DUE_SOON' | 'SUBTASK_BLOCKED' | 'SUBTASK_UNBLOCKED' | 'MEMBER_ADDED';
  title: string;
  body: string;
  taskId: string | null;
  subtaskId: string | null;
  readAt: Date | null;
  createdAt: Date;
}

function makeNotification(overrides: Partial<NotificationRow> = {}): NotificationRow {
  return {
    id: 'notif_1',
    organizationId: 'org_1',
    teamId: 'team_1',
    userId: 'user_1',
    type: 'TASK_ASSIGNED',
    title: 'Te asignaron una tarea',
    body: 'Preparar entrega',
    taskId: 'task_1',
    subtaskId: null,
    readAt: null,
    createdAt: NOW,
    ...overrides,
  };
}

interface HarnessOptions {
  rows?: NotificationRow[];
  unreadCount?: number;
  updatedCount?: number;
  row?: NotificationRow | null;
}

function createHarness(options: HarnessOptions = {}) {
  const state = {
    rows: options.rows ?? [makeNotification()],
    unreadCount: options.unreadCount ?? 2,
    updatedCount: options.updatedCount ?? 1,
    row: options.row === undefined ? makeNotification() : options.row,
  };

  const prisma = {
    notification: {
      create: vi.fn().mockImplementation(async ({ data }: { data: Partial<NotificationRow> }) => ({
        ...makeNotification(data),
        id: 'notif_new',
        readAt: null,
        createdAt: NOW,
      })),
      findMany: vi.fn().mockImplementation(async () => state.rows),
      count: vi.fn().mockImplementation(async () => state.unreadCount),
      updateMany: vi.fn().mockImplementation(async () => ({ count: state.updatedCount })),
      findUnique: vi.fn().mockImplementation(async () => state.row),
      update: vi.fn().mockImplementation(async ({ data }: { data: { readAt: Date } }) => ({
        ...(state.row ?? makeNotification()),
        readAt: data.readAt,
      })),
    },
  };

  const service = new NotificationsService(prisma as unknown as PrismaService);
  return { service, prisma, state };
}

describe('NotificationsService.emit', () => {
  it('inserta la notificación con todos los campos del aviso', async () => {
    const { service, prisma } = createHarness();

    await service.emit({
      type: 'SUBTASK_BLOCKED',
      userId: 'user_2',
      organizationId: 'org_1',
      teamId: 'team_1',
      title: 'Subtarea bloqueada',
      body: 'Paso: falta acceso',
      taskId: 'task_1',
      subtaskId: 'sub_1',
    });

    expect(prisma.notification.create).toHaveBeenCalledWith({
      data: {
        type: 'SUBTASK_BLOCKED',
        userId: 'user_2',
        organizationId: 'org_1',
        teamId: 'team_1',
        title: 'Subtarea bloqueada',
        body: 'Paso: falta acceso',
        taskId: 'task_1',
        subtaskId: 'sub_1',
      },
    });
  });
});

describe('NotificationsService.listMine y countUnread', () => {
  it('lista solo las del usuario, recientes primero y con tope 50', async () => {
    const { service, prisma } = createHarness();

    const rows = await service.listMine('user_1', false);

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: 'notif_1',
      readAt: null,
      createdAt: NOW.toISOString(),
    });
    expect(prisma.notification.findMany).toHaveBeenCalledWith({
      where: { userId: 'user_1' },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  });

  it('con unreadOnly filtra las no leídas', async () => {
    const { service, prisma } = createHarness({
      rows: [makeNotification({ readAt: null })],
    });

    await service.listMine('user_1', true);

    expect(prisma.notification.findMany).toHaveBeenCalledWith({
      where: { userId: 'user_1', readAt: null },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  });

  it('cuenta solo las no leídas del usuario', async () => {
    const { service, prisma } = createHarness({ unreadCount: 3 });
    await expect(service.countUnread('user_1')).resolves.toBe(3);
    expect(prisma.notification.count).toHaveBeenCalledWith({
      where: { userId: 'user_1', readAt: null },
    });
  });
});

describe('NotificationsService.markAllRead y markRead', () => {
  it('marca todas las no leídas del usuario y devuelve cuántas actualizó', async () => {
    const { service, prisma } = createHarness({ updatedCount: 4 });

    const updated = await service.markAllRead('user_1');

    expect(updated).toBe(4);
    expect(prisma.notification.updateMany).toHaveBeenCalledWith({
      where: { userId: 'user_1', readAt: null },
      data: { readAt: expect.any(Date) },
    });
  });

  it('marcar una inexistente o ajena devuelve el mismo 404', async () => {
    const missing = createHarness({ row: null });
    await expect(missing.service.markRead('user_1', 'notif_x')).rejects.toThrow(
      'Notificación no encontrada',
    );

    const foreign = createHarness({ row: makeNotification({ userId: 'user_2' }) });
    await expect(foreign.service.markRead('user_1', 'notif_1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(foreign.prisma.notification.update).not.toHaveBeenCalled();
  });

  it('marcar una ya leída es idempotente y no vuelve a escribir', async () => {
    const readAt = new Date('2026-01-10T08:00:00.000Z');
    const { service, prisma } = createHarness({
      row: makeNotification({ readAt }),
    });

    const result = await service.markRead('user_1', 'notif_1');

    expect(result.readAt).toBe(readAt.toISOString());
    expect(prisma.notification.update).not.toHaveBeenCalled();
  });

  it('marcar una no leída fija readAt y devuelve la fila mapeada', async () => {
    const { service, prisma } = createHarness({
      row: makeNotification({ readAt: null }),
    });

    const result = await service.markRead('user_1', 'notif_1');

    expect(result.readAt).not.toBeNull();
    expect(prisma.notification.update).toHaveBeenCalledWith({
      where: { id: 'notif_1' },
      data: { readAt: expect.any(Date) },
    });
  });
});
