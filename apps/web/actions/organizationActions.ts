'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { Role } from '@cordel/types';

import { authFetch } from '@/lib/api';
import { readApiMessage } from '@/lib/api-error-message';
import type { MutationResult, UpdateOrganizationState } from '@/types';

type ManagedRole = Extract<Role, 'ADMIN' | 'MEMBER'>;

const NAME_MIN_LENGTH = 2;
const NAME_MAX_LENGTH = 100;
const SLUG_MAX_LENGTH = 100;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isManagedRole(value: string): value is ManagedRole {
  return value === 'ADMIN' || value === 'MEMBER';
}

function failureMessage(status: number): string {
  if (status === 401) return 'Tu sesión expiró. Vuelve a iniciar sesión.';
  if (status === 403) return 'No tienes permiso para administrar esta organización.';
  if (status === 404) return 'No encontramos la organización o el miembro solicitado.';
  if (status === 409) return 'Ese cambio entra en conflicto con el estado actual.';
  return 'No pudimos completar la operación. Intenta de nuevo.';
}

function revalidate(orgSlug: string): void {
  revalidatePath(`/organizations/${orgSlug}`);
  revalidatePath('/organizations');
}

export async function updateOrganizationAction(
  _previousState: UpdateOrganizationState,
  formData: FormData,
): Promise<UpdateOrganizationState> {
  const orgSlug = String(formData.get('orgSlug') ?? '').trim();
  const name = String(formData.get('name') ?? '').trim();
  const slug = String(formData.get('slug') ?? '')
    .trim()
    .toLowerCase();

  if (orgSlug.length === 0) {
    return { status: 'error', message: 'No pudimos identificar la organización.' };
  }

  const fieldErrors: UpdateOrganizationState['fieldErrors'] = {};

  if (name.length < NAME_MIN_LENGTH) {
    fieldErrors.name = `El nombre debe tener al menos ${NAME_MIN_LENGTH} caracteres`;
  } else if (name.length > NAME_MAX_LENGTH) {
    fieldErrors.name = `El nombre no puede superar los ${NAME_MAX_LENGTH} caracteres`;
  }

  if (slug.length === 0) {
    fieldErrors.slug = 'El identificador es obligatorio';
  } else if (slug.length > SLUG_MAX_LENGTH) {
    fieldErrors.slug = `El identificador no puede superar los ${SLUG_MAX_LENGTH} caracteres`;
  } else if (!SLUG_PATTERN.test(slug)) {
    fieldErrors.slug = 'No puede empezar ni terminar con guion, ni tener guiones seguidos';
  }

  if (fieldErrors.name !== undefined || fieldErrors.slug !== undefined) {
    return { status: 'error', fieldErrors };
  }

  try {
    const result = await authFetch(`/api/v1/organizations/${encodeURIComponent(orgSlug)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, slug }),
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

    if (result.response.status === 409) {
      return {
        status: 'error',
        fieldErrors: { slug: 'Ese identificador ya está en uso' },
      };
    }

    if (!result.response.ok) {
      const apiMessage =
        result.response.status === 400 ? await readApiMessage(result.response) : undefined;
      return {
        status: 'error',
        message: apiMessage ?? failureMessage(result.response.status),
      };
    }
  } catch {
    return { status: 'error', message: 'No pudimos preparar la solicitud. Intenta de nuevo.' };
  }

  revalidate(orgSlug);
  if (slug !== orgSlug) {
    revalidate(slug);
  }

  return { status: 'success', slug };
}

export interface DeleteOrganizationInput {
  orgSlug: string;
  confirmation: string;
}

export async function deleteOrganizationAction(
  input: DeleteOrganizationInput,
): Promise<MutationResult> {
  const { orgSlug, confirmation } = input;

  if (orgSlug.length === 0) {
    return { ok: false, message: 'No pudimos identificar la organización.' };
  }

  if (confirmation.trim() !== orgSlug) {
    return { ok: false, message: 'Escribe el identificador exacto para confirmar.' };
  }

  try {
    const result = await authFetch(`/api/v1/organizations/${encodeURIComponent(orgSlug)}`, {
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

  revalidate(orgSlug);
  redirect('/organizations');
}

export interface UpdateOrganizationMemberRoleInput {
  orgSlug: string;
  userId: string;
  role: ManagedRole;
}

export async function updateOrganizationMemberRoleAction(
  input: UpdateOrganizationMemberRoleInput,
): Promise<MutationResult> {
  const { orgSlug, userId, role } = input;

  if (orgSlug.length === 0 || userId.length === 0 || !isManagedRole(role)) {
    return { ok: false, message: 'No pudimos identificar al miembro.' };
  }

  try {
    const result = await authFetch(
      `/api/v1/organizations/${encodeURIComponent(orgSlug)}/members/${encodeURIComponent(userId)}`,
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
      const apiMessage =
        result.response.status === 400 || result.response.status === 409
          ? await readApiMessage(result.response)
          : undefined;
      return { ok: false, message: apiMessage ?? failureMessage(result.response.status) };
    }
  } catch {
    return { ok: false, message: 'No pudimos preparar la solicitud. Intenta de nuevo.' };
  }

  revalidate(orgSlug);
  return { ok: true };
}

export interface RemoveOrganizationMemberInput {
  orgSlug: string;
  userId: string;
}

export async function removeOrganizationMemberAction(
  input: RemoveOrganizationMemberInput,
): Promise<MutationResult> {
  const { orgSlug, userId } = input;

  if (orgSlug.length === 0 || userId.length === 0) {
    return { ok: false, message: 'No pudimos identificar al miembro.' };
  }

  try {
    const result = await authFetch(
      `/api/v1/organizations/${encodeURIComponent(orgSlug)}/members/${encodeURIComponent(userId)}`,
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

  revalidate(orgSlug);
  return { ok: true };
}

export interface TransferOrganizationOwnershipInput {
  orgSlug: string;
  userId: string;
}

export async function transferOrganizationOwnershipAction(
  input: TransferOrganizationOwnershipInput,
): Promise<MutationResult> {
  const { orgSlug, userId } = input;

  if (orgSlug.length === 0 || userId.length === 0) {
    return { ok: false, message: 'No pudimos identificar al miembro.' };
  }

  try {
    const result = await authFetch(
      `/api/v1/organizations/${encodeURIComponent(orgSlug)}/transfer-ownership`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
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
      const apiMessage =
        result.response.status === 400 ||
        result.response.status === 403 ||
        result.response.status === 409
          ? await readApiMessage(result.response)
          : undefined;
      return { ok: false, message: apiMessage ?? failureMessage(result.response.status) };
    }
  } catch {
    return { ok: false, message: 'No pudimos preparar la solicitud. Intenta de nuevo.' };
  }

  revalidate(orgSlug);
  return { ok: true };
}
