import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { AuditService } from '../audit/audit.service.js';
import type { AttachmentsService } from '../attachments/attachments.service.js';
import type { NotificationsService } from '../notifications/notifications.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { TasksService } from './tasks.service.js';
import type { CreateTaskDto } from './dto/create-task.dto.js';
import type { UpdateTaskDto } from './dto/update-task.dto.js';

/* Mocks con la forma del cliente Prisma. Las aserciones validan los
 * efectos observables (fila creada, aviso emitido, cascada de borrado). */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */

/* eslint-disable @typescript-eslint/require-await */

const NOW = new Date('2026-01-15T12:00:00.000Z');
const EARLIER = new Date('2026-01-14T12:00:00.000Z');

interface TaskRow {
  id: string;
  organizationId: string;
  teamId: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  assigneeId: string | null;
  dueDate: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

function makeTask(overrides: Partial<TaskRow> = {}): TaskRow {
  return {
    id: 'task_1',
    organizationId: 'org_1',
    teamId: 'team_1',
    title: 'Tarea base',
    description: null,
    status: 'PENDING',
    priority: 'MEDIUM',
    assigneeId: null,
    dueDate: null,
    createdAt: EARLIER,
    updatedAt: EARLIER,
    ...overrides,
  };
}

interface HarnessOptions {
  organization?: { id: string; slug: string } | null;
  team?: { id: string; organizationId: string; slug: string } | null;
  membership?: { role: string } | null;
  teamMember?: { role: string } | null;
  task?: TaskRow | null;
  tasks?: TaskRow[];
  attachments?: Array<{ storageKey: string }>;
  assignee?: { name: string; email: string } | null;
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
    task: options.task === undefined ? makeTask() : options.task,
    tasks: options.tasks ?? [makeTask()],
    attachments: options.attachments ?? [{ storageKey: 'stored-1' }],
    assignee:
      options.assignee === undefined ? { name: 'Ana', email: 'ana@cordel.test' } : options.assignee,
  };

  const prisma = {
    organization: {
      findUnique: vi.fn().mockImplementation(async () => state.organization),
    },
    team: {
      findFirst: vi.fn().mockImplementation(async () => state.team),
    },
    membership: {
      findFirst: vi.fn().mockImplementation(async () => state.membership),
    },
    teamMember: {
      findFirst: vi.fn().mockImplementation(async () => state.teamMember),
    },
    user: {
      findUnique: vi.fn().mockImplementation(async () => state.assignee),
    },
    task: {
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
        ...makeTask({
          id: 'task_new',
          title: data.title as string,
          description: (data.description as string | null | undefined) ?? null,
          assigneeId: (data.assigneeId as string | null | undefined) ?? null,
          status: (data.status as string | undefined) ?? 'PENDING',
          priority: (data.priority as string | undefined) ?? 'MEDIUM',
          dueDate: (data.dueDate as Date | null | undefined) ?? null,
          teamId: data.teamId as string,
          organizationId: data.organizationId as string,
        }),
        createdAt: NOW,
        updatedAt: NOW,
      })),
      findMany: vi.fn().mockImplementation(async () => state.tasks),
      findFirst: vi.fn().mockImplementation(async () => state.task),
      update: vi.fn().mockImplementation(async ({ data }: { data: Partial<TaskRow> }) => ({
        ...(state.task ?? makeTask()),
        ...data,
        updatedAt: NOW,
      })),
      delete: vi.fn().mockResolvedValue(makeTask()),
    },
    attachment: {
      findMany: vi.fn().mockImplementation(async () => state.attachments),
      deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    comment: {
      deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    subtaskDependency: {
      deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
    subtask: {
      deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
    $transaction: vi
      .fn()
      .mockImplementation(async (operations: Promise<unknown>[]) => Promise.all(operations)),
  };

  const notifications = {
    emit: vi.fn().mockResolvedValue(undefined),
  };
  const attachments = {
    removeStoredFiles: vi.fn().mockResolvedValue(undefined),
  };
  const audit = {
    record: vi.fn().mockResolvedValue(undefined),
  };

  const service = new TasksService(
    prisma as unknown as PrismaService,
    notifications as unknown as NotificationsService,
    attachments as unknown as AttachmentsService,
    audit as unknown as AuditService,
  );

  return { service, prisma, notifications, attachments, audit, state };
}

describe('TasksService.resolveTeam', () => {
  it('devuelve el par organización/equipo y falla con 404 si falta alguno', async () => {
    const found = createHarness();
    await expect(found.service.resolveTeam('acme', 'dev')).resolves.toEqual({
      organizationId: 'org_1',
      teamId: 'team_1',
      teamSlug: 'dev',
    });

    const missingOrg = createHarness({ organization: null });
    await expect(missingOrg.service.resolveTeam('acme', 'dev')).rejects.toBeInstanceOf(
      NotFoundException,
    );

    const missingTeam = createHarness({ team: null });
    await expect(missingTeam.service.resolveTeam('acme', 'dev')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});

describe('TasksService.create', () => {
  const dto: CreateTaskDto = {
    title: 'Preparar entrega',
    description: 'Detalle breve',
    assigneeId: 'user_2',
    status: 'PENDING',
    priority: 'HIGH',
    dueDate: '2026-02-01T00:00:00.000Z',
  };

  it('crea la tarea, notifica al responsable y audita creación y asignación', async () => {
    const { service, prisma, notifications, audit } = createHarness();

    const task = await service.create('acme', 'dev', 'user_1', dto);

    expect(task).toMatchObject({
      id: 'task_new',
      organizationId: 'org_1',
      teamId: 'team_1',
      title: 'Preparar entrega',
      assigneeId: 'user_2',
      priority: 'HIGH',
      dueDate: '2026-02-01T00:00:00.000Z',
    });
    expect(prisma.task.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        title: 'Preparar entrega',
        organizationId: 'org_1',
        teamId: 'team_1',
        assigneeId: 'user_2',
        dueDate: new Date('2026-02-01T00:00:00.000Z'),
      }),
    });
    expect(prisma.teamMember.findFirst).toHaveBeenCalledWith({
      where: { userId: 'user_2', teamId: 'team_1' },
    });
    expect(notifications.emit).toHaveBeenCalledWith({
      type: 'TASK_ASSIGNED',
      userId: 'user_2',
      organizationId: 'org_1',
      teamId: 'team_1',
      title: 'Te asignaron una tarea',
      body: 'Preparar entrega',
      taskId: 'task_new',
      subtaskId: null,
    });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'TASK_CREATED',
        actorId: 'user_1',
        entityId: 'task_new',
        metadata: expect.objectContaining({ teamSlug: 'dev', assigneeId: 'user_2' }),
      }),
    );
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'TASK_ASSIGNED',
        metadata: expect.objectContaining({
          assigneeId: 'user_2',
          assigneeName: 'Ana',
          assigneeEmail: 'ana@cordel.test',
        }),
      }),
    );
  });

  it('no notifica cuando el actor se asigna a sí mismo', async () => {
    const { service, notifications, audit } = createHarness();

    await service.create('acme', 'dev', 'user_1', { title: 'Propia', assigneeId: 'user_1' });

    expect(notifications.emit).not.toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'TASK_ASSIGNED' }));
  });

  it('sin responsable no consulta membresía ni emite avisos', async () => {
    const { service, prisma, notifications, audit } = createHarness();

    await service.create('acme', 'dev', 'user_1', { title: 'Sin responsable' });

    expect(prisma.teamMember.findFirst).not.toHaveBeenCalled();
    expect(notifications.emit).not.toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledTimes(1);
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'TASK_CREATED' }));
  });

  it('rechaza un responsable que no es miembro del equipo', async () => {
    const { service, prisma } = createHarness({ teamMember: null });

    await expect(
      service.create('acme', 'dev', 'user_1', { title: 'Mala asignación', assigneeId: 'user_9' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.task.create).not.toHaveBeenCalled();
  });

  it('propaga los 404 de organización o equipo fantasma', async () => {
    const noOrg = createHarness({ organization: null });
    await expect(
      noOrg.service.create('acme', 'dev', 'user_1', { title: 'X' }),
    ).rejects.toBeInstanceOf(NotFoundException);

    const noTeam = createHarness({ team: null });
    await expect(
      noTeam.service.create('acme', 'dev', 'user_1', { title: 'X' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('TasksService.list y findById', () => {
  it('lista las tareas del equipo pedido en orden descendente', async () => {
    const { service, prisma } = createHarness({
      tasks: [
        makeTask({ id: 'task_2', title: 'Reciente', createdAt: NOW }),
        makeTask({ id: 'task_1', title: 'Vieja' }),
      ],
    });

    const tasks = await service.list('acme', 'dev', 'user_1');

    expect(tasks.map((task) => task.id)).toEqual(['task_2', 'task_1']);
    expect(tasks[0]?.createdAt).toBe(NOW.toISOString());
    expect(prisma.task.findMany).toHaveBeenCalledWith({
      where: { organizationId: 'org_1', teamId: 'team_1' },
      orderBy: { createdAt: 'desc' },
    });
  });

  it('oculta la organización ajena con 404 antes de mirar el equipo', async () => {
    const { service, prisma } = createHarness({ membership: null });

    await expect(service.list('acme', 'dev', 'user_1')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.team.findFirst).not.toHaveBeenCalled();
  });

  it('exige ser TeamMember para leer (403 aunque sea miembro de la org)', async () => {
    const { service } = createHarness({ teamMember: null });

    await expect(service.list('acme', 'dev', 'user_1')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('findById devuelve la tarea o 404 si no pertenece al par org/equipo', async () => {
    const found = createHarness();
    await expect(found.service.findById('acme', 'dev', 'user_1', 'task_1')).resolves.toMatchObject({
      id: 'task_1',
      title: 'Tarea base',
    });

    const missing = createHarness({ task: null });
    await expect(
      missing.service.findById('acme', 'dev', 'user_1', 'task_x'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('TasksService.update', () => {
  const previous = makeTask({
    id: 'task_1',
    title: 'Vieja',
    status: 'PENDING',
    priority: 'MEDIUM',
    assigneeId: null,
  });

  it('notifica solo cuando el responsable cambió y audita los campos modificados', async () => {
    const { service, prisma, notifications, audit } = createHarness({ task: previous });
    const dto: UpdateTaskDto = {
      title: 'Nueva',
      status: 'IN_PROGRESS',
      assigneeId: 'user_2',
    };

    const task = await service.update('acme', 'dev', 'task_1', dto, 'user_1');

    expect(task).toMatchObject({
      id: 'task_1',
      title: 'Nueva',
      status: 'IN_PROGRESS',
      assigneeId: 'user_2',
    });
    expect(prisma.teamMember.findFirst).toHaveBeenCalledWith({
      where: { userId: 'user_2', teamId: 'team_1' },
    });
    expect(notifications.emit).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'TASK_ASSIGNED',
        userId: 'user_2',
        taskId: 'task_1',
      }),
    );
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'TASK_UPDATED',
        metadata: expect.objectContaining({ changedFields: ['title', 'assigneeId', 'status'] }),
      }),
    );
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'TASK_ASSIGNED',
        metadata: expect.objectContaining({ assigneeId: 'user_2' }),
      }),
    );
  });

  it('no emite avisos ni auditoría cuando no hay cambios reales', async () => {
    const { service, notifications, audit } = createHarness({ task: previous });

    await service.update('acme', 'dev', 'task_1', { title: 'Vieja' }, 'user_1');

    expect(notifications.emit).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('no notifica cuando el responsable se asigna a sí mismo', async () => {
    const { service, notifications } = createHarness({ task: previous });

    await service.update('acme', 'dev', 'task_1', { assigneeId: 'user_1' }, 'user_1');

    expect(notifications.emit).not.toHaveBeenCalled();
  });

  it('valida que el nuevo responsable sea miembro del equipo', async () => {
    const { service, prisma } = createHarness({ task: previous, teamMember: null });

    await expect(
      service.update('acme', 'dev', 'task_1', { assigneeId: 'user_9' }, 'user_1'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.task.update).not.toHaveBeenCalled();
  });

  it('responde 404 si la tarea no es del equipo', async () => {
    const { service } = createHarness({ task: null });

    await expect(
      service.update('acme', 'dev', 'task_x', { title: 'Nueva' }, 'user_1'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('TasksService.remove', () => {
  it('borra hijos en orden, limpia archivos del almacén y audita', async () => {
    const { service, prisma, attachments, audit } = createHarness();

    await service.remove('acme', 'dev', 'user_1', 'task_1');

    expect(prisma.attachment.findMany).toHaveBeenCalledWith({
      where: { OR: [{ taskId: 'task_1' }, { subtask: { taskId: 'task_1' } }] },
      select: { storageKey: true },
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    const operations = prisma.$transaction.mock.calls[0]?.[0] as unknown[];
    expect(operations).toHaveLength(6);
    expect(prisma.comment.deleteMany).toHaveBeenCalledWith({
      where: { OR: [{ taskId: 'task_1' }, { subtask: { taskId: 'task_1' } }] },
    });
    expect(prisma.attachment.deleteMany).toHaveBeenCalledTimes(1);
    expect(prisma.subtaskDependency.deleteMany).toHaveBeenCalledTimes(2);
    expect(prisma.subtask.deleteMany).toHaveBeenCalledWith({ where: { taskId: 'task_1' } });
    expect(prisma.task.delete).toHaveBeenCalledWith({ where: { id: 'task_1' } });
    expect(attachments.removeStoredFiles).toHaveBeenCalledWith(['stored-1']);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'TASK_DELETED', entityId: 'task_1' }),
    );
  });

  it('no borra nada si la tarea no existe en el equipo', async () => {
    const { service, prisma } = createHarness({ task: null });

    await expect(service.remove('acme', 'dev', 'user_1', 'task_x')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
