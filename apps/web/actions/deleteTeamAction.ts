'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { authFetch } from '@/lib/api';
import { readApiMessage } from '@/lib/api-error-message';
import type { MutationResult } from '@/types';

export interface DeleteTeamInput {
  orgSlug: string;
  teamSlug: string;
  confirmation: string;
}

function failureMessage(status: number): string {
  if (status === 401) return 'Tu sesión expiró. Vuelve a iniciar sesión.';
  if (status === 403) return 'Solo el propietario puede eliminar este equipo.';
  if (status === 404) return 'No encontramos el equipo solicitado.';
  if (status === 409) return 'Ese cambio entra en conflicto con el estado actual.';
  return 'No pudimos eliminar el equipo. Intenta de nuevo.';
}

export async function deleteTeamAction(input: DeleteTeamInput): Promise<MutationResult> {
  const { orgSlug, teamSlug, confirmation } = input;

  if (orgSlug.length === 0 || teamSlug.length === 0) {
    return { ok: false, message: 'No pudimos identificar el equipo.' };
  }

  if (confirmation.trim() !== teamSlug) {
    return { ok: false, message: 'Escribe el identificador exacto para confirmar.' };
  }

  try {
    const result = await authFetch(
      `/api/v1/organizations/${encodeURIComponent(orgSlug)}/teams/${encodeURIComponent(teamSlug)}`,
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
      const apiMessage =
        result.response.status === 400 || result.response.status === 409
          ? await readApiMessage(result.response)
          : undefined;
      return { ok: false, message: apiMessage ?? failureMessage(result.response.status) };
    }
  } catch {
    return { ok: false, message: 'No pudimos preparar la solicitud. Intenta de nuevo.' };
  }

  revalidatePath('/organizations');
  revalidatePath(`/organizations/${orgSlug}`);
  revalidatePath(`/organizations/${orgSlug}/teams/${teamSlug}`);
  redirect(`/organizations/${encodeURIComponent(orgSlug)}?tab=teams`);
}
