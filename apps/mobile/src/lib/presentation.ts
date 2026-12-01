import type { Permission, Priority, Role, TaskStatus } from '@cordel/types';

import { colors } from '@/theme/tokens';

/* Mismos textos que apps/web/lib/teams/presentation.ts y
 * apps/web/lib/organizations/presentation.ts. */
export const ROLE_LABELS: Record<Role, string> = {
  OWNER: 'Propietario',
  ADMIN: 'Administrador',
  MEMBER: 'Miembro',
};

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  PENDING: 'Pendiente',
  IN_PROGRESS: 'En curso',
  DONE: 'Completada',
  BLOCKED: 'Bloqueada',
};

export const TASK_STATUS_OPTIONS: readonly TaskStatus[] = ['PENDING', 'IN_PROGRESS', 'DONE', 'BLOCKED'];

export const PRIORITY_LABELS: Record<Priority, string> = {
  LOW: 'Baja',
  MEDIUM: 'Media',
  HIGH: 'Alta',
  URGENT: 'Urgente',
};

export const PRIORITY_OPTIONS: readonly Priority[] = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

export const PRIORITY_COLORS: Record<Priority, string> = {
  LOW: colors.muted,
  MEDIUM: colors.secondary,
  HIGH: colors.attention,
  URGENT: colors.error,
};

export type ChipTone = 'neutral' | 'in-review' | 'active' | 'queued';

/* DESIGN.md evita el rojo de emergencia: lo bloqueado usa el tono
 * "en cola" (umber), lo hecho el sage y lo activo el azul pizarra. */
export const STATUS_TONES: Record<TaskStatus, ChipTone> = {
  PENDING: 'neutral',
  IN_PROGRESS: 'active',
  DONE: 'in-review',
  BLOCKED: 'queued',
};

/* Matriz de ADR 002 para acciones a nivel organización. A nivel equipo
 * la app pregunta a /effective-role en lugar de deducirlo. */
const ORG_PERMISSIONS: Record<Role, readonly Permission[]> = {
  OWNER: ['team:create', 'member:invite'],
  ADMIN: ['team:create', 'member:invite'],
  MEMBER: [],
};

export function orgRoleCan(role: Role, permission: Permission): boolean {
  return ORG_PERMISSIONS[role].includes(permission);
}

export const NAME_MIN_LENGTH = 2;
export const NAME_MAX_LENGTH = 100;
export const SLUG_MAX_LENGTH = 100;
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const TEAM_DESCRIPTION_MAX_LENGTH = 280;
export const TASK_TITLE_MAX_LENGTH = 150;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function toSlug(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX_LENGTH);
}

export function normalizeSlugInput(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .slice(0, SLUG_MAX_LENGTH);
}

export function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  return words
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join('')
    .toUpperCase();
}

export type Accent = 'sage' | 'slate' | 'clay' | 'sand' | 'moss';

export const ACCENT_COLORS: Record<Accent, { background: string; text: string }> = {
  sage: { background: colors.secondaryContainer, text: colors.onSecondaryContainer },
  slate: { background: colors.primaryFixed, text: colors.onPrimaryFixedVariant },
  clay: { background: colors.tertiaryFixed, text: colors.onTertiaryFixedVariant },
  sand: { background: colors.surfaceContainerHigh, text: colors.onSurfaceVariant },
  moss: { background: colors.secondaryFixedDim, text: colors.onSecondaryFixedVariant },
};

const ACCENTS: readonly Accent[] = ['sage', 'slate', 'clay', 'sand', 'moss'];

export function accentFor(seed: string): Accent {
  let hash = 0;
  for (const character of seed) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  }
  return ACCENTS[hash % ACCENTS.length] ?? 'sage';
}

const SHORT_DATE = new Intl.DateTimeFormat('es-MX', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

export function formatDueDate(value: string | null): string {
  if (value === null) return 'Sin fecha límite';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Fecha inválida' : SHORT_DATE.format(date);
}

/* La app captura la fecha como AAAA-MM-DD y la envía como ISO a medianoche UTC,
 * igual que el <input type="date"> de la web. */
export const DATE_INPUT_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function dateInputToIso(value: string): string | null {
  if (!DATE_INPUT_PATTERN.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
  return date.toISOString();
}

export function isoToDateInput(value: string | null): string {
  return value === null ? '' : value.slice(0, 10);
}

/* Acepta el token suelto o el enlace completo del correo de invitación. */
export function extractInvitationToken(input: string): string {
  const trimmed = input.trim();
  const match = /[?&]token=([^&#\s]+)/.exec(trimmed);
  if (match?.[1] !== undefined) {
    try {
      return decodeURIComponent(match[1]);
    } catch {
      return match[1];
    }
  }
  return trimmed;
}
