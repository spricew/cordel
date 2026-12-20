import { cache } from 'react';
import type {
  MembershipWithUser,
  Organization,
  Permission,
  Role,
  Subtask,
  Task,
  Team,
  TeamMemberWithUser,
} from '@cordel/types';

import {
  isEffectivePermissions,
  isMembershipWithUserList,
  isOrganization,
  isSubtaskList,
  isTaskList,
  isTeam,
  isTeamMemberWithUserList,
} from '@/lib/api-guards';
import { fetchTyped, type FetchJsonResult } from '@/lib/api-json';

export type TeamTasksAccess = 'member' | 'not-member' | 'error';

export interface TeamDetailData {
  organization: Organization;
  team: Team;
  currentUserId: string;
  organizationRole: Role;
  teamRole: Role | null;
  effectiveRole: Role;
  permissions: Permission[];
  canUpdateTeam: boolean;
  canDeleteTeam: boolean;
  canManageMembers: boolean;
  canCreateTask: boolean;
  canUpdateTask: boolean;
  canDeleteTask: boolean;
  canCreateSubtask: boolean;
  canUpdateSubtask: boolean;
  members: TeamMemberWithUser[];
  organizationMembers: MembershipWithUser[];
  tasks: Task[] | null;
  tasksAccess: TeamTasksAccess;
  subtasks: Subtask[] | null;
  subtasksAccess: TeamTasksAccess;
  renderedAt: number;
}

export type GetTeamDetailResult =
  | { readonly ok: true; readonly data: TeamDetailData }
  | {
      readonly ok: false;
      readonly reason:
        'unauthorized' | 'not-found' | 'forbidden' | 'unavailable' | 'invalid-response';
    };

function failureReason(
  result: FetchJsonResult<unknown>,
): Exclude<GetTeamDetailResult, { ok: true }>['reason'] {
  if (result.ok) return 'unavailable';
  if (result.reason === 'unauthorized') return 'unauthorized';
  if (result.reason === 'not-found') return 'not-found';
  if (result.reason === 'forbidden') return 'forbidden';
  if (result.reason === 'invalid-response') return 'invalid-response';
  return 'unavailable';
}

/**
 * Carga el equipo con su organización, miembros y permisos efectivos.
 * Las tareas se consultan aparte porque el aislamiento estricto por
 * equipo devuelve 403 a quien pertenece a la organización pero no al
 * equipo; ese caso se muestra como "sin acceso", no como error de carga.
 */
export const getTeamDetail = cache(
  async (
    orgSlug: string,
    teamSlug: string,
    currentUserId: string,
  ): Promise<GetTeamDetailResult> => {
    const encodedOrg = encodeURIComponent(orgSlug);
    const encodedTeam = encodeURIComponent(teamSlug);

    const [orgResult, teamResult, membersResult, orgMembersResult, permissionsResult] =
      await Promise.all([
        fetchTyped(`/api/v1/organizations/${encodedOrg}`, isOrganization),
        fetchTyped(`/api/v1/organizations/${encodedOrg}/teams/${encodedTeam}`, isTeam),
        fetchTyped(
          `/api/v1/organizations/${encodedOrg}/teams/${encodedTeam}/members`,
          isTeamMemberWithUserList,
        ),
        fetchTyped(`/api/v1/organizations/${encodedOrg}/members`, isMembershipWithUserList),
        fetchTyped(
          `/api/v1/organizations/${encodedOrg}/teams/${encodedTeam}/effective-role`,
          isEffectivePermissions,
        ),
      ]);

    const primaryResults = [
      orgResult,
      teamResult,
      membersResult,
      orgMembersResult,
      permissionsResult,
    ];
    const primaryFailure = primaryResults.find((result) => !result.ok);

    if (primaryFailure !== undefined && !primaryFailure.ok) {
      return { ok: false, reason: failureReason(primaryFailure) };
    }

    if (
      !orgResult.ok ||
      !teamResult.ok ||
      !membersResult.ok ||
      !orgMembersResult.ok ||
      !permissionsResult.ok
    ) {
      return { ok: false, reason: 'unavailable' };
    }

    const tasksResult = await fetchTyped(
      `/api/v1/organizations/${encodedOrg}/teams/${encodedTeam}/tasks`,
      isTaskList,
    );

    let tasks: Task[] | null = null;
    let tasksAccess: TeamTasksAccess = 'error';

    if (tasksResult.ok) {
      tasks = tasksResult.data;
      tasksAccess = 'member';
    } else if (tasksResult.reason === 'forbidden') {
      tasksAccess = 'not-member';
    } else if (tasksResult.reason === 'unauthorized') {
      return { ok: false, reason: 'unauthorized' };
    } else if (tasksResult.reason === 'not-found') {
      return { ok: false, reason: 'not-found' };
    }

    // Las subtareas se piden por tarea: la API no las incluye en el
    // listado y el aislamiento exige ser miembro del equipo.
    let subtasks: Subtask[] | null = null;
    let subtasksAccess: TeamTasksAccess = 'error';

    if (tasks !== null) {
      const subtaskResults = await Promise.all(
        tasks.map((task) =>
          fetchTyped(
            `/api/v1/organizations/${encodedOrg}/teams/${encodedTeam}/tasks/${encodeURIComponent(task.id)}/subtasks`,
            isSubtaskList,
          ),
        ),
      );

      if (subtaskResults.every((result) => result.ok)) {
        subtasks = subtaskResults.flatMap((result) => (result.ok ? result.data : []));
        subtasksAccess = 'member';
      } else {
        const unauthorized = subtaskResults.some(
          (result) => !result.ok && result.reason === 'unauthorized',
        );
        const notFound = subtaskResults.some(
          (result) => !result.ok && result.reason === 'not-found',
        );

        if (unauthorized) return { ok: false, reason: 'unauthorized' };
        if (notFound) return { ok: false, reason: 'not-found' };
      }
    }

    const permissions = permissionsResult.data;

    return {
      ok: true,
      data: {
        organization: orgResult.data,
        team: teamResult.data,
        currentUserId,
        organizationRole: permissions.organizationRole,
        teamRole: permissions.teamRole,
        effectiveRole: permissions.effectiveRole,
        permissions: permissions.permissions,
        canUpdateTeam: permissions.permissions.includes('team:update'),
        canDeleteTeam: permissions.permissions.includes('team:delete'),
        canManageMembers: permissions.permissions.includes('team:manage_members'),
        canCreateTask: permissions.permissions.includes('task:create'),
        canUpdateTask: permissions.permissions.includes('task:update'),
        canDeleteTask: permissions.permissions.includes('task:delete'),
        canCreateSubtask: permissions.permissions.includes('subtask:create'),
        canUpdateSubtask: permissions.permissions.includes('subtask:update'),
        members: membersResult.data,
        organizationMembers: orgMembersResult.data,
        tasks,
        tasksAccess,
        subtasks,
        subtasksAccess,
        renderedAt: Date.now(),
      },
    };
  },
);
