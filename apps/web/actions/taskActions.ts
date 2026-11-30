'use server';

import { revalidatePath } from 'next/cache';
import type { TaskStatus } from '@cordel/types';

import { authFetch } from '@/lib/api';
import type { MutationResult } from '@/types';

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

function revalidate(orgSlug: string, teamSlug: string): void {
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

  revalidate(orgSlug, teamSlug);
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

  revalidate(orgSlug, teamSlug);
  return { ok: true };
}
