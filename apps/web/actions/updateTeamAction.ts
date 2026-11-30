'use server';

import { revalidatePath } from 'next/cache';

import { authFetch, type AuthFetchResult } from '@/lib/api';
import {
  NAME_MAX_LENGTH,
  NAME_MIN_LENGTH,
  TEAM_DESCRIPTION_MAX_LENGTH,
} from '@/lib/organizations/presentation';
import type { UpdateTeamState } from '@/types';

export async function updateTeamAction(
  _previousState: UpdateTeamState,
  formData: FormData,
): Promise<UpdateTeamState> {
  const orgSlug = String(formData.get('orgSlug') ?? '')
    .trim()
    .toLowerCase();
  const teamSlug = String(formData.get('teamSlug') ?? '')
    .trim()
    .toLowerCase();
  const name = String(formData.get('name') ?? '').trim();
  const description = String(formData.get('description') ?? '').trim();

  if (orgSlug.length === 0 || teamSlug.length === 0) {
    return { status: 'error', message: 'No pudimos identificar el equipo.' };
  }

  const fieldErrors: UpdateTeamState['fieldErrors'] = {};

  if (name.length < NAME_MIN_LENGTH) {
    fieldErrors.name = `El nombre debe tener al menos ${NAME_MIN_LENGTH} caracteres`;
  } else if (name.length > NAME_MAX_LENGTH) {
    fieldErrors.name = `El nombre no puede superar los ${NAME_MAX_LENGTH} caracteres`;
  }

  if (description.length > TEAM_DESCRIPTION_MAX_LENGTH) {
    fieldErrors.description = `La descripción no puede superar los ${TEAM_DESCRIPTION_MAX_LENGTH} caracteres`;
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { status: 'error', fieldErrors };
  }

  let result: AuthFetchResult;

  try {
    result = await authFetch(
      `/api/v1/organizations/${encodeURIComponent(orgSlug)}/teams/${encodeURIComponent(teamSlug)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        // La cadena vacía borra la descripción: el DTO la convierte en null.
        body: JSON.stringify({ name, description }),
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
    return { status: 'error', message: 'No tienes permiso para editar este equipo.' };
  }

  if (result.response.status === 404) {
    return { status: 'error', message: 'No encontramos el equipo solicitado.' };
  }

  if (!result.response.ok) {
    return { status: 'error', message: 'No pudimos guardar los cambios. Intenta de nuevo.' };
  }

  revalidatePath(`/organizations/${orgSlug}`);
  revalidatePath(`/organizations/${orgSlug}/teams/${teamSlug}`);

  return { status: 'success' };
}
