import type {
  AcceptedInvitation,
  EffectivePermissions,
  MembershipWithUser,
  Organization,
  OrganizationOverview,
  Priority,
  Role,
  Subtask,
  Task,
  TaskStatus,
  Team,
  TeamMemberWithUser,
  UserSummary,
} from '@cordel/types';

import type { CreatedOrganization, LoggedUser, StoredSession } from './auth';

/*
 * Guards de forma para las respuestas de la API. La app nunca confía
 * en un JSON sin comprobarlo, igual que apps/web/lib/api-guards.ts.
 */
type UnknownRecord = Record<string, unknown>;

const ROLES: readonly Role[] = ['OWNER', 'ADMIN', 'MEMBER'];
const STATUSES: readonly TaskStatus[] = ['PENDING', 'IN_PROGRESS', 'DONE', 'BLOCKED'];
const PRIORITIES: readonly Priority[] = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

export function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function listOf<T>(guard: (value: unknown) => value is T) {
  return (value: unknown): value is T[] => Array.isArray(value) && value.every(guard);
}

export function isRole(value: unknown): value is Role {
  return isString(value) && (ROLES as readonly string[]).includes(value);
}

export function isTaskStatus(value: unknown): value is TaskStatus {
  return isString(value) && (STATUSES as readonly string[]).includes(value);
}

export function isPriority(value: unknown): value is Priority {
  return isString(value) && (PRIORITIES as readonly string[]).includes(value);
}

export function isUserSummary(value: unknown): value is UserSummary {
  return isRecord(value) && isString(value.id) && isString(value.email) && isString(value.name);
}

export function isLoggedUser(value: unknown): value is LoggedUser {
  return isUserSummary(value) && isRecord(value) && isString(value.token) && isString(value.expiresAt);
}

export function isStoredSession(value: unknown): value is StoredSession {
  return (
    isRecord(value) && isString(value.token) && isString(value.expiresAt) && isUserSummary(value.user)
  );
}

export function isOrganization(value: unknown): value is Organization {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.name) &&
    isString(value.slug) &&
    isString(value.ownerId) &&
    isString(value.createdAt)
  );
}

export function isOrganizationOverview(value: unknown): value is OrganizationOverview {
  return (
    isOrganization(value) &&
    isRecord(value) &&
    isRole(value.role) &&
    isNumber(value.memberCount) &&
    isNumber(value.teamCount)
  );
}

export const isOrganizationOverviewList = listOf(isOrganizationOverview);

export function isCreatedOrganization(value: unknown): value is CreatedOrganization {
  return isRecord(value) && isString(value.id) && isString(value.name) && isString(value.slug);
}

export function isMembershipWithUser(value: unknown): value is MembershipWithUser {
  return (
    isRecord(value) &&
    isString(value.userId) &&
    isString(value.organizationId) &&
    isRole(value.role) &&
    isUserSummary(value.user)
  );
}

export const isMembershipWithUserList = listOf(isMembershipWithUser);

export function isTeam(value: unknown): value is Team {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.organizationId) &&
    isString(value.name) &&
    isString(value.slug) &&
    isNullableString(value.description)
  );
}

export const isTeamList = listOf(isTeam);

export function isTeamMemberWithUser(value: unknown): value is TeamMemberWithUser {
  return (
    isRecord(value) &&
    isString(value.teamId) &&
    isString(value.userId) &&
    isRole(value.role) &&
    isUserSummary(value.user)
  );
}

export const isTeamMemberWithUserList = listOf(isTeamMemberWithUser);

export function isEffectivePermissions(value: unknown): value is EffectivePermissions {
  return (
    isRecord(value) &&
    isRole(value.organizationRole) &&
    (value.teamRole === null || isRole(value.teamRole)) &&
    isRole(value.effectiveRole) &&
    Array.isArray(value.permissions) &&
    value.permissions.every(isString)
  );
}

export function isTask(value: unknown): value is Task {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.teamId) &&
    isString(value.title) &&
    isNullableString(value.description) &&
    isTaskStatus(value.status) &&
    isPriority(value.priority) &&
    isNullableString(value.assigneeId) &&
    isNullableString(value.dueDate)
  );
}

export const isTaskList = listOf(isTask);

export function isSubtask(value: unknown): value is Subtask {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.taskId) &&
    isString(value.title) &&
    isTaskStatus(value.status) &&
    isPriority(value.priority) &&
    isNullableString(value.blockedReason) &&
    isNumber(value.position)
  );
}

export const isSubtaskList = listOf(isSubtask);

export function isAcceptedInvitation(value: unknown): value is AcceptedInvitation {
  return (
    isRecord(value) &&
    isString(value.organizationId) &&
    isRole(value.role) &&
    isRecord(value.organization) &&
    isString(value.organization.slug) &&
    isString(value.organization.name)
  );
}
