'use server';

import { revalidatePath } from 'next/cache';

import { authFetch, type AuthFetchResult } from '@/lib/api';
import { readApiMessage } from '@/lib/api-error-message';
import type { UpdateProfileState } from '@/types';

const NAME_MIN_LENGTH = 1;
const NAME_MAX_LENGTH = 100;

export async function updateProfileAction(
  _previousState: UpdateProfileState,
  formData: FormData,
): Promise<UpdateProfileState> {
  const name = String(formData.get('name') ?? '').trim();

  if (name.length < NAME_MIN_LENGTH) {
    return { status: 'error', fieldErrors: { name: 'El nombre es obligatorio' } };
  }

  if (name.length > NAME_MAX_LENGTH) {
    return {
      status: 'error',
      fieldErrors: { name: `El nombre no puede superar los ${NAME_MAX_LENGTH} caracteres` },
    };
  }

  let result: AuthFetchResult;

  try {
    result = await authFetch('/api/v1/auth/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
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

  if (!result.response.ok) {
    const apiMessage =
      result.response.status === 400 ? await readApiMessage(result.response) : undefined;
    return {
      status: 'error',
      message: apiMessage ?? 'No pudimos guardar el perfil. Intenta de nuevo.',
    };
  }

  // El nombre aparece en la barra superior de todo el espacio de trabajo.
  revalidatePath('/', 'layout');

  return { status: 'success', message: 'Perfil actualizado.' };
}
