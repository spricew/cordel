'use server';

import { revalidatePath } from 'next/cache';
import type { Priority, TaskStatus } from '@cordel/types';

import { authFetch } from '@/lib/api';
import { PRIORITY_OPTIONS, TASK_STATUS_OPTIONS } from '@/lib/teams/presentation';
import type { MutationResult, UpdateTaskState } from '@/types';

export interface UpdateTaskStatusInput {
  orgSlug: string;
  teamSlug: string;
  taskId: string;
  status: TaskStatus;
}

export interface TaskMutationInput {
  orgSlug: string;
  teamSlug: string;
  taskId: string;
}

function failureMessage(status: number): string {
  if (status === 401) return 'Tu sesión expiró. Vuelve a iniciar sesión.';
  if (status === 403) return 'No tienes permiso para modificar esta tarea.';
  if (status === 404) return 'No encontramos la tarea solicitada.';
  if (status === 400) return 'Revisa los datos de la tarea e intenta de nuevo.';
  return 'No pudimos completar la operación. Intenta de nuevo.';
}

function revalidate(orgSlug: string, teamSlug: string, taskId?: string): void {
  if (taskId !== undefined) {
    revalidatePath(`/organizations/${orgSlug}/teams/${teamSlug}/tasks/${taskId}`);
  }
  revalidatePath(`/organizations/${orgSlug}/teams/${teamSlug}`);
  revalidatePath(`/organizations/${orgSlug}`);
}

export async function updateTaskStatusAction(
  input: UpdateTaskStatusInput,
): Promise<MutationResult> {
  const { orgSlug, teamSlug, taskId, status } = input;

  if (orgSlug.length === 0 || teamSlug.length === 0 || taskId.length === 0) {
    return { ok: false, message: 'No pudimos identificar la tarea.' };
  }

  try {
    const result = await authFetch(
      `/api/v1/organizations/${encodeURIComponent(orgSlug)}/teams/${encodeURIComponent(teamSlug)}/tasks/${encodeURIComponent(taskId)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      },
    );

    if (!result.ok) {
      return {
        ok: false,
        message:
          result.reason === 'no-session'
            ? 'Tu sesión expiró. Vuelve a iniciar sesión.'
            : 'No pudimos conectar con el servidor. Intenta de nuevo.',
      };
    }

    if (!result.response.ok) {
      return { ok: false, message: failureMessage(result.response.status) };
    }
  } catch {
    return { ok: false, message: 'No pudimos preparar la solicitud. Intenta de nuevo.' };
  }

  revalidate(orgSlug, teamSlug, taskId);
  return { ok: true };
}

export async function deleteTaskAction(input: TaskMutationInput): Promise<MutationResult> {
  const { orgSlug, teamSlug, taskId } = input;

  if (orgSlug.length === 0 || teamSlug.length === 0 || taskId.length === 0) {
    return { ok: false, message: 'No pudimos identificar la tarea.' };
  }

  try {
    const result = await authFetch(
      `/api/v1/organizations/${encodeURIComponent(orgSlug)}/teams/${encodeURIComponent(teamSlug)}/tasks/${encodeURIComponent(taskId)}`,
      { method: 'DELETE' },
    );

    if (!result.ok) {
      return {
        ok: false,
        message:
          result.reason === 'no-session'
            ? 'Tu sesión expiró. Vuelve a iniciar sesión.'
            : 'No pudimos conectar con el servidor. Intenta de nuevo.',
      };
    }

    if (!result.response.ok) {
      return { ok: false, message: failureMessage(result.response.status) };
    }
  } catch {
    return { ok: false, message: 'No pudimos preparar la solicitud. Intenta de nuevo.' };
  }

  revalidate(orgSlug, teamSlug, taskId);
  return { ok: true };
}

const TITLE_MAX_LENGTH = 150;

function isTaskStatus(value: string): value is TaskStatus {
  return TASK_STATUS_OPTIONS.includes(value as TaskStatus);
}

function isPriority(value: string): value is Priority {
  return PRIORITY_OPTIONS.includes(value as Priority);
}

export async function updateTaskAction(
  _previousState: UpdateTaskState,
  formData: FormData,
): Promise<UpdateTaskState> {
  const orgSlug = String(formData.get('orgSlug') ?? '')
    .trim()
    .toLowerCase();
  const teamSlug = String(formData.get('teamSlug') ?? '')
    .trim()
    .toLowerCase();
  const taskId = String(formData.get('taskId') ?? '').trim();
  const title = String(formData.get('title') ?? '').trim();
  const description = String(formData.get('description') ?? '').trim();
  const assigneeId = String(formData.get('assigneeId') ?? '').trim();
  const dueDate = String(formData.get('dueDate') ?? '').trim();
  const rawStatus = String(formData.get('status') ?? '');
  const rawPriority = String(formData.get('priority') ?? '');

  if (orgSlug.length === 0 || teamSlug.length === 0 || taskId.length === 0) {
    return { status: 'error', message: 'No pudimos identificar la tarea.' };
  }

  const fieldErrors: UpdateTaskState['fieldErrors'] = {};

  if (title.length === 0) {
    fieldErrors.title = 'El título es obligatorio';
  } else if (title.length > TITLE_MAX_LENGTH) {
    fieldErrors.title = `El título no puede superar los ${TITLE_MAX_LENGTH} caracteres`;
  }

  if (!isTaskStatus(rawStatus)) {
    fieldErrors.status = 'El estado seleccionado no es válido';
  }

  if (!isPriority(rawPriority)) {
    fieldErrors.priority = 'La prioridad seleccionada no es válida';
  }

  if (dueDate.length > 0 && Number.isNaN(Date.parse(dueDate))) {
    fieldErrors.dueDate = 'La fecha límite no es válida';
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { status: 'error', fieldErrors };
  }

  // La cadena vacía limpia el campo en la API (se guarda como null).
  const payload = {
    title,
    description: description.length > 0 ? description : null,
    status: rawStatus as TaskStatus,
    priority: rawPriority as Priority,
    assigneeId: assigneeId.length > 0 ? assigneeId : null,
    dueDate: dueDate.length > 0 ? dueDate : null,
  };

  try {
    const result = await authFetch(
      `/api/v1/organizations/${encodeURIComponent(orgSlug)}/teams/${encodeURIComponent(teamSlug)}/tasks/${encodeURIComponent(taskId)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
    );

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
      return { status: 'error', message: 'No tienes permiso para editar esta tarea.' };
    }

    if (result.response.status === 404) {
      return { status: 'error', message: 'No encontramos la tarea solicitada.' };
    }

    if (result.response.status === 400) {
      return {
        status: 'error',
        message: 'Revisa los datos de la tarea. El responsable debe pertenecer al equipo.',
      };
    }

    if (!result.response.ok) {
      return { status: 'error', message: 'No pudimos guardar los cambios. Intenta de nuevo.' };
    }
  } catch {
    return { status: 'error', message: 'No pudimos preparar la solicitud. Intenta de nuevo.' };
  }

  revalidate(orgSlug, teamSlug, taskId);
  return { status: 'success' };
}
