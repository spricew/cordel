'use server';

import { revalidatePath } from 'next/cache';
import type { Priority, TaskStatus } from '@cordel/types';

import { authFetch, type AuthFetchResult } from '@/lib/api';
import { PRIORITY_OPTIONS, TASK_STATUS_OPTIONS } from '@/lib/teams/presentation';
import type { CreateTaskState } from '@/types';

const TITLE_MAX_LENGTH = 150;

function isTaskStatus(value: string): value is TaskStatus {
  return TASK_STATUS_OPTIONS.includes(value as TaskStatus);
}

function isPriority(value: string): value is Priority {
  return PRIORITY_OPTIONS.includes(value as Priority);
}

export async function createTaskAction(
  _previousState: CreateTaskState,
  formData: FormData,
): Promise<CreateTaskState> {
  const orgSlug = String(formData.get('orgSlug') ?? '')
    .trim()
    .toLowerCase();
  const teamSlug = String(formData.get('teamSlug') ?? '')
    .trim()
    .toLowerCase();
  const title = String(formData.get('title') ?? '').trim();
  const description = String(formData.get('description') ?? '').trim();
  const assigneeId = String(formData.get('assigneeId') ?? '').trim();
  const dueDate = String(formData.get('dueDate') ?? '').trim();
  const rawStatus = String(formData.get('status') ?? 'PENDING');
  const rawPriority = String(formData.get('priority') ?? 'MEDIUM');

  if (orgSlug.length === 0 || teamSlug.length === 0) {
    return { status: 'error', message: 'No pudimos identificar el equipo.' };
  }

  const fieldErrors: CreateTaskState['fieldErrors'] = {};

  if (title.length === 0) {
    fieldErrors.title = 'El título es obligatorio';
  } else if (title.length > TITLE_MAX_LENGTH) {
    fieldErrors.title = `El título no puede superar los ${TITLE_MAX_LENGTH} caracteres`;
  }

  if (!isTaskStatus(rawStatus)) {
    fieldErrors.description = 'El estado seleccionado no es válido';
  }

  if (!isPriority(rawPriority)) {
    fieldErrors.description = 'La prioridad seleccionada no es válida';
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { status: 'error', fieldErrors };
  }

  const payload: {
    title: string;
    status: TaskStatus;
    priority: Priority;
    description?: string;
    assigneeId?: string;
    dueDate?: string;
  } = {
    title,
    status: rawStatus as TaskStatus,
    priority: rawPriority as Priority,
  };

  if (description.length > 0) payload.description = description;
  if (assigneeId.length > 0) payload.assigneeId = assigneeId;
  if (dueDate.length > 0) payload.dueDate = dueDate;

  let result: AuthFetchResult;

  try {
    result = await authFetch(
      `/api/v1/organizations/${encodeURIComponent(orgSlug)}/teams/${encodeURIComponent(teamSlug)}/tasks`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
    );
  } catch {
    return { status: 'error', message: 'No pudimos preparar la solicitud. Intenta de nuevo.' };
  }

  if (!result.ok) {
    return {
      status: 'error',
      message:
        result.reason === 'no-session'
          ? 'Tu sesión expiró. Vuelve a iniciar sesión.'
          : 'No pudimos conectar con el servidor. Intenta de nuevo.',
    };
  }

  if (result.response.status === 401) {
    return { status: 'error', message: 'Tu sesión expiró. Vuelve a iniciar sesión.' };
  }

  if (result.response.status === 403) {
    return { status: 'error', message: 'No tienes permiso para crear tareas en este equipo.' };
  }

  if (result.response.status === 404) {
    return { status: 'error', message: 'No encontramos el equipo solicitado.' };
  }

  if (result.response.status === 400) {
    return {
      status: 'error',
      message: 'Revisa los datos de la tarea. El responsable debe pertenecer al equipo.',
    };
  }

  if (!result.response.ok) {
    return { status: 'error', message: 'No pudimos crear la tarea. Intenta de nuevo.' };
  }

  revalidatePath(`/organizations/${orgSlug}/teams/${teamSlug}`);

  return { status: 'success' };
}
