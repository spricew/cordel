'use server';

import { revalidatePath } from 'next/cache';

import { authFetch } from '@/lib/api';
import { readApiMessage } from '@/lib/api-error-message';
import type { MutationResult } from '@/types';

const BODY_MAX_LENGTH = 2000;

export interface CommentTargetInput {
  orgSlug: string;
  teamSlug: string;
  taskId: string;
}

export interface CreateCommentInput extends CommentTargetInput {
  body: string;
}

export interface UpdateCommentInput extends CommentTargetInput {
  commentId: string;
  body: string;
}

export interface DeleteCommentInput extends CommentTargetInput {
  commentId: string;
}

function commentsPath(input: CommentTargetInput): string {
  return `/api/v1/organizations/${encodeURIComponent(input.orgSlug)}/teams/${encodeURIComponent(input.teamSlug)}/tasks/${encodeURIComponent(input.taskId)}/comments`;
}

function revalidate(orgSlug: string, teamSlug: string, taskId: string): void {
  revalidatePath(`/organizations/${orgSlug}/teams/${teamSlug}/tasks/${taskId}`);
  revalidatePath(`/organizations/${orgSlug}/teams/${teamSlug}`);
  revalidatePath(`/organizations/${orgSlug}`);
}

function failureMessage(status: number): string {
  if (status === 401) return 'Tu sesión expiró. Vuelve a iniciar sesión.';
  if (status === 403) return 'Solo el autor puede editar o eliminar su comentario.';
  if (status === 404) return 'No encontramos el comentario.';
  if (status === 400) return 'Revisa el comentario e intenta de nuevo.';
  return 'No pudimos completar la operación. Intenta de nuevo.';
}

function validateBody(body: string): string | undefined {
  const trimmed = body.trim();

  if (trimmed.length === 0) return 'Escribe un comentario antes de enviarlo.';
  if (trimmed.length > BODY_MAX_LENGTH) {
    return `El comentario no puede superar los ${BODY_MAX_LENGTH} caracteres.`;
  }

  return undefined;
}

function connectionMessage(reason: 'no-session' | 'unavailable'): string {
  return reason === 'no-session'
    ? 'Tu sesión expiró. Vuelve a iniciar sesión.'
    : 'No pudimos conectar con el servidor. Intenta de nuevo.';
}

export async function createCommentAction(input: CreateCommentInput): Promise<MutationResult> {
  const { orgSlug, teamSlug, taskId } = input;

  if (orgSlug.length === 0 || teamSlug.length === 0 || taskId.length === 0) {
    return { ok: false, message: 'No pudimos identificar la tarea.' };
  }

  const validation = validateBody(input.body);
  if (validation !== undefined) {
    return { ok: false, message: validation };
  }

  try {
    const result = await authFetch(commentsPath(input), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: input.body }),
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

export async function updateCommentAction(input: UpdateCommentInput): Promise<MutationResult> {
  const { orgSlug, teamSlug, taskId, commentId } = input;

  if (
    orgSlug.length === 0 ||
    teamSlug.length === 0 ||
    taskId.length === 0 ||
    commentId.length === 0
  ) {
    return { ok: false, message: 'No pudimos identificar el comentario.' };
  }

  const validation = validateBody(input.body);
  if (validation !== undefined) {
    return { ok: false, message: validation };
  }

  try {
    const result = await authFetch(`${commentsPath(input)}/${encodeURIComponent(commentId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: input.body }),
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

export async function deleteCommentAction(input: DeleteCommentInput): Promise<MutationResult> {
  const { orgSlug, teamSlug, taskId, commentId } = input;

  if (
    orgSlug.length === 0 ||
    teamSlug.length === 0 ||
    taskId.length === 0 ||
    commentId.length === 0
  ) {
    return { ok: false, message: 'No pudimos identificar el comentario.' };
  }

  try {
    const result = await authFetch(`${commentsPath(input)}/${encodeURIComponent(commentId)}`, {
      method: 'DELETE',
    });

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
