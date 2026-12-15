'use server';

import { revalidatePath } from 'next/cache';

import { authFetch } from '@/lib/api';
import { readApiMessage } from '@/lib/api-error-message';
import { ATTACHMENT_MAX_BYTES } from '@/lib/attachments/limits';
import type { MutationResult } from '@/types';

export interface AttachmentTargetInput {
  orgSlug: string;
  teamSlug: string;
  taskId: string;
}

export interface DeleteAttachmentInput extends AttachmentTargetInput {
  attachmentId: string;
}

function attachmentsPath(input: AttachmentTargetInput): string {
  return `/api/v1/organizations/${encodeURIComponent(input.orgSlug)}/teams/${encodeURIComponent(input.teamSlug)}/tasks/${encodeURIComponent(input.taskId)}/attachments`;
}

function revalidate(orgSlug: string, teamSlug: string, taskId: string): void {
  revalidatePath(`/organizations/${orgSlug}/teams/${teamSlug}/tasks/${taskId}`);
  revalidatePath(`/organizations/${orgSlug}/teams/${teamSlug}`);
  revalidatePath(`/organizations/${orgSlug}`);
}

function failureMessage(status: number): string {
  if (status === 401) return 'Tu sesión expiró. Vuelve a iniciar sesión.';
  if (status === 403) return 'Solo quien subió el archivo puede eliminarlo.';
  if (status === 404) return 'No encontramos el adjunto.';
  if (status === 400) return 'Revisa el archivo e intenta de nuevo.';
  return 'No pudimos completar la operación. Intenta de nuevo.';
}

function connectionMessage(reason: 'no-session' | 'unavailable'): string {
  return reason === 'no-session'
    ? 'Tu sesión expiró. Vuelve a iniciar sesión.'
    : 'No pudimos conectar con el servidor. Intenta de nuevo.';
}

export async function uploadAttachmentAction(formData: FormData): Promise<MutationResult> {
  const orgSlug = String(formData.get('orgSlug') ?? '')
    .trim()
    .toLowerCase();
  const teamSlug = String(formData.get('teamSlug') ?? '')
    .trim()
    .toLowerCase();
  const taskId = String(formData.get('taskId') ?? '').trim();
  const file = formData.get('file');

  if (orgSlug.length === 0 || teamSlug.length === 0 || taskId.length === 0) {
    return { ok: false, message: 'No pudimos identificar la tarea.' };
  }

  if (!(file instanceof File)) {
    return { ok: false, message: 'Selecciona un archivo para adjuntar.' };
  }

  if (file.size === 0) {
    return { ok: false, message: 'El archivo está vacío.' };
  }

  if (file.size > ATTACHMENT_MAX_BYTES) {
    return { ok: false, message: 'El archivo supera el límite de 5 MB.' };
  }

  if (file.name.length > 255) {
    return { ok: false, message: 'El nombre del archivo no puede superar 255 caracteres.' };
  }

  // El tipo lo declara el navegador; la API valida la forma tipo/subtipo.
  const mimeType = file.type.trim() === '' ? 'application/octet-stream' : file.type.trim();
  const contentBase64 = Buffer.from(await file.arrayBuffer()).toString('base64');

  try {
    const result = await authFetch(attachmentsPath({ orgSlug, teamSlug, taskId }), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileName: file.name,
        mimeType,
        contentBase64,
      }),
    });

    if (!result.ok) {
      return { ok: false, message: connectionMessage(result.reason) };
    }

    if (!result.response.ok) {
      const apiMessage = await readApiMessage(result.response);
      return { ok: false, message: apiMessage ?? failureMessage(result.response.status) };
    }
  } catch {
    return { ok: false, message: 'No pudimos preparar la solicitud. Intenta de nuevo.' };
  }

  revalidate(orgSlug, teamSlug, taskId);
  return { ok: true };
}

export async function deleteAttachmentAction(
  input: DeleteAttachmentInput,
): Promise<MutationResult> {
  const { orgSlug, teamSlug, taskId, attachmentId } = input;

  if (
    orgSlug.length === 0 ||
    teamSlug.length === 0 ||
    taskId.length === 0 ||
    attachmentId.length === 0
  ) {
    return { ok: false, message: 'No pudimos identificar el adjunto.' };
  }

  try {
    const result = await authFetch(
      `${attachmentsPath(input)}/${encodeURIComponent(attachmentId)}`,
      { method: 'DELETE' },
    );

    if (!result.ok) {
      return { ok: false, message: connectionMessage(result.reason) };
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
