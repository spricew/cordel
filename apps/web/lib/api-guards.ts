import type {
  AuditAction,
  AuditLog,
  EffectivePermissions,
  Invitation,
  MembershipWithUser,
  Organization,
  Permission,
  Priority,
  Role,
  Subtask,
  Task,
  TaskStatus,
  Team,
  TeamMemberWithUser,
  UserSummary,
} from '@cordel/types';

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function isRole(value: unknown): value is Role {
  return value === 'OWNER' || value === 'ADMIN' || value === 'MEMBER';
}

export function isUserSummary(value: unknown): value is UserSummary {
  if (!isRecord(value)) return false;

  return (
    typeof value.id === 'string' &&
    typeof value.email === 'string' &&
    typeof value.name === 'string'
  );
}

export function isOrganization(value: unknown): value is Organization {
  if (!isRecord(value)) return false;

  return (
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.slug === 'string' &&
    typeof value.ownerId === 'string' &&
    typeof value.createdAt === 'string' &&
    typeof value.updatedAt === 'string'
  );
}

export function isTeam(value: unknown): value is Team {
  if (!isRecord(value)) return false;

  return (
    typeof value.id === 'string' &&
    typeof value.organizationId === 'string' &&
    typeof value.name === 'string' &&
    typeof value.slug === 'string' &&
    (value.description === null || typeof value.description === 'string') &&
    typeof value.createdAt === 'string' &&
    typeof value.updatedAt === 'string'
  );
}

export function isTeamList(value: unknown): value is Team[] {
  return Array.isArray(value) && value.every(isTeam);
}

export function isMembershipWithUser(value: unknown): value is MembershipWithUser {
  if (!isRecord(value)) return false;

  return (
    typeof value.userId === 'string' &&
    typeof value.organizationId === 'string' &&
    isRole(value.role) &&
    typeof value.createdAt === 'string' &&
    typeof value.updatedAt === 'string' &&
    isUserSummary(value.user)
  );
}

export function isMembershipWithUserList(value: unknown): value is MembershipWithUser[] {
  return Array.isArray(value) && value.every(isMembershipWithUser);
}

export function isTeamMemberWithUser(value: unknown): value is TeamMemberWithUser {
  if (!isRecord(value)) return false;

  return (
    typeof value.teamId === 'string' &&
    typeof value.userId === 'string' &&
    isRole(value.role) &&
    typeof value.createdAt === 'string' &&
    typeof value.updatedAt === 'string' &&
    isUserSummary(value.user)
  );
}

export function isTeamMemberWithUserList(value: unknown): value is TeamMemberWithUser[] {
  return Array.isArray(value) && value.every(isTeamMemberWithUser);
}

export function isTaskStatus(value: unknown): value is TaskStatus {
  return value === 'PENDING' || value === 'IN_PROGRESS' || value === 'DONE' || value === 'BLOCKED';
}

export function isPriority(value: unknown): value is Priority {
  return value === 'LOW' || value === 'MEDIUM' || value === 'HIGH' || value === 'URGENT';
}

export function isTask(value: unknown): value is Task {
  if (!isRecord(value)) return false;

  return (
    typeof value.id === 'string' &&
    typeof value.organizationId === 'string' &&
    typeof value.teamId === 'string' &&
    typeof value.title === 'string' &&
    (value.description === null || typeof value.description === 'string') &&
    isTaskStatus(value.status) &&
    isPriority(value.priority) &&
    (value.assigneeId === null || typeof value.assigneeId === 'string') &&
    (value.dueDate === null || typeof value.dueDate === 'string') &&
    typeof value.createdAt === 'string' &&
    typeof value.updatedAt === 'string'
  );
}

export function isTaskList(value: unknown): value is Task[] {
  return Array.isArray(value) && value.every(isTask);
}

export function isSubtask(value: unknown): value is Subtask {
  if (!isRecord(value)) return false;

  return (
    typeof value.id === 'string' &&
    typeof value.taskId === 'string' &&
    typeof value.title === 'string' &&
    (value.description === null || typeof value.description === 'string') &&
    isTaskStatus(value.status) &&
    isPriority(value.priority) &&
    (value.dueDate === null || typeof value.dueDate === 'string') &&
    (value.blockedReason === null || typeof value.blockedReason === 'string') &&
    (value.blockedAt === null || typeof value.blockedAt === 'string') &&
    typeof value.position === 'number' &&
    typeof value.createdAt === 'string' &&
    typeof value.updatedAt === 'string'
  );
}

export function isSubtaskList(value: unknown): value is Subtask[] {
  return Array.isArray(value) && value.every(isSubtask);
}

export function isInvitation(value: unknown): value is Invitation {
  if (!isRecord(value)) return false;

  return (
    typeof value.id === 'string' &&
    typeof value.organizationId === 'string' &&
    typeof value.email === 'string' &&
    isRole(value.role) &&
    typeof value.invitedById === 'string' &&
    (value.acceptedAt === null || typeof value.acceptedAt === 'string') &&
    (value.revokedAt === null || typeof value.revokedAt === 'string') &&
    typeof value.expiresAt === 'string' &&
    typeof value.sentAt === 'string' &&
    typeof value.createdAt === 'string'
  );
}

export function isInvitationList(value: unknown): value is Invitation[] {
  return Array.isArray(value) && value.every(isInvitation);
}

const AUDIT_ACTIONS: readonly AuditAction[] = [
  'ORG_CREATED',
  'TEAM_CREATED',
  'INVITATION_CREATED',
  'INVITATION_RESENT',
  'INVITATION_REVOKED',
  'MEMBER_JOINED',
];

export function isAuditAction(value: unknown): value is AuditAction {
  return typeof value === 'string' && AUDIT_ACTIONS.includes(value as AuditAction);
}

export function isAuditLog(value: unknown): value is AuditLog {
  if (!isRecord(value)) return false;

  return (
    typeof value.id === 'string' &&
    typeof value.organizationId === 'string' &&
    isUserSummary(value.actor) &&
    isAuditAction(value.action) &&
    typeof value.entityType === 'string' &&
    typeof value.entityId === 'string' &&
    (value.metadata === null || isRecord(value.metadata)) &&
    typeof value.createdAt === 'string'
  );
}

export function isAuditLogList(value: unknown): value is AuditLog[] {
  return Array.isArray(value) && value.every(isAuditLog);
}

const PERMISSIONS: readonly Permission[] = [
  'organization:update',
  'organization:delete',
  'member:invite',
  'member:remove',
  'member:update_role',
  'team:create',
  'team:update',
  'team:manage_members',
  'team:delete',
  'task:create',
  'task:assign',
  'task:update',
  'task:delete',
  'subtask:create',
  'subtask:update',
  'audit:read',
];

export function isPermission(value: unknown): value is Permission {
  return typeof value === 'string' && PERMISSIONS.includes(value as Permission);
}

export function isEffectivePermissions(value: unknown): value is EffectivePermissions {
  if (!isRecord(value)) return false;

  return (
    isRole(value.organizationRole) &&
    (value.teamRole === null || isRole(value.teamRole)) &&
    isRole(value.effectiveRole) &&
    Array.isArray(value.permissions) &&
    value.permissions.every(isPermission)
  );
}
