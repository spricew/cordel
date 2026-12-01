import type {
  EffectivePermissions,
  MembershipWithUser,
  Organization,
  OrganizationOverview,
  Subtask,
  Task,
  Team,
  TeamMemberWithUser,
} from '@cordel/types';

import type { ApiResult } from '@/api/client';
import {
  isEffectivePermissions,
  isMembershipWithUserList,
  isOrganization,
  isOrganizationOverviewList,
  isRecord,
  isSubtaskList,
  isTask,
  isTaskList,
  isTeam,
  isTeamList,
  isTeamMemberWithUserList,
} from '@/api/guards';
import { getOrganization, listMyOrganizations, listOrganizationMembers } from '@/api/organizations';
import { getTask, listSubtasks, listTasks } from '@/api/tasks';
import { getEffectivePermissions, getTeam, listTeamMembers, listTeams } from '@/api/teams';
import { combine } from '@/lib/combine';

/*
 * Repositorio del flujo principal. Une las llamadas de @/api en los
 * modelos que necesita cada pantalla y expone, para cada uno, la clave y
 * el guard con que se guarda en la caché offline. Las pantallas no saben
 * de dónde vienen los datos: solo usan estos loaders con useApiResource.
 */
export interface CachePolicy<T> {
  key: string;
  guard: (value: unknown) => value is T;
}

export interface OrganizationDetail {
  organization: Organization;
  teams: Team[];
  members: MembershipWithUser[];
}

export interface TeamDetail {
  team: Team;
  members: TeamMemberWithUser[];
  permissions: EffectivePermissions;
  /* null cuando la persona es de la organización pero no del equipo:
   * el aislamiento por equipo responde 403 a la lista de tareas. */
  tasks: Task[] | null;
}

export interface TaskDetail {
  task: Task;
  members: TeamMemberWithUser[];
  permissions: EffectivePermissions;
  subtasks: Subtask[];
}

export function isOrganizationDetail(value: unknown): value is OrganizationDetail {
  return (
    isRecord(value) &&
    isOrganization(value.organization) &&
    isTeamList(value.teams) &&
    isMembershipWithUserList(value.members)
  );
}

export function isTeamDetail(value: unknown): value is TeamDetail {
  return (
    isRecord(value) &&
    isTeam(value.team) &&
    isTeamMemberWithUserList(value.members) &&
    isEffectivePermissions(value.permissions) &&
    (value.tasks === null || isTaskList(value.tasks))
  );
}

export function isTaskDetail(value: unknown): value is TaskDetail {
  return (
    isRecord(value) &&
    isTask(value.task) &&
    isTeamMemberWithUserList(value.members) &&
    isEffectivePermissions(value.permissions) &&
    isSubtaskList(value.subtasks)
  );
}

export const cachePolicies = {
  organizations: (): CachePolicy<OrganizationOverview[]> => ({
    key: 'organizations',
    guard: isOrganizationOverviewList,
  }),
  organization: (orgSlug: string): CachePolicy<OrganizationDetail> => ({
    key: `organization:${orgSlug}`,
    guard: isOrganizationDetail,
  }),
  team: (orgSlug: string, teamSlug: string): CachePolicy<TeamDetail> => ({
    key: `team:${orgSlug}/${teamSlug}`,
    guard: isTeamDetail,
  }),
  task: (orgSlug: string, teamSlug: string, taskId: string): CachePolicy<TaskDetail> => ({
    key: `task:${orgSlug}/${teamSlug}/${taskId}`,
    guard: isTaskDetail,
  }),
};

export function loadOrganizations(): Promise<ApiResult<OrganizationOverview[]>> {
  return listMyOrganizations();
}

export async function loadOrganizationDetail(
  orgSlug: string,
): Promise<ApiResult<OrganizationDetail>> {
  const result = await combine([
    getOrganization(orgSlug),
    listTeams(orgSlug),
    listOrganizationMembers(orgSlug),
  ] as const);
  if (!result.ok) return result;
  const [organization, teams, members] = result.data;
  return { ok: true, data: { organization, teams, members } };
}

export async function loadTeamDetail(
  orgSlug: string,
  teamSlug: string,
): Promise<ApiResult<TeamDetail>> {
  const [base, tasks] = await Promise.all([
    combine([
      getTeam(orgSlug, teamSlug),
      listTeamMembers(orgSlug, teamSlug),
      getEffectivePermissions(orgSlug, teamSlug),
    ] as const),
    listTasks(orgSlug, teamSlug),
  ]);
  if (!base.ok) return base;
  if (!tasks.ok && tasks.error.reason !== 'forbidden') return tasks;

  const [team, members, permissions] = base.data;
  return { ok: true, data: { team, members, permissions, tasks: tasks.ok ? tasks.data : null } };
}

export async function loadTaskDetail(
  orgSlug: string,
  teamSlug: string,
  taskId: string,
): Promise<ApiResult<TaskDetail>> {
  const result = await combine([
    getTask(orgSlug, teamSlug, taskId),
    listTeamMembers(orgSlug, teamSlug),
    getEffectivePermissions(orgSlug, teamSlug),
    listSubtasks(orgSlug, teamSlug, taskId),
  ] as const);
  if (!result.ok) return result;
  const [task, members, permissions, subtasks] = result.data;
  return { ok: true, data: { task, members, permissions, subtasks } };
}
