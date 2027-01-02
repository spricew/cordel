import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { AuditService } from '../audit/audit.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { CommentsService } from './comments.service.js';

/* Mocks con la forma del cliente Prisma. Se valida la regla de
 * pertenencia (TeamMember para leer/escribir) y de autoría (solo el
 * autor edita o borra su comentario). */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */

/* eslint-disable @typescript-eslint/require-await */

const NOW = new Date('2026-01-15T12:00:00.000Z');

interface CommentRow {
  id: string;
  organizationId: string;
  teamId: string;
  taskId: string | null;
  subtaskId: string | null;
  authorId: string;
  body: string;
  createdAt: Date;
  updatedAt: Date;
}

function makeComment(overrides: Partial<CommentRow> = {}): CommentRow {
  return {
    id: 'comment_1',
    organizationId: 'org_1',
    teamId: 'team_1',
    taskId: 'task_1',
    subtaskId: null,
    authorId: 'user_author',
    body: 'Hola equipo',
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
  task?: { id: string; title: string } | null;
  subtask?: { id: string; title: string } | null;
  comment?: CommentRow | null;
  comments?: CommentRow[];
}

function createHarness(options: HarnessOptions = {}) {
  const state = {
    organization:
      options.organization === undefined ? { id: 'org_1', slug: 'acme' } : options.organization,
    team:
      options.team === undefined
        ? { id: 'team_1', organizationId: 'org_1', slug: 'dev' }
        : options.team,
    membership: options.membership === undefined ? { role: 'MEMBER' } : options.membership,
    teamMember: options.teamMember === undefined ? { role: 'MEMBER' } : options.teamMember,
    task: options.task === undefined ? { id: 'task_1', title: 'Tarea' } : options.task,
    subtask: options.subtask === undefined ? { id: 'sub_1', title: 'Subtarea' } : options.subtask,
    comment: options.comment === undefined ? makeComment() : options.comment,
    comments: options.comments ?? [makeComment()],
  };

  const prisma = {
    membership: { findFirst: vi.fn().mockImplementation(async () => state.membership) },
    organization: { findUnique: vi.fn().mockImplementation(async () => state.organization) },
    team: { findFirst: vi.fn().mockImplementation(async () => state.team) },
    teamMember: { findFirst: vi.fn().mockImplementation(async () => state.teamMember) },
    task: { findFirst: vi.fn().mockImplementation(async () => state.task) },
    subtask: { findFirst: vi.fn().mockImplementation(async () => state.subtask) },
    comment: {
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
        ...makeComment({
          id: 'comment_new',
          organizationId: data.organizationId as string,
          teamId: data.teamId as string,
          taskId: (data.taskId as string | null | undefined) ?? null,
          subtaskId: (data.subtaskId as string | null | undefined) ?? null,
          authorId: data.authorId as string,
          body: data.body as string,
        }),
      })),
      findFirst: vi.fn().mockImplementation(async () => state.comment),
      findMany: vi.fn().mockImplementation(async () => state.comments),
      update: vi.fn().mockImplementation(async ({ data }: { data: { body: string } }) => ({
        ...(state.comment ?? makeComment()),
        body: data.body,
        updatedAt: NOW,
      })),
      delete: vi.fn().mockResolvedValue(makeComment()),
    },
  };

  const audit = { record: vi.fn().mockResolvedValue(undefined) };

  const service = new CommentsService(
    prisma as unknown as PrismaService,
    audit as unknown as AuditService,
  );

  return { service, prisma, audit, state };
}

describe('CommentsService.create', () => {
  it('crea el comentario en la tarea con autor del token y auditoría', async () => {
    const { service, prisma, audit } = createHarness();
    const body = 'x'.repeat(90);

    const comment = await service.create('acme', 'dev', 'user_1', 'task_1', undefined, {
      body,
    });

    expect(comment).toMatchObject({
      id: 'comment_new',
      organizationId: 'org_1',
      teamId: 'team_1',
      taskId: 'task_1',
      subtaskId: null,
      authorId: 'user_1',
      body,
      createdAt: NOW.toISOString(),
    });
    expect(prisma.comment.create).toHaveBeenCalledWith({
      data: {
        organizationId: 'org_1',
        teamId: 'team_1',
        taskId: 'task_1',
        subtaskId: null,
        authorId: 'user_1',
        body,
      },
    });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'COMMENT_CREATED',
        entityId: 'comment_new',
        metadata: expect.objectContaining({
          taskId: 'task_1',
          taskTitle: 'Tarea',
          subtaskId: null,
          teamSlug: 'dev',
          bodyPreview: `${'x'.repeat(80)}…`,
        }),
      }),
    );
  });

  it('crea el comentario en la subtarea y lo deja sin taskId', async () => {
    const { service, prisma, audit } = createHarness();

    const comment = await service.create('acme', 'dev', 'user_1', 'task_1', 'sub_1', {
      body: 'Comentario de subtarea',
    });

    expect(comment).toMatchObject({ taskId: null, subtaskId: 'sub_1' });
    expect(prisma.comment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ taskId: null, subtaskId: 'sub_1' }),
    });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: expect.objectContaining({
          taskId: 'task_1',
          subtaskId: 'sub_1',
          subtaskTitle: 'Subtarea',
        }),
      }),
    );
  });

  it('exige pertenencia al equipo y recurso existente', async () => {
    const foreign = createHarness({ membership: null });
    await expect(
      foreign.service.create('acme', 'dev', 'user_1', 'task_1', undefined, { body: 'Hola' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(foreign.prisma.organization.findUnique).not.toHaveBeenCalled();

    const outsider = createHarness({ teamMember: null });
    await expect(
      outsider.service.create('acme', 'dev', 'user_1', 'task_1', undefined, { body: 'Hola' }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    const noTask = createHarness({ task: null });
    await expect(
      noTask.service.create('acme', 'dev', 'user_1', 'task_x', undefined, { body: 'Hola' }),
    ).rejects.toBeInstanceOf(NotFoundException);

    const noSubtask = createHarness({ subtask: null });
    await expect(
      noSubtask.service.create('acme', 'dev', 'user_1', 'task_1', 'sub_x', { body: 'Hola' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('CommentsService.list', () => {
  it('filtra por tarea o subtarea y ordena por creación ascendente', async () => {
    const { service, prisma } = createHarness({
      comments: [makeComment({ id: 'c1' }), makeComment({ id: 'c2' })],
    });

    const onTask = await service.list('acme', 'dev', 'user_1', 'task_1', undefined);
    expect(onTask.map((comment) => comment.id)).toEqual(['c1', 'c2']);
    expect(prisma.comment.findMany).toHaveBeenCalledWith({
      where: { taskId: 'task_1' },
      orderBy: { createdAt: 'asc' },
    });

    await service.list('acme', 'dev', 'user_1', 'task_1', 'sub_1');
    expect(prisma.comment.findMany).toHaveBeenLastCalledWith({
      where: { subtaskId: 'sub_1' },
      orderBy: { createdAt: 'asc' },
    });
  });

  it('no lista si no es miembro del equipo', async () => {
    const { service } = createHarness({ teamMember: null });
    await expect(service.list('acme', 'dev', 'user_1', 'task_1', undefined)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});

describe('CommentsService.update y remove', () => {
  it('solo el autor puede editar su comentario', async () => {
    const { service, prisma } = createHarness();

    const updated = await service.update('acme', 'dev', 'user_author', 'task_1', 'comment_1', {
      body: 'Editado',
    });
    expect(updated.body).toBe('Editado');
    expect(prisma.comment.update).toHaveBeenCalledWith({
      where: { id: 'comment_1' },
      data: { body: 'Editado' },
    });

    await expect(
      service.update('acme', 'dev', 'user_other', 'task_1', 'comment_1', { body: 'Ajeno' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('solo el autor puede borrar su comentario y se audita', async () => {
    const { service, prisma, audit } = createHarness();

    await expect(
      service.remove('acme', 'dev', 'user_other', 'task_1', 'comment_1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.comment.delete).not.toHaveBeenCalled();

    await service.remove('acme', 'dev', 'user_author', 'task_1', 'comment_1');
    expect(prisma.comment.delete).toHaveBeenCalledWith({ where: { id: 'comment_1' } });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'COMMENT_DELETED',
        entityId: 'comment_1',
        metadata: expect.objectContaining({ taskId: 'task_1', taskTitle: 'Tarea' }),
      }),
    );
  });

  it('404 si el comentario no cuelga de la tarea pedida', async () => {
    const { service } = createHarness({ comment: null });
    await expect(
      service.update('acme', 'dev', 'user_author', 'task_1', 'comment_x', { body: 'Editado' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.remove('acme', 'dev', 'user_author', 'task_1', 'comment_x'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
