'use server';

import { revalidatePath } from 'next/cache';
import type { Priority, TaskStatus } from '@cordel/types';

import { authFetch } from '@/lib/api';
import { readApiMessage } from '@/lib/api-error-message';
import { PRIORITY_OPTIONS, TASK_STATUS_OPTIONS } from '@/lib/teams/presentation';
import type { MutationResult, SubtaskFormState } from '@/types';

const TITLE_MAX_LENGTH = 150;

export interface CreateSubtaskInput {
  orgSlug: string;
  teamSlug: string;
  taskId: string;
}

export interface UpdateSubtaskInput extends CreateSubtaskInput {
  subtaskId: string;
}

export interface UpdateSubtaskStatusInput extends UpdateSubtaskInput {
  status: TaskStatus;
  blockedReason?: string;
}

export type DeleteSubtaskInput = UpdateSubtaskInput;

function isTaskStatus(value: string): value is TaskStatus {
  return TASK_STATUS_OPTIONS.includes(value as TaskStatus);
}

function isPriority(value: string): value is Priority {
  return PRIORITY_OPTIONS.includes(value as Priority);
}

function revalidate(orgSlug: string, teamSlug: string, taskId?: string): void {
  if (taskId !== undefined) {
    revalidatePath(`/organizations/${orgSlug}/teams/${teamSlug}/tasks/${taskId}`);
  }
  revalidatePath(`/organizations/${orgSlug}/teams/${teamSlug}`);
  revalidatePath(`/organizations/${orgSlug}`);
}

function subtaskPath(input: CreateSubtaskInput): string {
  return `/api/v1/organizations/${encodeURIComponent(input.orgSlug)}/teams/${encodeURIComponent(input.teamSlug)}/tasks/${encodeURIComponent(input.taskId)}/subtasks`;
}

function subtaskItemPath(input: UpdateSubtaskInput): string {
  return `${subtaskPath(input)}/${encodeURIComponent(input.subtaskId)}`;
}

function failureMessage(status: number): string {
  if (status === 401) return 'Tu sesión expiró. Vuelve a iniciar sesión.';
  if (status === 403) return 'No tienes permiso para modificar esta subtarea.';
  if (status === 404) return 'No encontramos la subtarea solicitada.';
  if (status === 409) return 'Esa dependencia ya existe.';
  return 'No pudimos completar la operación. Intenta de nuevo.';
}

type FormFields = {
  orgSlug: string;
  teamSlug: string;
  taskId: string;
  subtaskId: string;
  title: string;
  description: string;
  dueDate: string;
  rawStatus: string;
  rawPriority: string;
  blockedReason: string;
};

function readForm(formData: FormData): FormFields {
  return {
    orgSlug: String(formData.get('orgSlug') ?? '')
      .trim()
      .toLowerCase(),
    teamSlug: String(formData.get('teamSlug') ?? '')
      .trim()
      .toLowerCase(),
    taskId: String(formData.get('taskId') ?? '').trim(),
    subtaskId: String(formData.get('subtaskId') ?? '').trim(),
    title: String(formData.get('title') ?? '').trim(),
    description: String(formData.get('description') ?? '').trim(),
    dueDate: String(formData.get('dueDate') ?? '').trim(),
    rawStatus: String(formData.get('status') ?? ''),
    rawPriority: String(formData.get('priority') ?? ''),
    blockedReason: String(formData.get('blockedReason') ?? '').trim(),
  };
}

function validateForm(fields: FormFields): SubtaskFormState['fieldErrors'] {
  const fieldErrors: NonNullable<SubtaskFormState['fieldErrors']> = {};

  if (fields.title.length === 0) {
    fieldErrors.title = 'El título es obligatorio';
  } else if (fields.title.length > TITLE_MAX_LENGTH) {
    fieldErrors.title = `El título no puede superar los ${TITLE_MAX_LENGTH} caracteres`;
  }

  if (!isTaskStatus(fields.rawStatus)) {
    fieldErrors.status = 'El estado seleccionado no es válido';
  }

  if (!isPriority(fields.rawPriority)) {
    fieldErrors.priority = 'La prioridad seleccionada no es válida';
  }

  if (fields.dueDate.length > 0 && Number.isNaN(Date.parse(fields.dueDate))) {
    fieldErrors.dueDate = 'La fecha límite no es válida';
  }

  if (fields.rawStatus === 'BLOCKED' && fields.blockedReason.length === 0) {
    fieldErrors.blockedReason = 'Explica por qué está bloqueada';
  }

  return Object.keys(fieldErrors).length > 0 ? fieldErrors : undefined;
}

export async function createSubtaskAction(
  _previousState: SubtaskFormState,
  formData: FormData,
): Promise<SubtaskFormState> {
  const fields = readForm(formData);

  if (fields.orgSlug.length === 0 || fields.teamSlug.length === 0 || fields.taskId.length === 0) {
    return { status: 'error', message: 'No pudimos identificar la tarea.' };
  }

  const fieldErrors = validateForm(fields);
  if (fieldErrors !== undefined) {
    return { status: 'error', fieldErrors };
  }

  const status = fields.rawStatus as TaskStatus;
  const payload: Record<string, unknown> = {
    title: fields.title,
    status,
    priority: fields.rawPriority,
  };

  if (fields.description.length > 0) payload.description = fields.description;
  if (fields.dueDate.length > 0) payload.dueDate = fields.dueDate;
  if (status === 'BLOCKED') payload.blockedReason = fields.blockedReason;

  try {
    const result = await authFetch(subtaskPath(fields), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!result.ok) {
      return {
        status: 'error',
        message:
          result.reason === 'no-session'
            ? 'Tu sesión expiró. Vuelve a iniciar sesión.'
            : 'No pudimos conectar con el servidor. Intenta de nuevo.',
      };
    }

    if (!result.response.ok) {
      if (result.response.status === 400) {
        const apiMessage = await readApiMessage(result.response);
        return {
          status: 'error',
          message: apiMessage ?? 'Revisa los datos de la subtarea e intenta de nuevo.',
        };
      }

      return { status: 'error', message: failureMessage(result.response.status) };
    }
  } catch {
    return { status: 'error', message: 'No pudimos preparar la solicitud. Intenta de nuevo.' };
  }

  revalidate(fields.orgSlug, fields.teamSlug, fields.taskId);
  return { status: 'success' };
}

export async function updateSubtaskAction(
  _previousState: SubtaskFormState,
  formData: FormData,
): Promise<SubtaskFormState> {
  const fields = readForm(formData);

  if (fields.subtaskId.length === 0) {
    return { status: 'error', message: 'No pudimos identificar la subtarea.' };
  }

  if (fields.orgSlug.length === 0 || fields.teamSlug.length === 0 || fields.taskId.length === 0) {
    return { status: 'error', message: 'No pudimos identificar la tarea.' };
  }

  const fieldErrors = validateForm(fields);
  if (fieldErrors !== undefined) {
    return { status: 'error', fieldErrors };
  }

  const status = fields.rawStatus as TaskStatus;
  const payload: Record<string, unknown> = {
    title: fields.title,
    // La cadena vacía limpia la descripción en la API (queda en null).
    description: fields.description,
    status,
    priority: fields.rawPriority,
    // La cadena vacía quita la fecha límite en la API.
    dueDate: fields.dueDate,
  };

  if (status === 'BLOCKED') payload.blockedReason = fields.blockedReason;

  try {
    const result = await authFetch(subtaskItemPath(fields), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!result.ok) {
      return {
        status: 'error',
        message:
          result.reason === 'no-session'
            ? 'Tu sesión expiró. Vuelve a iniciar sesión.'
            : 'No pudimos conectar con el servidor. Intenta de nuevo.',
      };
    }

    if (!result.response.ok) {
      if (result.response.status === 400) {
        const apiMessage = await readApiMessage(result.response);
        return {
          status: 'error',
          message: apiMessage ?? 'Revisa los datos de la subtarea e intenta de nuevo.',
        };
      }

      return { status: 'error', message: failureMessage(result.response.status) };
    }
  } catch {
    return { status: 'error', message: 'No pudimos preparar la solicitud. Intenta de nuevo.' };
  }

  revalidate(fields.orgSlug, fields.teamSlug, fields.taskId);
  return { status: 'success' };
}

export async function updateSubtaskStatusAction(
  input: UpdateSubtaskStatusInput,
): Promise<MutationResult> {
  const { orgSlug, teamSlug, taskId, subtaskId, status } = input;
  const blockedReason = input.blockedReason?.trim() ?? '';

  if (
    orgSlug.length === 0 ||
    teamSlug.length === 0 ||
    taskId.length === 0 ||
    subtaskId.length === 0
  ) {
    return { ok: false, message: 'No pudimos identificar la subtarea.' };
  }

  if (!isTaskStatus(status)) {
    return { ok: false, message: 'El estado seleccionado no es válido.' };
  }

  if (status === 'BLOCKED' && blockedReason.length === 0) {
    return { ok: false, message: 'Explica por qué está bloqueada.' };
  }

  const payload: Record<string, unknown> = { status };
  if (status === 'BLOCKED') payload.blockedReason = blockedReason;

  try {
    const result = await authFetch(subtaskItemPath({ orgSlug, teamSlug, taskId, subtaskId }), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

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
      if (result.response.status === 400) {
        const apiMessage = await readApiMessage(result.response);
        return { ok: false, message: apiMessage ?? 'No pudimos cambiar el estado.' };
      }

      return { ok: false, message: failureMessage(result.response.status) };
    }
  } catch {
    return { ok: false, message: 'No pudimos preparar la solicitud. Intenta de nuevo.' };
  }

  revalidate(orgSlug, teamSlug, taskId);
  return { ok: true };
}

export async function deleteSubtaskAction(input: DeleteSubtaskInput): Promise<MutationResult> {
  const { orgSlug, teamSlug, taskId, subtaskId } = input;

  if (
    orgSlug.length === 0 ||
    teamSlug.length === 0 ||
    taskId.length === 0 ||
    subtaskId.length === 0
  ) {
    return { ok: false, message: 'No pudimos identificar la subtarea.' };
  }

  try {
    const result = await authFetch(subtaskItemPath({ orgSlug, teamSlug, taskId, subtaskId }), {
      method: 'DELETE',
    });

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

export interface SubtaskDependencyInput extends UpdateSubtaskInput {
  dependsOnSubtaskId: string;
}

export async function addSubtaskDependencyAction(
  input: SubtaskDependencyInput,
): Promise<MutationResult> {
  const { orgSlug, teamSlug, taskId, subtaskId, dependsOnSubtaskId } = input;

  if (
    orgSlug.length === 0 ||
    teamSlug.length === 0 ||
    taskId.length === 0 ||
    subtaskId.length === 0 ||
    dependsOnSubtaskId.length === 0
  ) {
    return { ok: false, message: 'No pudimos identificar la dependencia.' };
  }

  try {
    const result = await authFetch(`${subtaskItemPath(input)}/dependencies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dependsOnSubtaskId }),
    });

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
      if (result.response.status === 400 || result.response.status === 409) {
        const apiMessage = await readApiMessage(result.response);
        return { ok: false, message: apiMessage ?? failureMessage(result.response.status) };
      }

      return { ok: false, message: failureMessage(result.response.status) };
    }
  } catch {
    return { ok: false, message: 'No pudimos preparar la solicitud. Intenta de nuevo.' };
  }

  revalidate(orgSlug, teamSlug, taskId);
  return { ok: true };
}

export async function removeSubtaskDependencyAction(
  input: SubtaskDependencyInput,
): Promise<MutationResult> {
  const { orgSlug, teamSlug, taskId, subtaskId, dependsOnSubtaskId } = input;

  if (
    orgSlug.length === 0 ||
    teamSlug.length === 0 ||
    taskId.length === 0 ||
    subtaskId.length === 0 ||
    dependsOnSubtaskId.length === 0
  ) {
    return { ok: false, message: 'No pudimos identificar la dependencia.' };
  }

  try {
    const result = await authFetch(
      `${subtaskItemPath(input)}/dependencies/${encodeURIComponent(dependsOnSubtaskId)}`,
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
