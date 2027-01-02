import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { AuditService } from '../audit/audit.service.js';
import type { AttachmentsService } from '../attachments/attachments.service.js';
import type { NotificationsService } from '../notifications/notifications.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { SubtasksService } from './subtasks.service.js';

/* Mocks con la forma del cliente Prisma. Cada caso valida efectos
 * observables: posición asignada, bloqueo/desbloqueo, dependencias y
 * avisos al responsable de la tarea madre. */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */

/* eslint-disable @typescript-eslint/require-await */

const NOW = new Date('2026-01-15T12:00:00.000Z');

interface SubtaskRow {
  id: string;
  taskId: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  dueDate: Date | null;
  blockedReason: string | null;
  blockedAt: Date | null;
  position: number;
  createdAt: Date;
  updatedAt: Date;
}

function makeSubtask(overrides: Partial<SubtaskRow> = {}): SubtaskRow {
  return {
    id: 'sub_1',
    taskId: 'task_1',
    title: 'Paso base',
    description: null,
    status: 'PENDING',
    priority: 'MEDIUM',
    dueDate: null,
    blockedReason: null,
    blockedAt: null,
    position: 0,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

interface HarnessOptions {
  organization?: { id: string; slug: string } | null;
  team?: { id: string; organizationId: string; slug: string } | null;
  membership?: { role: string } | null;
  teamMember?: { role: string } | null;
  task?: { id: string; title: string; assigneeId: string | null } | null;
  subtask?: SubtaskRow | null;
  otherSubtask?: SubtaskRow | null;
  subtasks?: SubtaskRow[];
  maxPosition?: number | null;
  pendingDependencies?: number;
  edges?: Array<{ subtaskId: string; dependsOnSubtaskId: string }>;
  dependency?: { subtaskId: string; dependsOnSubtaskId: string } | null;
  storedAttachments?: Array<{ storageKey: string }>;
}

function createHarness(options: HarnessOptions = {}) {
  const state = {
    organization:
      options.organization === undefined ? { id: 'org_1', slug: 'acme' } : options.organization,
    team:
      options.team === undefined
        ? { id: 'team_1', organizationId: 'org_1', slug: 'dev' }
        : options.team,
    membership: options.membership === undefined ? { role: 'OWNER' } : options.membership,
    teamMember: options.teamMember === undefined ? { role: 'MEMBER' } : options.teamMember,
    task:
      options.task === undefined
        ? { id: 'task_1', title: 'Tarea madre', assigneeId: 'user_assignee' }
        : options.task,
    subtask: options.subtask === undefined ? makeSubtask() : options.subtask,
    otherSubtask:
      options.otherSubtask === undefined
        ? makeSubtask({ id: 'sub_2', title: 'Otra' })
        : options.otherSubtask,
    subtasks: options.subtasks ?? [makeSubtask()],
    maxPosition: options.maxPosition === undefined ? null : options.maxPosition,
    pendingDependencies: options.pendingDependencies ?? 0,
    edges: options.edges ?? [],
    dependency: options.dependency === undefined ? null : options.dependency,
    storedAttachments: options.storedAttachments ?? [{ storageKey: 'stored-1' }],
  };

  const prisma = {
    membership: { findFirst: vi.fn().mockImplementation(async () => state.membership) },
    organization: { findUnique: vi.fn().mockImplementation(async () => state.organization) },
    team: { findFirst: vi.fn().mockImplementation(async () => state.team) },
    teamMember: { findFirst: vi.fn().mockImplementation(async () => state.teamMember) },
    task: { findFirst: vi.fn().mockImplementation(async () => state.task) },
    subtask: {
      findFirst: vi
        .fn()
        .mockImplementation(async ({ where }: { where: { id: string } }) =>
          where.id === 'sub_2' ? state.otherSubtask : state.subtask,
        ),
      aggregate: vi
        .fn()
        .mockImplementation(async () => ({ _max: { position: state.maxPosition } })),
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
        ...makeSubtask({
          id: 'sub_new',
          taskId: data.taskId as string,
          title: data.title as string,
          description: (data.description as string | null | undefined) ?? null,
          status: (data.status as string | undefined) ?? 'PENDING',
          priority: (data.priority as string | undefined) ?? 'MEDIUM',
          dueDate: (data.dueDate as Date | null | undefined) ?? null,
          blockedReason: (data.blockedReason as string | null | undefined) ?? null,
          blockedAt: (data.blockedAt as Date | undefined) ?? null,
          position: data.position as number,
        }),
      })),
      findMany: vi.fn().mockImplementation(async () => state.subtasks),
      update: vi.fn().mockImplementation(async ({ data }: { data: Partial<SubtaskRow> }) => ({
        ...(state.subtask ?? makeSubtask()),
        ...data,
        updatedAt: NOW,
      })),
      delete: vi.fn().mockResolvedValue(makeSubtask()),
    },
    attachment: {
      findMany: vi.fn().mockImplementation(async () => state.storedAttachments),
      deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    comment: { deleteMany: vi.fn().mockResolvedValue({ count: 1 }) },
    subtaskDependency: {
      count: vi.fn().mockImplementation(async () => state.pendingDependencies),
      findMany: vi.fn().mockImplementation(async () => state.edges),
      findUnique: vi.fn().mockImplementation(async () => state.dependency),
      create: vi.fn().mockResolvedValue({ subtaskId: 'sub_1', dependsOnSubtaskId: 'sub_2' }),
      delete: vi.fn().mockResolvedValue({ subtaskId: 'sub_1', dependsOnSubtaskId: 'sub_2' }),
      deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
    $transaction: vi
      .fn()
      .mockImplementation(async (operations: Promise<unknown>[]) => Promise.all(operations)),
  };

  const notifications = { emit: vi.fn().mockResolvedValue(undefined) };
  const attachments = { removeStoredFiles: vi.fn().mockResolvedValue(undefined) };
  const audit = { record: vi.fn().mockResolvedValue(undefined) };

  const service = new SubtasksService(
    prisma as unknown as PrismaService,
    notifications as unknown as NotificationsService,
    attachments as unknown as AttachmentsService,
    audit as unknown as AuditService,
  );

  return { service, prisma, notifications, attachments, audit, state };
}

describe('SubtasksService.create', () => {
  it('asigna la siguiente posición dentro de la tarea', async () => {
    const empty = createHarness({ maxPosition: null });
    const first = await empty.service.create('acme', 'dev', 'user_1', 'task_1', {
      title: 'Primero',
    });
    expect(first.position).toBe(0);
    expect(empty.prisma.subtask.aggregate).toHaveBeenCalledWith({
      where: { taskId: 'task_1' },
      _max: { position: true },
    });

    const withItems = createHarness({ maxPosition: 4 });
    const next = await withItems.service.create('acme', 'dev', 'user_1', 'task_1', {
      title: 'Quinto',
    });
    expect(next.position).toBe(5);
    expect(withItems.audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'SUBTASK_CREATED', entityId: 'sub_new' }),
    );
  });

  it('crear en BLOCKED exige motivo y estampa blockedAt', async () => {
    const withoutReason = createHarness();
    await expect(
      withoutReason.service.create('acme', 'dev', 'user_1', 'task_1', {
        title: 'Bloqueada',
        status: 'BLOCKED',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(withoutReason.prisma.subtask.create).not.toHaveBeenCalled();

    const withReason = createHarness();
    const created = await withReason.service.create('acme', 'dev', 'user_1', 'task_1', {
      title: 'Bloqueada',
      status: 'BLOCKED',
      blockedReason: 'Esperando insumos',
    });
    expect(created).toMatchObject({
      status: 'BLOCKED',
      blockedReason: 'Esperando insumos',
    });
    expect(created.blockedAt).not.toBeNull();
  });

  it('responde 404 si la tarea no pertenece al equipo', async () => {
    const { service } = createHarness({ task: null });
    await expect(
      service.create('acme', 'dev', 'user_1', 'task_x', { title: 'Paso' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('SubtasksService lectura', () => {
  it('lista subtareas ordenadas por posición', async () => {
    const { service, prisma } = createHarness({
      subtasks: [
        makeSubtask({ id: 'sub_a', position: 0 }),
        makeSubtask({ id: 'sub_b', position: 1 }),
      ],
    });

    const rows = await service.list('acme', 'dev', 'user_1', 'task_1');

    expect(rows.map((row) => row.id)).toEqual(['sub_a', 'sub_b']);
    expect(prisma.subtask.findMany).toHaveBeenCalledWith({
      where: { taskId: 'task_1' },
      orderBy: { position: 'asc' },
    });
  });

  it('mantiene el aislamiento: 404 org ajena y 403 fuera del equipo', async () => {
    const foreign = createHarness({ membership: null });
    await expect(foreign.service.list('acme', 'dev', 'user_1', 'task_1')).rejects.toBeInstanceOf(
      NotFoundException,
    );

    const outsider = createHarness({ teamMember: null });
    await expect(outsider.service.list('acme', 'dev', 'user_1', 'task_1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('findById devuelve la subtarea o 404 si no es de la tarea', async () => {
    const found = createHarness();
    await expect(
      found.service.findById('acme', 'dev', 'user_1', 'task_1', 'sub_1'),
    ).resolves.toMatchObject({ id: 'sub_1' });

    const missing = createHarness({ subtask: null });
    await expect(
      missing.service.findById('acme', 'dev', 'user_1', 'task_1', 'sub_x'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('SubtasksService.update', () => {
  it('al entrar en BLOCKED fija motivo y fecha, notifica y audita', async () => {
    const { service, notifications, audit, prisma } = createHarness();

    const updated = await service.update('acme', 'dev', 'user_editor', 'task_1', 'sub_1', {
      status: 'BLOCKED',
      blockedReason: 'Falta acceso',
    });

    expect(updated).toMatchObject({
      status: 'BLOCKED',
      blockedReason: 'Falta acceso',
    });
    expect(updated.blockedAt).not.toBeNull();
    expect(prisma.subtask.update).toHaveBeenCalledWith({
      where: { id: 'sub_1' },
      data: expect.objectContaining({
        status: 'BLOCKED',
        blockedReason: 'Falta acceso',
        blockedAt: expect.any(Date),
      }),
    });
    expect(notifications.emit).toHaveBeenCalledWith({
      type: 'SUBTASK_BLOCKED',
      userId: 'user_assignee',
      organizationId: 'org_1',
      teamId: 'team_1',
      title: 'Subtarea bloqueada',
      body: 'Paso base: Falta acceso',
      taskId: 'task_1',
      subtaskId: 'sub_1',
    });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'SUBTASK_BLOCKED' }),
    );
  });

  it('reutiliza el motivo previo al bloquear y exige uno si no existe', async () => {
    const withReason = createHarness({
      subtask: makeSubtask({ status: 'PENDING', blockedReason: 'Motivo previo' }),
    });
    const updated = await withReason.service.update(
      'acme',
      'dev',
      'user_editor',
      'task_1',
      'sub_1',
      { status: 'BLOCKED' },
    );
    expect(updated.blockedReason).toBe('Motivo previo');

    const noReason = createHarness({
      subtask: makeSubtask({ status: 'PENDING', blockedReason: null }),
    });
    await expect(
      noReason.service.update('acme', 'dev', 'user_editor', 'task_1', 'sub_1', {
        status: 'BLOCKED',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('no notifica al mismo responsable si él bloquea o desbloquea', async () => {
    const blocked = createHarness({ subtask: makeSubtask({ status: 'PENDING' }) });
    await blocked.service.update('acme', 'dev', 'user_assignee', 'task_1', 'sub_1', {
      status: 'BLOCKED',
      blockedReason: 'Motivo',
    });
    expect(blocked.notifications.emit).not.toHaveBeenCalled();

    const unblocked = createHarness({
      subtask: makeSubtask({ status: 'BLOCKED', blockedReason: 'Motivo', blockedAt: NOW }),
    });
    await unblocked.service.update('acme', 'dev', 'user_assignee', 'task_1', 'sub_1', {
      status: 'IN_PROGRESS',
    });
    expect(unblocked.notifications.emit).not.toHaveBeenCalled();
  });

  it('al salir de BLOCKED limpia motivo y fecha, notifica y audita', async () => {
    const { service, notifications, audit, prisma } = createHarness({
      subtask: makeSubtask({ status: 'BLOCKED', blockedReason: 'Frenada', blockedAt: NOW }),
    });

    await service.update('acme', 'dev', 'user_editor', 'task_1', 'sub_1', {
      status: 'IN_PROGRESS',
    });

    expect(prisma.subtask.update).toHaveBeenCalledWith({
      where: { id: 'sub_1' },
      data: expect.objectContaining({
        status: 'IN_PROGRESS',
        blockedReason: null,
        blockedAt: null,
      }),
    });
    expect(notifications.emit).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'SUBTASK_UNBLOCKED', userId: 'user_assignee' }),
    );
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'SUBTASK_UNBLOCKED' }),
    );
  });

  it('impide avanzar o completar con dependencias pendientes', async () => {
    const blocked = createHarness({ pendingDependencies: 2 });
    await expect(
      blocked.service.update('acme', 'dev', 'user_1', 'task_1', 'sub_1', { status: 'IN_PROGRESS' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(blocked.prisma.subtask.update).not.toHaveBeenCalled();
    expect(blocked.prisma.subtaskDependency.count).toHaveBeenCalledWith({
      where: {
        subtaskId: 'sub_1',
        dependsOn: { status: { not: 'DONE' } },
      },
    });

    const ready = createHarness({ pendingDependencies: 0 });
    const done = await ready.service.update('acme', 'dev', 'user_1', 'task_1', 'sub_1', {
      status: 'DONE',
    });
    expect(done.status).toBe('DONE');
  });
});

describe('SubtasksService.remove', () => {
  it('borra comentarios, adjuntos, dependencias y la subtarea; limpia disco', async () => {
    const { service, prisma, attachments, audit } = createHarness();

    await service.remove('acme', 'dev', 'user_1', 'task_1', 'sub_1');

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    const operations = prisma.$transaction.mock.calls[0]?.[0] as unknown[];
    expect(operations).toHaveLength(5);
    expect(prisma.comment.deleteMany).toHaveBeenCalledWith({ where: { subtaskId: 'sub_1' } });
    expect(prisma.attachment.deleteMany).toHaveBeenCalledWith({ where: { subtaskId: 'sub_1' } });
    expect(prisma.subtaskDependency.deleteMany).toHaveBeenCalledTimes(2);
    expect(prisma.subtask.delete).toHaveBeenCalledWith({ where: { id: 'sub_1' } });
    expect(attachments.removeStoredFiles).toHaveBeenCalledWith(['stored-1']);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'SUBTASK_DELETED', entityId: 'sub_1' }),
    );
  });

  it('404 si la subtarea no es de la tarea', async () => {
    const { service, prisma } = createHarness({ subtask: null });
    await expect(service.remove('acme', 'dev', 'user_1', 'task_1', 'sub_x')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});

describe('SubtasksService dependencias', () => {
  it('rechaza autodependencia, dependencia de otra tarea y duplicados', async () => {
    const self = createHarness();
    await expect(
      self.service.addDependency('acme', 'dev', 'user_1', 'task_1', 'sub_1', {
        dependsOnSubtaskId: 'sub_1',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    const otherTask = createHarness({ otherSubtask: null });
    await expect(
      otherTask.service.addDependency('acme', 'dev', 'user_1', 'task_1', 'sub_1', {
        dependsOnSubtaskId: 'sub_2',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    const duplicate = createHarness({
      dependency: { subtaskId: 'sub_1', dependsOnSubtaskId: 'sub_2' },
    });
    await expect(
      duplicate.service.addDependency('acme', 'dev', 'user_1', 'task_1', 'sub_1', {
        dependsOnSubtaskId: 'sub_2',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('detecta ciclos directos y transitivos', async () => {
    const direct = createHarness({
      edges: [{ subtaskId: 'sub_2', dependsOnSubtaskId: 'sub_1' }],
    });
    await expect(
      direct.service.addDependency('acme', 'dev', 'user_1', 'task_1', 'sub_1', {
        dependsOnSubtaskId: 'sub_2',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    const transitive = createHarness({
      edges: [
        { subtaskId: 'sub_2', dependsOnSubtaskId: 'sub_3' },
        { subtaskId: 'sub_3', dependsOnSubtaskId: 'sub_1' },
      ],
    });
    await expect(
      transitive.service.addDependency('acme', 'dev', 'user_1', 'task_1', 'sub_1', {
        dependsOnSubtaskId: 'sub_2',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(transitive.prisma.subtaskDependency.create).not.toHaveBeenCalled();
  });

  it('crea una dependencia válida sin ciclo', async () => {
    const { service, prisma } = createHarness({
      edges: [{ subtaskId: 'sub_2', dependsOnSubtaskId: 'sub_3' }],
    });

    const result = await service.addDependency('acme', 'dev', 'user_1', 'task_1', 'sub_1', {
      dependsOnSubtaskId: 'sub_2',
    });

    expect(result).toEqual({ subtaskId: 'sub_1', dependsOnSubtaskId: 'sub_2' });
    expect(prisma.subtaskDependency.create).toHaveBeenCalledWith({
      data: { subtaskId: 'sub_1', dependsOnSubtaskId: 'sub_2' },
    });
  });

  it('lista y elimina dependencias existentes', async () => {
    const listed = createHarness({
      edges: [{ subtaskId: 'sub_1', dependsOnSubtaskId: 'sub_2' }],
    });
    await expect(
      listed.service.listDependencies('acme', 'dev', 'user_1', 'task_1', 'sub_1'),
    ).resolves.toEqual([{ subtaskId: 'sub_1', dependsOnSubtaskId: 'sub_2' }]);

    const missing = createHarness({ dependency: null });
    await expect(
      missing.service.removeDependency('acme', 'dev', 'user_1', 'task_1', 'sub_1', 'sub_2'),
    ).rejects.toBeInstanceOf(NotFoundException);

    const existing = createHarness({
      dependency: { subtaskId: 'sub_1', dependsOnSubtaskId: 'sub_2' },
    });
    await existing.service.removeDependency('acme', 'dev', 'user_1', 'task_1', 'sub_1', 'sub_2');
    expect(existing.prisma.subtaskDependency.delete).toHaveBeenCalledWith({
      where: { subtaskId_dependsOnSubtaskId: { subtaskId: 'sub_1', dependsOnSubtaskId: 'sub_2' } },
    });
  });
});
