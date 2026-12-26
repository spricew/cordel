import type {
  AccountProfile,
  Attachment,
  AuditAction,
  AuditLog,
  Comment,
  EffectivePermissions,
  Invitation,
  MembershipWithUser,
  Notification,
  NotificationType,
  Organization,
  Permission,
  Priority,
  Role,
  Subtask,
  SubtaskDependency,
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

export function isAccountProfile(value: unknown): value is AccountProfile {
  if (!isUserSummary(value)) return false;

  const candidate = value as UserSummary & { emailVerifiedAt?: unknown };

  return (
    candidate.emailVerifiedAt === null || typeof candidate.emailVerifiedAt === 'string'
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

export function isSubtaskDependency(value: unknown): value is SubtaskDependency {
  if (!isRecord(value)) return false;

  return typeof value.subtaskId === 'string' && typeof value.dependsOnSubtaskId === 'string';
}

export function isSubtaskDependencyList(value: unknown): value is SubtaskDependency[] {
  return Array.isArray(value) && value.every(isSubtaskDependency);
}

export function isComment(value: unknown): value is Comment {
  if (!isRecord(value)) return false;

  return (
    typeof value.id === 'string' &&
    typeof value.organizationId === 'string' &&
    typeof value.teamId === 'string' &&
    (value.taskId === null || typeof value.taskId === 'string') &&
    (value.subtaskId === null || typeof value.subtaskId === 'string') &&
    typeof value.authorId === 'string' &&
    typeof value.body === 'string' &&
    typeof value.createdAt === 'string' &&
    typeof value.updatedAt === 'string'
  );
}

export function isCommentList(value: unknown): value is Comment[] {
  return Array.isArray(value) && value.every(isComment);
}

export function isAttachment(value: unknown): value is Attachment {
  if (!isRecord(value)) return false;

  return (
    typeof value.id === 'string' &&
    typeof value.organizationId === 'string' &&
    typeof value.teamId === 'string' &&
    (value.taskId === null || typeof value.taskId === 'string') &&
    (value.subtaskId === null || typeof value.subtaskId === 'string') &&
    typeof value.fileName === 'string' &&
    typeof value.storageKey === 'string' &&
    typeof value.mimeType === 'string' &&
    typeof value.sizeBytes === 'number' &&
    typeof value.uploadedById === 'string' &&
    typeof value.createdAt === 'string'
  );
}

export function isAttachmentList(value: unknown): value is Attachment[] {
  return Array.isArray(value) && value.every(isAttachment);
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

const AUDIT_ACTIONS: Record<AuditAction, true> = {
  ORG_CREATED: true,
  ORG_UPDATED: true,
  ORG_DELETED: true,
  TEAM_CREATED: true,
  TEAM_UPDATED: true,
  TEAM_DELETED: true,
  TEAM_MEMBER_ADDED: true,
  TEAM_MEMBER_REMOVED: true,
  TEAM_MEMBER_ROLE_CHANGED: true,
  INVITATION_CREATED: true,
  INVITATION_RESENT: true,
  INVITATION_REVOKED: true,
  MEMBER_JOINED: true,
  MEMBER_ROLE_CHANGED: true,
  MEMBER_REMOVED: true,
  OWNERSHIP_TRANSFERRED: true,
  TASK_CREATED: true,
  TASK_UPDATED: true,
  TASK_DELETED: true,
  TASK_ASSIGNED: true,
  SUBTASK_CREATED: true,
  SUBTASK_UPDATED: true,
  SUBTASK_DELETED: true,
  SUBTASK_BLOCKED: true,
  SUBTASK_UNBLOCKED: true,
  COMMENT_CREATED: true,
  COMMENT_DELETED: true,
  ATTACHMENT_CREATED: true,
  ATTACHMENT_DELETED: true,
};

export function isAuditAction(value: unknown): value is AuditAction {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(AUDIT_ACTIONS, value);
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

export function isNotificationType(value: unknown): value is NotificationType {
  return (
    value === 'TASK_ASSIGNED' ||
    value === 'TASK_DUE_SOON' ||
    value === 'SUBTASK_BLOCKED' ||
    value === 'SUBTASK_UNBLOCKED' ||
    value === 'MEMBER_ADDED'
  );
}

export function isNotification(value: unknown): value is Notification {
  if (!isRecord(value)) return false;

  return (
    typeof value.id === 'string' &&
    typeof value.organizationId === 'string' &&
    (value.teamId === null || typeof value.teamId === 'string') &&
    typeof value.userId === 'string' &&
    isNotificationType(value.type) &&
    typeof value.title === 'string' &&
    typeof value.body === 'string' &&
    (value.taskId === null || typeof value.taskId === 'string') &&
    (value.subtaskId === null || typeof value.subtaskId === 'string') &&
    (value.readAt === null || typeof value.readAt === 'string') &&
    typeof value.createdAt === 'string'
  );
}

export function isNotificationList(value: unknown): value is Notification[] {
  return Array.isArray(value) && value.every(isNotification);
}

export function isUnreadCount(value: unknown): value is { count: number } {
  return isRecord(value) && typeof value.count === 'number' && Number.isInteger(value.count);
}
