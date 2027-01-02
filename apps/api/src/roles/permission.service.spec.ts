import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { EffectivePermissions, Permission, Role } from '@cordel/types';
import { PermissionService } from './permission.service.js';
import { PERMISSIONS_BY_ROLE, type RolesService } from './roles.service.js';

/* Reglas de PermissionService: matriz por rol + concesión condicional
 * de subtareas al responsable de la tarea (ADR 002). RolesService se
 * sustituye por un mock para aislar la capa de reglas. */

function resolved(role: Role): EffectivePermissions {
  return {
    organizationRole: role,
    teamRole: null,
    effectiveRole: role,
    permissions: PERMISSIONS_BY_ROLE[role],
  };
}

function createHarness(resolution: EffectivePermissions | null) {
  const resolve = vi.fn().mockResolvedValue(resolution);
  const service = new PermissionService({ resolve } as unknown as RolesService);
  return { service, resolve };
}

describe('PermissionService.assert', () => {
  it('lanza 404 si el usuario no es miembro de la organización', async () => {
    const { service } = createHarness(null);
    await expect(service.assert('user_1', 'org_1', 'team_1', 'task:create')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('permite los permisos de la matriz del rol y los devuelve', async () => {
    const { service, resolve } = createHarness(resolved('ADMIN'));

    const effective = await service.assert('user_1', 'org_1', 'team_1', 'task:delete');

    expect(resolve).toHaveBeenCalledWith('user_1', 'org_1', 'team_1');
    expect(effective).toEqual(resolved('ADMIN'));
  });

  it('MEMBER no puede acciones de tarea salvo la concesión condicional de subtareas', async () => {
    const { service } = createHarness(resolved('MEMBER'));

    await expect(service.assert('user_1', 'org_1', 'team_1', 'task:create')).rejects.toBeInstanceOf(
      ForbiddenException,
    );

    for (const permission of ['subtask:create', 'subtask:update'] as Permission[]) {
      await expect(
        service.assert('user_1', 'org_1', 'team_1', permission, { assigneeId: 'user_1' }),
      ).resolves.toEqual(resolved('MEMBER'));
      await expect(
        service.assert('user_1', 'org_1', 'team_1', permission, { assigneeId: 'user_2' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(service.assert('user_1', 'org_1', 'team_1', permission)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    }
  });

  it('la concesión condicional no aplica a permisos task:* aunque sea responsable', async () => {
    const { service } = createHarness(resolved('MEMBER'));

    await expect(
      service.assert('user_1', 'org_1', 'team_1', 'task:update', { assigneeId: 'user_1' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('un rol con la matriz completa pasa sin necesitar el responsable', async () => {
    const { service } = createHarness(resolved('OWNER'));

    await expect(
      service.assert('user_1', 'org_1', 'team_1', 'subtask:update', { assigneeId: 'otro' }),
    ).resolves.toEqual(resolved('OWNER'));
  });
});
