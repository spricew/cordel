import {
  IconBuildingPlus,
  IconChecklist,
  IconCrown,
  IconFilePlus,
  IconFileX,
  IconLock,
  IconLockOpen,
  IconMailCancel,
  IconMailForward,
  IconMessageOff,
  IconMessagePlus,
  IconPencil,
  IconRefresh,
  IconSettings,
  IconTrash,
  IconUserCheck,
  IconUserCog,
  IconUserMinus,
  IconUserPlus,
  IconUsersPlus,
  type Icon,
} from '@tabler/icons-react';
import type { AuditAction, AuditLog, Role } from '@cordel/types';

import { ROLE_LABELS } from '@/lib/organizations/presentation';

export type AuditCategory = 'organization' | 'members' | 'tasks' | 'collaboration';

export interface AuditEventMeta {
  label: string;
  icon: Icon;
  tone: string;
  category: AuditCategory;
}

export const AUDIT_EVENT_META: Record<AuditAction, AuditEventMeta> = {
  ORG_CREATED: {
    label: 'Organización creada',
    icon: IconBuildingPlus,
    tone: 'bg-secondary-container/70 text-secondary',
    category: 'organization',
  },
  ORG_UPDATED: {
    label: 'Organización actualizada',
    icon: IconSettings,
    tone: 'bg-secondary-container/70 text-secondary',
    category: 'organization',
  },
  ORG_DELETED: {
    label: 'Organización eliminada',
    icon: IconTrash,
    tone: 'bg-error-container text-on-error-container',
    category: 'organization',
  },
  TEAM_CREATED: {
    label: 'Equipo creado',
    icon: IconUsersPlus,
    tone: 'bg-primary-fixed text-on-primary-fixed-variant',
    category: 'organization',
  },
  TEAM_UPDATED: {
    label: 'Equipo actualizado',
    icon: IconPencil,
    tone: 'bg-secondary-container/70 text-secondary',
    category: 'organization',
  },
  TEAM_DELETED: {
    label: 'Equipo eliminado',
    icon: IconTrash,
    tone: 'bg-error-container text-on-error-container',
    category: 'organization',
  },
  TEAM_MEMBER_ADDED: {
    label: 'Miembro agregado al equipo',
    icon: IconUserPlus,
    tone: 'bg-chip-in-review text-chip-in-review-text',
    category: 'organization',
  },
  TEAM_MEMBER_REMOVED: {
    label: 'Miembro retirado del equipo',
    icon: IconUserMinus,
    tone: 'bg-surface-container-high text-muted',
    category: 'organization',
  },
  TEAM_MEMBER_ROLE_CHANGED: {
    label: 'Rol de equipo actualizado',
    icon: IconUserCog,
    tone: 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
    category: 'organization',
  },
  INVITATION_CREATED: {
    label: 'Invitación enviada',
    icon: IconMailForward,
    tone: 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
    category: 'members',
  },
  INVITATION_REVOKED: {
    label: 'Invitación revocada',
    icon: IconMailCancel,
    tone: 'bg-surface-container-high text-muted',
    category: 'members',
  },
  INVITATION_RESENT: {
    label: 'Invitación reenviada',
    icon: IconRefresh,
    tone: 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
    category: 'members',
  },
  MEMBER_JOINED: {
    label: 'Nuevo miembro incorporado',
    icon: IconUserPlus,
    tone: 'bg-chip-in-review text-chip-in-review-text',
    category: 'members',
  },
  MEMBER_ROLE_CHANGED: {
    label: 'Rol de miembro actualizado',
    icon: IconUserCog,
    tone: 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
    category: 'members',
  },
  MEMBER_REMOVED: {
    label: 'Miembro retirado',
    icon: IconUserMinus,
    tone: 'bg-surface-container-high text-muted',
    category: 'members',
  },
  OWNERSHIP_TRANSFERRED: {
    label: 'Propiedad transferida',
    icon: IconCrown,
    tone: 'bg-primary-fixed text-on-primary-fixed-variant',
    category: 'members',
  },
  TASK_CREATED: {
    label: 'Tarea creada',
    icon: IconChecklist,
    tone: 'bg-primary-fixed text-on-primary-fixed-variant',
    category: 'tasks',
  },
  TASK_UPDATED: {
    label: 'Tarea actualizada',
    icon: IconPencil,
    tone: 'bg-secondary-container/70 text-secondary',
    category: 'tasks',
  },
  TASK_DELETED: {
    label: 'Tarea eliminada',
    icon: IconTrash,
    tone: 'bg-surface-container-high text-muted',
    category: 'tasks',
  },
  TASK_ASSIGNED: {
    label: 'Tarea asignada',
    icon: IconUserCheck,
    tone: 'bg-chip-in-review text-chip-in-review-text',
    category: 'tasks',
  },
  SUBTASK_CREATED: {
    label: 'Subtarea creada',
    icon: IconChecklist,
    tone: 'bg-primary-fixed text-on-primary-fixed-variant',
    category: 'tasks',
  },
  SUBTASK_UPDATED: {
    label: 'Subtarea actualizada',
    icon: IconPencil,
    tone: 'bg-secondary-container/70 text-secondary',
    category: 'tasks',
  },
  SUBTASK_DELETED: {
    label: 'Subtarea eliminada',
    icon: IconTrash,
    tone: 'bg-surface-container-high text-muted',
    category: 'tasks',
  },
  SUBTASK_BLOCKED: {
    label: 'Subtarea bloqueada',
    icon: IconLock,
    tone: 'bg-error-container text-on-error-container',
    category: 'tasks',
  },
  SUBTASK_UNBLOCKED: {
    label: 'Subtarea desbloqueada',
    icon: IconLockOpen,
    tone: 'bg-chip-in-review text-chip-in-review-text',
    category: 'tasks',
  },
  COMMENT_CREATED: {
    label: 'Comentario publicado',
    icon: IconMessagePlus,
    tone: 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
    category: 'collaboration',
  },
  COMMENT_DELETED: {
    label: 'Comentario eliminado',
    icon: IconMessageOff,
    tone: 'bg-surface-container-high text-muted',
    category: 'collaboration',
  },
  ATTACHMENT_CREATED: {
    label: 'Adjunto subido',
    icon: IconFilePlus,
    tone: 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
    category: 'collaboration',
  },
  ATTACHMENT_DELETED: {
    label: 'Adjunto eliminado',
    icon: IconFileX,
    tone: 'bg-surface-container-high text-muted',
    category: 'collaboration',
  },
};

const CHANGED_FIELD_LABELS: Record<string, string> = {
  title: 'título',
  description: 'descripción',
  status: 'estado',
  priority: 'prioridad',
  dueDate: 'fecha límite',
  assigneeId: 'responsable',
  blockedReason: 'motivo',
};

function nonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
}

export function formatAuditDetail(entry: AuditLog): string | null {
  const metadata = entry.metadata;
  if (metadata === null) return null;

  const parts: string[] = [];
  const title = nonEmptyString(metadata.title);
  const subtaskTitle = nonEmptyString(metadata.subtaskTitle);
  const taskTitle = nonEmptyString(metadata.taskTitle);
  const fileName = nonEmptyString(metadata.fileName);
  const bodyPreview = nonEmptyString(metadata.bodyPreview);
  const name = nonEmptyString(metadata.name);
  const slug = nonEmptyString(metadata.slug);
  const memberName = nonEmptyString(metadata.memberName);
  const assigneeName = nonEmptyString(metadata.assigneeName);
  const email = nonEmptyString(metadata.email);
  const assigneeEmail = nonEmptyString(metadata.assigneeEmail);
  const newOwnerEmail = nonEmptyString(metadata.newOwnerEmail);

  if (title !== null) parts.push(title);
  if (subtaskTitle !== null && subtaskTitle !== title) parts.push(subtaskTitle);
  if (fileName !== null) parts.push(fileName);
  if (bodyPreview !== null) parts.push(`“${bodyPreview}”`);
  if (taskTitle !== null && taskTitle !== title && taskTitle !== subtaskTitle) {
    parts.push(`en ${taskTitle}`);
  }

  if (name !== null) parts.push(name);
  if (slug !== null) parts.push(`/${slug}`);
  if (memberName !== null) parts.push(memberName);
  if (assigneeName !== null) parts.push(assigneeName);
  if (email !== null) parts.push(email);
  if (assigneeEmail !== null) parts.push(assigneeEmail);

  if (metadata.role === 'OWNER' || metadata.role === 'ADMIN' || metadata.role === 'MEMBER') {
    parts.push(ROLE_LABELS[metadata.role as Role]);
  }

  if (
    (metadata.from === 'OWNER' || metadata.from === 'ADMIN' || metadata.from === 'MEMBER') &&
    (metadata.to === 'OWNER' || metadata.to === 'ADMIN' || metadata.to === 'MEMBER')
  ) {
    parts.push(`${ROLE_LABELS[metadata.from as Role]} → ${ROLE_LABELS[metadata.to as Role]}`);
  }

  if (newOwnerEmail !== null) parts.push(newOwnerEmail);

  if (Array.isArray(metadata.changedFields)) {
    const labels = metadata.changedFields
      .filter((field): field is string => typeof field === 'string')
      .map((field) => CHANGED_FIELD_LABELS[field] ?? field);
    if (labels.length > 0) {
      parts.push(`Campos: ${labels.join(', ')}`);
    }
  }

  const blockedReason = nonEmptyString(metadata.blockedReason);
  if (blockedReason !== null) parts.push(`Motivo: ${blockedReason}`);

  return parts.length > 0 ? parts.join(' · ') : null;
}

export interface AuditLink {
  href: string;
  label: string;
}

export function getAuditLink(entry: AuditLog, organizationSlug: string): AuditLink | null {
  if (entry.action === 'ORG_DELETED' || entry.action === 'TEAM_DELETED') return null;

  const metadata = entry.metadata;
  const explicitTeamSlug = nonEmptyString(metadata?.teamSlug);
  const fallbackSlug = nonEmptyString(metadata?.slug);
  const teamSlug =
    explicitTeamSlug ??
    ((entry.entityType === 'Team' || entry.entityType === 'TeamMember') && fallbackSlug !== null
      ? fallbackSlug
      : null);

  if (teamSlug === null) return null;

  const explicitTaskId = nonEmptyString(metadata?.taskId);
  const taskId =
    explicitTaskId ??
    (entry.action !== 'TASK_DELETED' && entry.entityType === 'Task' ? entry.entityId : null);

  const organization = encodeURIComponent(organizationSlug);
  const team = encodeURIComponent(teamSlug);

  if (taskId !== null) {
    return {
      href: `/organizations/${organization}/teams/${team}/tasks/${encodeURIComponent(taskId)}`,
      label: 'Ver tarea',
    };
  }

  return {
    href: `/organizations/${organization}/teams/${team}`,
    label: 'Ver equipo',
  };
}
