import type { PrismaService } from '../prisma/prisma.service.js';
import { ALL_PERMISSIONS, PERMISSIONS_BY_ROLE, RolesService } from './roles.service.js';

/* Matriz RBAC del ADR 002 y precedencia del rol de equipo sobre el de
 * organización. Los mocks imitan membership/teamMember de Prisma. */

/* eslint-disable @typescript-eslint/require-await */

interface HarnessOptions {
  membership?: { role: 'OWNER' | 'ADMIN' | 'MEMBER' } | null;
  teamMember?: { role: 'OWNER' | 'ADMIN' | 'MEMBER' } | null;
}

function createHarness(options: HarnessOptions = {}) {
  const state = {
    membership: options.membership === undefined ? null : options.membership,
    teamMember: options.teamMember === undefined ? null : options.teamMember,
  };
  const prisma = {
    membership: { findFirst: vi.fn().mockImplementation(async () => state.membership) },
    teamMember: { findFirst: vi.fn().mockImplementation(async () => state.teamMember) },
  };
  const service = new RolesService(prisma as unknown as PrismaService);
  return { service, prisma, state };
}

describe('RolesService.resolve', () => {
  it('devuelve null si no hay ni Membership ni TeamMember', async () => {
    const { service } = createHarness();
    await expect(service.resolve('user_1', 'org_1', 'team_1')).resolves.toBeNull();
  });

  it('sin teamId ignora TeamMember y resuelve con el rol de la organización', async () => {
    const { service, prisma } = createHarness({ membership: { role: 'ADMIN' } });

    const resolved = await service.resolve('user_1', 'org_1', null);

    expect(prisma.teamMember.findFirst).not.toHaveBeenCalled();
    expect(resolved).toEqual({
      organizationRole: 'ADMIN',
      teamRole: null,
      effectiveRole: 'ADMIN',
      permissions: PERMISSIONS_BY_ROLE.ADMIN,
    });
    expect(resolved?.permissions).not.toEqual(ALL_PERMISSIONS);
    expect(resolved?.permissions).not.toContain('organization:delete');
    expect(resolved?.permissions).not.toContain('team:delete');
    expect(resolved?.permissions).toContain('organization:update');
    expect(resolved?.permissions).toContain('audit:read');
  });

  it('OWNER tiene la matriz completa y MEMBER queda vacío', async () => {
    const owner = createHarness({ membership: { role: 'OWNER' } });
    const ownerResolved = await owner.service.resolve('user_1', 'org_1', null);
    expect(ownerResolved?.permissions).toContain('organization:delete');
    expect(ownerResolved?.permissions).toContain('team:delete');

    const member = createHarness({ membership: { role: 'MEMBER' } });
    const memberResolved = await member.service.resolve('user_1', 'org_1', null);
    expect(memberResolved).toEqual({
      organizationRole: 'MEMBER',
      teamRole: null,
      effectiveRole: 'MEMBER',
      permissions: [],
    });
  });

  it('el rol de equipo tiene precedencia sobre el de la organización', async () => {
    const elevated = createHarness({
      membership: { role: 'MEMBER' },
      teamMember: { role: 'ADMIN' },
    });
    const elevatedResolved = await elevated.service.resolve('user_1', 'org_1', 'team_1');
    expect(elevatedResolved).toMatchObject({
      organizationRole: 'MEMBER',
      teamRole: 'ADMIN',
      effectiveRole: 'ADMIN',
    });
    expect(elevatedResolved?.permissions).toContain('task:delete');

    const demoted = createHarness({
      membership: { role: 'OWNER' },
      teamMember: { role: 'MEMBER' },
    });
    const demotedResolved = await demoted.service.resolve('user_1', 'org_1', 'team_1');
    expect(demotedResolved).toEqual({
      organizationRole: 'OWNER',
      teamRole: 'MEMBER',
      effectiveRole: 'MEMBER',
      permissions: [],
    });
    expect(demoted.prisma.teamMember.findFirst).toHaveBeenCalledWith({
      where: { userId: 'user_1', teamId: 'team_1' },
    });
  });

  it('si solo hay TeamMember (sin Membership) usa su rol como rol de organización', async () => {
    const { service } = createHarness({ teamMember: { role: 'ADMIN' } });

    await expect(service.resolve('user_1', 'org_1', 'team_1')).resolves.toEqual({
      organizationRole: 'ADMIN',
      teamRole: 'ADMIN',
      effectiveRole: 'ADMIN',
      permissions: PERMISSIONS_BY_ROLE.ADMIN,
    });
  });
});
