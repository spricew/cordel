'use server';

import { revalidatePath } from 'next/cache';
import type { Role } from '@cordel/types';

import { authFetch } from '@/lib/api';
import type { MutationResult, TeamMemberState } from '@/types';

type ManagedRole = Extract<Role, 'ADMIN' | 'MEMBER'>;

function isManagedRole(value: string): value is ManagedRole {
  return value === 'ADMIN' || value === 'MEMBER';
}

function failureMessage(status: number): string {
  if (status === 401) return 'Tu sesión expiró. Vuelve a iniciar sesión.';
  if (status === 403) return 'No tienes permiso para gestionar los miembros del equipo.';
  if (status === 404) return 'No encontramos el miembro solicitado.';
  if (status === 409) return 'Ese cambio entra en conflicto con el estado actual del equipo.';
  if (status === 400) return 'El usuario debe pertenecer a la organización.';
  return 'No pudimos completar la operación. Intenta de nuevo.';
}

function revalidate(orgSlug: string, teamSlug: string): void {
  revalidatePath(`/organizations/${orgSlug}/teams/${teamSlug}`);
  revalidatePath(`/organizations/${orgSlug}`);
}

export async function addTeamMemberAction(
  _previousState: TeamMemberState,
  formData: FormData,
): Promise<TeamMemberState> {
  const orgSlug = String(formData.get('orgSlug') ?? '')
    .trim()
    .toLowerCase();
  const teamSlug = String(formData.get('teamSlug') ?? '')
    .trim()
    .toLowerCase();
  const userId = String(formData.get('userId') ?? '').trim();
  const rawRole = String(formData.get('role') ?? 'MEMBER');

  if (orgSlug.length === 0 || teamSlug.length === 0) {
    return { status: 'error', message: 'No pudimos identificar el equipo.' };
  }

  const fieldErrors: TeamMemberState['fieldErrors'] = {};

  if (userId.length === 0) {
    fieldErrors.userId = 'Selecciona una persona de la organización';
  }

  if (!isManagedRole(rawRole)) {
    fieldErrors.role = 'El rol debe ser Administrador o Miembro';
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { status: 'error', fieldErrors };
  }

  try {
    const result = await authFetch(
      `/api/v1/organizations/${encodeURIComponent(orgSlug)}/teams/${encodeURIComponent(teamSlug)}/members`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, role: rawRole }),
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

    if (!result.response.ok) {
      return { status: 'error', message: failureMessage(result.response.status) };
    }
  } catch {
    return { status: 'error', message: 'No pudimos preparar la solicitud. Intenta de nuevo.' };
  }

  revalidate(orgSlug, teamSlug);
  return { status: 'success' };
}

export interface UpdateTeamMemberRoleInput {
  orgSlug: string;
  teamSlug: string;
  userId: string;
  role: ManagedRole;
}

export async function updateTeamMemberRoleAction(
  input: UpdateTeamMemberRoleInput,
): Promise<MutationResult> {
  const { orgSlug, teamSlug, userId, role } = input;

  if (orgSlug.length === 0 || teamSlug.length === 0 || userId.length === 0) {
    return { ok: false, message: 'No pudimos identificar al miembro.' };
  }

  try {
    const result = await authFetch(
      `/api/v1/organizations/${encodeURIComponent(orgSlug)}/teams/${encodeURIComponent(teamSlug)}/members/${encodeURIComponent(userId)}`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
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

export interface RemoveTeamMemberInput {
  orgSlug: string;
  teamSlug: string;
  userId: string;
}

export async function removeTeamMemberAction(
  input: RemoveTeamMemberInput,
): Promise<MutationResult> {
  const { orgSlug, teamSlug, userId } = input;

  if (orgSlug.length === 0 || teamSlug.length === 0 || userId.length === 0) {
    return { ok: false, message: 'No pudimos identificar al miembro.' };
  }

  try {
    const result = await authFetch(
      `/api/v1/organizations/${encodeURIComponent(orgSlug)}/teams/${encodeURIComponent(teamSlug)}/members/${encodeURIComponent(userId)}`,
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
