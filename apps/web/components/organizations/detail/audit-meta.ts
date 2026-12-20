import {
  IconBuildingPlus,
  IconCrown,
  IconMailCancel,
  IconMailForward,
  IconRefresh,
  IconSettings,
  IconTrash,
  IconUserCog,
  IconUserMinus,
  IconUserPlus,
  IconUsersPlus,
  type Icon,
} from '@tabler/icons-react';
import type { AuditAction, AuditLog, Role } from '@cordel/types';

import { ROLE_LABELS } from '@/lib/organizations/presentation';

export interface AuditEventMeta {
  label: string;
  icon: Icon;
  tone: string;
  category: 'teams' | 'members';
}

export const AUDIT_EVENT_META: Record<AuditAction, AuditEventMeta> = {
  ORG_CREATED: {
    label: 'Organización creada',
    icon: IconBuildingPlus,
    tone: 'bg-secondary-container/70 text-secondary',
    category: 'teams',
  },
  ORG_UPDATED: {
    label: 'Organización actualizada',
    icon: IconSettings,
    tone: 'bg-secondary-container/70 text-secondary',
    category: 'teams',
  },
  ORG_DELETED: {
    label: 'Organización eliminada',
    icon: IconTrash,
    tone: 'bg-error-container text-on-error-container',
    category: 'teams',
  },
  TEAM_CREATED: {
    label: 'Equipo creado',
    icon: IconUsersPlus,
    tone: 'bg-primary-fixed text-on-primary-fixed-variant',
    category: 'teams',
  },
  TEAM_DELETED: {
    label: 'Equipo eliminado',
    icon: IconTrash,
    tone: 'bg-error-container text-on-error-container',
    category: 'teams',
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
};

export function formatAuditDetail(entry: AuditLog): string | null {
  const metadata = entry.metadata;
  if (metadata === null) return null;

  const parts: string[] = [];

  if (typeof metadata.name === 'string' && metadata.name.trim() !== '') {
    parts.push(metadata.name);
  }

  if (typeof metadata.slug === 'string' && metadata.slug.trim() !== '') {
    parts.push(`/${metadata.slug}`);
  }

  if (typeof metadata.email === 'string' && metadata.email.trim() !== '') {
    parts.push(metadata.email);
  }

  if (metadata.role === 'OWNER' || metadata.role === 'ADMIN' || metadata.role === 'MEMBER') {
    parts.push(ROLE_LABELS[metadata.role as Role]);
  }

  if (
    (metadata.from === 'OWNER' || metadata.from === 'ADMIN' || metadata.from === 'MEMBER') &&
    (metadata.to === 'OWNER' || metadata.to === 'ADMIN' || metadata.to === 'MEMBER')
  ) {
    parts.push(`${ROLE_LABELS[metadata.from as Role]} → ${ROLE_LABELS[metadata.to as Role]}`);
  }

  if (typeof metadata.newOwnerEmail === 'string' && metadata.newOwnerEmail.trim() !== '') {
    parts.push(metadata.newOwnerEmail);
  }

  return parts.length > 0 ? parts.join(' · ') : null;
}
