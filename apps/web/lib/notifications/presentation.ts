import {
  IconBell,
  IconClock,
  IconLock,
  IconLockOpen,
  IconUserPlus,
  IconUsers,
  type Icon,
} from '@tabler/icons-react';
import type { NotificationType } from '@cordel/types';

export interface NotificationPresentation {
  label: string;
  icon: Icon;
  iconClassName: string;
}

export const NOTIFICATION_PRESENTATION: Record<NotificationType, NotificationPresentation> = {
  TASK_ASSIGNED: {
    label: 'Tarea asignada',
    icon: IconUserPlus,
    iconClassName: 'bg-chip-active text-chip-active-text',
  },
  TASK_DUE_SOON: {
    label: 'Tarea por vencer',
    icon: IconClock,
    iconClassName: 'bg-chip-queued text-chip-queued-text',
  },
  SUBTASK_BLOCKED: {
    label: 'Subtarea bloqueada',
    icon: IconLock,
    iconClassName: 'bg-error-container text-on-error-container',
  },
  SUBTASK_UNBLOCKED: {
    label: 'Subtarea desbloqueada',
    icon: IconLockOpen,
    iconClassName: 'bg-chip-in-review text-chip-in-review-text',
  },
  MEMBER_ADDED: {
    label: 'Nuevo miembro',
    icon: IconUsers,
    iconClassName: 'bg-secondary-container text-on-secondary-container',
  },
};

const FALLBACK_PRESENTATION: NotificationPresentation = {
  label: 'Notificación',
  icon: IconBell,
  iconClassName: 'bg-surface-container-high text-on-surface-variant',
};

export function presentationFor(type: NotificationType): NotificationPresentation {
  return NOTIFICATION_PRESENTATION[type] ?? FALLBACK_PRESENTATION;
}

const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat('es-MX', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

const FULL_DATE_FORMATTER = new Intl.DateTimeFormat('es-MX', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
});

/** Fecha estable para el primer render (servidor y cliente coinciden). */
export function formatNotificationDate(value: string): string {
  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? 'fecha desconocida' : SHORT_DATE_FORMATTER.format(date);
}

export function formatNotificationFullDate(value: string): string {
  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? 'fecha desconocida' : FULL_DATE_FORMATTER.format(date);
}

/** Etiqueta relativa; solo se usa después de montar para evitar desajustes. */
export function formatNotificationRelativeDate(value: string, now: number): string {
  const timestamp = new Date(value).getTime();

  if (Number.isNaN(timestamp)) {
    return 'fecha desconocida';
  }

  const elapsedSeconds = Math.max(0, Math.floor((now - timestamp) / 1000));

  if (elapsedSeconds < 60) {
    return 'Ahora';
  }

  const elapsedMinutes = Math.floor(elapsedSeconds / 60);

  if (elapsedMinutes < 60) {
    return `Hace ${elapsedMinutes} min`;
  }

  const elapsedHours = Math.floor(elapsedMinutes / 60);

  if (elapsedHours < 24) {
    return `Hace ${elapsedHours} h`;
  }

  const elapsedDays = Math.floor(elapsedHours / 24);

  if (elapsedDays < 7) {
    return `Hace ${elapsedDays} d`;
  }

  return formatNotificationDate(value);
}
