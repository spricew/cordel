import type { Priority, TaskStatus } from '@cordel/types';

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  PENDING: 'Pendiente',
  IN_PROGRESS: 'En curso',
  DONE: 'Completada',
  BLOCKED: 'Bloqueada',
};

export const TASK_STATUS_OPTIONS: readonly TaskStatus[] = [
  'PENDING',
  'IN_PROGRESS',
  'DONE',
  'BLOCKED',
];

export const PRIORITY_LABELS: Record<Priority, string> = {
  LOW: 'Baja',
  MEDIUM: 'Media',
  HIGH: 'Alta',
  URGENT: 'Urgente',
};

export const PRIORITY_OPTIONS: readonly Priority[] = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

export const PRIORITY_CLASSES: Record<Priority, string> = {
  LOW: 'text-muted',
  MEDIUM: 'text-secondary',
  HIGH: 'text-attention',
  URGENT: 'text-error',
};

export function formatDueDate(value: string | null): string {
  if (value === null) return 'Sin fecha límite';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Fecha inválida';

  return new Intl.DateTimeFormat('es-MX', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}
