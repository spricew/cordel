'use server';

import { authFetch, type AuthFetchResult } from '@/lib/api';
import { readApiMessage } from '@/lib/api-error-message';
import type { ChangePasswordState } from '@/types';

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 72;

export async function changePasswordAction(
  _previousState: ChangePasswordState,
  formData: FormData,
): Promise<ChangePasswordState> {
  const currentPassword = String(formData.get('currentPassword') ?? '');
  const newPassword = String(formData.get('newPassword') ?? '');
  const confirmPassword = String(formData.get('confirmPassword') ?? '');

  const fieldErrors: NonNullable<ChangePasswordState['fieldErrors']> = {};

  if (currentPassword === '') {
    fieldErrors.currentPassword = 'Escribe tu contraseña actual';
  }

  if (newPassword.length < MIN_PASSWORD_LENGTH) {
    fieldErrors.newPassword = `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres`;
  } else if (newPassword.length > MAX_PASSWORD_LENGTH) {
    fieldErrors.newPassword = `La contraseña no puede superar los ${MAX_PASSWORD_LENGTH} caracteres`;
  } else if (newPassword === currentPassword) {
    fieldErrors.newPassword = 'La nueva contraseña debe ser diferente a la actual';
  }

  if (newPassword !== confirmPassword) {
    fieldErrors.confirmPassword = 'Las contraseñas no coinciden';
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { status: 'error', fieldErrors };
  }

  let result: AuthFetchResult;

  try {
    result = await authFetch('/api/v1/auth/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword }),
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
      message: apiMessage ?? 'No pudimos guardar la contraseña. Intenta de nuevo.',
    };
  }

  return {
    status: 'success',
    message: 'Contraseña actualizada. Cerramos las sesiones en otros dispositivos.',
  };
}
