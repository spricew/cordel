import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { EffectivePermissions, Role } from '@cordel/types';
import type { AttachmentsService } from '../attachments/attachments.service.js';
import type { AuditService } from '../audit/audit.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { RolesService } from '../roles/roles.service.js';
import { TeamsService } from './teams.service.js';

/* Mocks con la forma del cliente Prisma. Se cubren altas, membresía,
 * cambios de rol, borrado en cascada y resolución de permisos. */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */

/* eslint-disable @typescript-eslint/require-await */

const NOW = new Date('2026-01-15T12:00:00.000Z');

interface TeamRow {
  id: string;
  organizationId: string;
  name: string;
  slug: string;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface MemberRow {
  teamId: string;
  userId: string;
  role: Role;
  createdAt: Date;
  updatedAt: Date;
  user: { id: string; email: string; name: string };
}

function makeTeam(overrides: Partial<TeamRow> = {}): TeamRow {
  return {
    id: 'team_1',
    organizationId: 'org_1',
    name: 'Equipo',
    slug: 'dev',
    description: null,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

function makeMember(overrides: Partial<MemberRow> = {}): MemberRow {
  return {
    teamId: 'team_1',
    userId: 'user_2',
    role: 'MEMBER',
    createdAt: NOW,
    updatedAt: NOW,
    user: { id: 'user_2', email: 'ana@cordel.test', name: 'Ana' },
    ...overrides,
  };
}

interface HarnessOptions {
  membership?: {
    organizationId: string;
    organization: { id: string; name: string; slug: string };
  } | null;
  targetMembership?: { userId: string } | null;
  team?: TeamRow | null;
  teams?: TeamRow[];
  members?: MemberRow[];
  existingMember?: MemberRow | null;
  memberIdsInOrg?: number;
  tasksCount?: number;
  attachments?: Array<{ storageKey: string }>;
  resolved?: EffectivePermissions | null;
}

function createHarness(options: HarnessOptions = {}) {
  const state = {
    membership:
      options.membership === undefined
        ? {
            organizationId: 'org_1',
            organization: { id: 'org_1', name: 'Acme', slug: 'acme' },
          }
        : options.membership,
    targetMembership:
      options.targetMembership === undefined ? { userId: 'user_2' } : options.targetMembership,
    team: options.team === undefined ? makeTeam() : options.team,
    teams: options.teams ?? [makeTeam()],
    members: options.members ?? [makeMember()],
    existingMember: options.existingMember === undefined ? null : options.existingMember,
    memberIdsInOrg: options.memberIdsInOrg ?? 0,
    tasksCount: options.tasksCount ?? 0,
    attachments: options.attachments ?? [],
    resolved: options.resolved === undefined ? null : options.resolved,
  };

  const prisma = {
    membership: {
      findFirst: vi
        .fn()
        .mockImplementation(async ({ where }: { where: { organization?: unknown } }) =>
          where.organization !== undefined ? state.membership : state.targetMembership,
        ),
      count: vi.fn().mockImplementation(async () => state.memberIdsInOrg),
    },
    team: {
      findFirst: vi.fn().mockImplementation(async () => state.team),
      findMany: vi.fn().mockImplementation(async () => state.teams),
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
        ...makeTeam({
          id: 'team_new',
          organizationId: data.organizationId as string,
          name: data.name as string,
          slug: data.slug as string,
          description: (data.description as string | null | undefined) ?? null,
        }),
      })),
      update: vi.fn().mockImplementation(async ({ data }: { data: Partial<TeamRow> }) => ({
        ...(state.team ?? makeTeam()),
        ...data,
        updatedAt: NOW,
      })),
      delete: vi.fn().mockResolvedValue(makeTeam()),
    },
    teamMember: {
      findMany: vi.fn().mockImplementation(async () => state.members),
      findFirst: vi.fn().mockImplementation(async () => state.existingMember),
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
        ...makeMember({
          teamId: data.teamId as string,
          userId: data.userId as string,
          role: data.role as Role,
        }),
      })),
      update: vi.fn().mockImplementation(async ({ data }: { data: { role: Role } }) => ({
        ...(state.existingMember ?? makeMember()),
        role: data.role,
        updatedAt: NOW,
      })),
      delete: vi.fn().mockResolvedValue(makeMember()),
      deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    task: {
      count: vi.fn().mockImplementation(async () => state.tasksCount),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
    attachment: {
      findMany: vi.fn().mockImplementation(async () => state.attachments),
      deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
    notification: { deleteMany: vi.fn().mockResolvedValue({ count: 0 }) },
    comment: { deleteMany: vi.fn().mockResolvedValue({ count: 0 }) },
    subtask: { deleteMany: vi.fn().mockResolvedValue({ count: 0 }) },
    subtaskDependency: { deleteMany: vi.fn().mockResolvedValue({ count: 0 }) },
    $transaction: vi
      .fn()
      .mockImplementation(async (operations: Promise<unknown>[]) => Promise.all(operations)),
  };

  const roles = { resolve: vi.fn().mockImplementation(async () => state.resolved) };
  const audit = { record: vi.fn().mockResolvedValue(undefined) };
  const attachments = { removeStoredFiles: vi.fn().mockResolvedValue(undefined) };

  const service = new TeamsService(
    prisma as unknown as PrismaService,
    roles as unknown as RolesService,
    audit as unknown as AuditService,
    attachments as unknown as AttachmentsService,
  );

  return { service, prisma, roles, audit, attachments, state };
}

describe('TeamsService.create', () => {
  it('crea el equipo con el actor como OWNER y el resto como MEMBER', async () => {
    const { service, prisma, audit } = createHarness({
      team: null,
      memberIdsInOrg: 1,
    });

    const team = await service.create(
      'acme',
      {
        name: 'Equipo Nuevo',
        slug: 'nuevo',
        description: 'Descripción',
        memberIds: ['user_2', 'user_2', 'user_1'],
      },
      'user_1',
    );

    expect(team).toMatchObject({
      id: 'team_new',
      organizationId: 'org_1',
      name: 'Equipo Nuevo',
      slug: 'nuevo',
      description: 'Descripción',
    });
    expect(prisma.membership.count).toHaveBeenCalledWith({
      where: { organizationId: 'org_1', userId: { in: ['user_2'] } },
    });
    expect(prisma.team.create).toHaveBeenCalledWith({
      data: {
        name: 'Equipo Nuevo',
        slug: 'nuevo',
        description: 'Descripción',
        organizationId: 'org_1',
        members: {
          create: [
            { userId: 'user_1', role: 'OWNER' },
            { userId: 'user_2', role: 'MEMBER' },
          ],
        },
      },
    });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'TEAM_CREATED',
        metadata: expect.objectContaining({ slug: 'nuevo', memberCount: 2 }),
      }),
    );
  });

  it('rechaza organización ajena, slug duplicado y miembros externos', async () => {
    const noMembership = createHarness({ membership: null });
    await expect(
      noMembership.service.create('acme', { name: 'Equipo', slug: 'equipo' }, 'user_1'),
    ).rejects.toBeInstanceOf(NotFoundException);

    const duplicate = createHarness({ team: makeTeam({ slug: 'dev' }) });
    await expect(
      duplicate.service.create('acme', { name: 'Equipo', slug: 'dev' }, 'user_1'),
    ).rejects.toBeInstanceOf(ConflictException);

    const outsiders = createHarness({ team: null, memberIdsInOrg: 0 });
    await expect(
      outsiders.service.create(
        'acme',
        { name: 'Equipo', slug: 'equipo', memberIds: ['user_2'] },
        'user_1',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(outsiders.prisma.team.create).not.toHaveBeenCalled();
  });
});

describe('TeamsService.list y findBySlug', () => {
  it('lista los equipos de la organización ordenados por slug', async () => {
    const { service, prisma } = createHarness({
      teams: [makeTeam({ id: 't2', slug: 'qa' }), makeTeam({ id: 't1', slug: 'dev' })],
    });

    const teams = await service.list('acme', 'user_1');

    expect(teams.map((team) => team.id)).toEqual(['t2', 't1']);
    expect(prisma.team.findMany).toHaveBeenCalledWith({
      where: { organizationId: 'org_1' },
      orderBy: { slug: 'asc' },
    });
  });

  it('responde 404 si el equipo no existe o la organización es ajena', async () => {
    const foreign = createHarness({ membership: null });
    await expect(foreign.service.list('acme', 'user_1')).rejects.toBeInstanceOf(NotFoundException);

    const missing = createHarness({ team: null });
    await expect(missing.service.findBySlug('acme', 'fantasma', 'user_1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});

describe('TeamsService.update', () => {
  it('actualiza solo los campos enviados y audita los valores previos', async () => {
    const { service, prisma, audit } = createHarness();

    const updated = await service.update('acme', 'dev', { name: 'Nuevo nombre' }, 'user_1');

    expect(updated.name).toBe('Nuevo nombre');
    expect(prisma.team.update).toHaveBeenCalledWith({
      where: { id: 'team_1' },
      data: { name: 'Nuevo nombre' },
    });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'TEAM_UPDATED',
        metadata: expect.objectContaining({
          previousName: 'Equipo',
          previousDescription: null,
          slug: 'dev',
        }),
      }),
    );
  });

  it('404 si el equipo no está en la organización', async () => {
    const { service } = createHarness({ team: null });
    await expect(
      service.update('acme', 'fantasma', { name: 'X' }, 'user_1'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('TeamsService.remove', () => {
  it('borra en cascada y limpia archivos y auditoría', async () => {
    const { service, prisma, attachments, audit } = createHarness({
      tasksCount: 3,
      attachments: [{ storageKey: 'a-1' }, { storageKey: 'a-2' }],
    });

    await service.remove('acme', 'dev', 'user_1');

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    const operations = prisma.$transaction.mock.calls[0]?.[0] as unknown[];
    expect(operations).toHaveLength(8);
    expect(prisma.subtaskDependency.deleteMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { subtask: { task: { organizationId: 'org_1', teamId: 'team_1' } } },
          { dependsOn: { task: { organizationId: 'org_1', teamId: 'team_1' } } },
        ],
      },
    });
    expect(prisma.notification.deleteMany).toHaveBeenCalledTimes(1);
    expect(prisma.comment.deleteMany).toHaveBeenCalledWith({
      where: { organizationId: 'org_1', teamId: 'team_1' },
    });
    expect(prisma.attachment.deleteMany).toHaveBeenCalledWith({
      where: { organizationId: 'org_1', teamId: 'team_1' },
    });
    expect(prisma.subtask.deleteMany).toHaveBeenCalledTimes(1);
    expect(prisma.task.deleteMany).toHaveBeenCalledTimes(1);
    expect(prisma.teamMember.deleteMany).toHaveBeenCalledWith({
      where: { teamId: 'team_1' },
    });
    expect(prisma.team.delete).toHaveBeenCalledWith({ where: { id: 'team_1' } });
    expect(attachments.removeStoredFiles).toHaveBeenCalledWith(['a-1', 'a-2']);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'TEAM_DELETED',
        metadata: expect.objectContaining({ taskCount: 3 }),
      }),
    );
  });
});

describe('TeamsService.findMembers', () => {
  it('lista miembros con usuario ordenados por antigüedad', async () => {
    const { service, prisma } = createHarness();
    const members = await service.findMembers('acme', 'dev', 'user_1');
    expect(members).toHaveLength(1);
    expect(members[0]).toMatchObject({
      teamId: 'team_1',
      userId: 'user_2',
      role: 'MEMBER',
      user: { email: 'ana@cordel.test' },
      createdAt: NOW.toISOString(),
    });
    expect(prisma.teamMember.findMany).toHaveBeenCalledWith({
      where: { teamId: 'team_1' },
      include: { user: true },
      orderBy: { createdAt: 'asc' },
    });
  });
});

describe('TeamsService.addMember', () => {
  it('rechaza usuarios fuera de la org y duplicados', async () => {
    const outside = createHarness({ targetMembership: null });
    await expect(
      outside.service.addMember('acme', 'dev', { userId: 'user_9', role: 'MEMBER' }, 'user_1'),
    ).rejects.toBeInstanceOf(BadRequestException);

    const existingMember = createHarness({ existingMember: makeMember() });
    await expect(
      existingMember.service.addMember(
        'acme',
        'dev',
        { userId: 'user_2', role: 'MEMBER' },
        'user_1',
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(existingMember.prisma.teamMember.create).not.toHaveBeenCalled();
  });

  it('agrega al miembro y audita', async () => {
    const { service, prisma, audit } = createHarness();

    const member = await service.addMember(
      'acme',
      'dev',
      { userId: 'user_2', role: 'ADMIN' },
      'user_1',
    );

    expect(member).toMatchObject({ teamId: 'team_1', userId: 'user_2', role: 'ADMIN' });
    expect(prisma.teamMember.create).toHaveBeenCalledWith({
      data: { teamId: 'team_1', userId: 'user_2', role: 'ADMIN' },
      include: { user: true },
    });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'TEAM_MEMBER_ADDED',
        entityId: 'team_1:user_2',
      }),
    );
  });
});

describe('TeamsService.updateMemberRole', () => {
  it('404 si el miembro no está en el equipo y 409 si es OWNER', async () => {
    const missing = createHarness();
    await expect(
      missing.service.updateMemberRole('acme', 'dev', 'user_9', { role: 'ADMIN' }, 'user_1'),
    ).rejects.toBeInstanceOf(NotFoundException);

    const owner = createHarness({ existingMember: makeMember({ role: 'OWNER' }) });
    await expect(
      owner.service.updateMemberRole('acme', 'dev', 'user_2', { role: 'ADMIN' }, 'user_1'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('no escribe ni audita si el rol no cambia', async () => {
    const { service, prisma, audit } = createHarness({ existingMember: makeMember() });

    const same = await service.updateMemberRole(
      'acme',
      'dev',
      'user_2',
      { role: 'MEMBER' },
      'user_1',
    );

    expect(same.role).toBe('MEMBER');
    expect(prisma.teamMember.update).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('cambia el rol y audita el antes/después', async () => {
    const { service, prisma, audit } = createHarness({ existingMember: makeMember() });

    const updated = await service.updateMemberRole(
      'acme',
      'dev',
      'user_2',
      { role: 'ADMIN' },
      'user_1',
    );

    expect(updated.role).toBe('ADMIN');
    expect(prisma.teamMember.update).toHaveBeenCalledWith({
      where: { teamId_userId: { teamId: 'team_1', userId: 'user_2' } },
      data: { role: 'ADMIN' },
      include: { user: true },
    });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'TEAM_MEMBER_ROLE_CHANGED',
        metadata: expect.objectContaining({ from: 'MEMBER', to: 'ADMIN' }),
      }),
    );
  });
});

describe('TeamsService.removeMember', () => {
  it('404 si no es miembro y 409 si intenta quitar al OWNER', async () => {
    const missing = createHarness();
    await expect(
      missing.service.removeMember('acme', 'dev', 'user_9', 'user_1'),
    ).rejects.toBeInstanceOf(NotFoundException);

    const owner = createHarness({ existingMember: makeMember({ role: 'OWNER' }) });
    await expect(
      owner.service.removeMember('acme', 'dev', 'user_2', 'user_1'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(owner.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('libera sus tareas, borra la membresía y audita', async () => {
    const { service, prisma, audit } = createHarness({ existingMember: makeMember() });

    await service.removeMember('acme', 'dev', 'user_2', 'user_1');

    expect(prisma.task.updateMany).toHaveBeenCalledWith({
      where: { teamId: 'team_1', assigneeId: 'user_2' },
      data: { assigneeId: null },
    });
    expect(prisma.teamMember.delete).toHaveBeenCalledWith({
      where: { teamId_userId: { teamId: 'team_1', userId: 'user_2' } },
    });
    expect(prisma.$transaction.mock.calls[0]?.[0]).toHaveLength(2);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'TEAM_MEMBER_REMOVED',
        metadata: expect.objectContaining({ email: 'ana@cordel.test', role: 'MEMBER' }),
      }),
    );
  });
});

describe('TeamsService.myEffectivePermissions', () => {
  it('resuelve permisos con los ids de la org y del equipo', async () => {
    const resolved: EffectivePermissions = {
      organizationRole: 'MEMBER',
      teamRole: 'MEMBER',
      effectiveRole: 'MEMBER',
      permissions: [],
    };
    const { service, roles } = createHarness({ resolved });

    await expect(service.myEffectivePermissions('acme', 'dev', 'user_1')).resolves.toEqual(
      resolved,
    );
    expect(roles.resolve).toHaveBeenCalledWith('user_1', 'org_1', 'team_1');
  });

  it('404 si el resolver no encuentra membresía', async () => {
    const { service } = createHarness({ resolved: null });
    await expect(service.myEffectivePermissions('acme', 'dev', 'user_1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
