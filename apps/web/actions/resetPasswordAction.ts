'use server';

import { redirect } from 'next/navigation';

import { endSession } from '@/lib/auth/end-session';
import type { ResetPasswordState } from '@/types';

const API_URL = process.env.API_URL;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 72;

export async function resetPasswordAction(
  _previousState: ResetPasswordState,
  formData: FormData,
): Promise<ResetPasswordState> {
  const token = String(formData.get('token') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const confirmPassword = String(formData.get('confirmPassword') ?? '');

  if (token === '') {
    return { status: 'error', message: 'El enlace no es válido. Pide uno nuevo.' };
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    return {
      status: 'error',
      message: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres`,
    };
  }

  if (password.length > MAX_PASSWORD_LENGTH) {
    return {
      status: 'error',
      message: `La contraseña no puede superar los ${MAX_PASSWORD_LENGTH} caracteres`,
    };
  }

  if (password !== confirmPassword) {
    return { status: 'error', message: 'Las contraseñas no coinciden' };
  }

  if (!API_URL) {
    return { status: 'error', message: 'Falta configurar API_URL en el servidor' };
  }

  let response: Response;

  try {
    response = await fetch(`${API_URL}/api/v1/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, password }),
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return { status: 'error', message: 'No pudimos conectar con el servidor. Intenta de nuevo.' };
  }

  if (response.status === 429) {
    return {
      status: 'error',
      message: 'Demasiadas solicitudes. Espera unos minutos e intenta de nuevo.',
    };
  }

  if (response.status === 400 || response.status === 409) {
    return {
      status: 'error',
      message: 'El enlace no es válido o venció. Pide uno nuevo.',
    };
  }

  if (!response.ok) {
    return { status: 'error', message: 'No pudimos guardar la contraseña. Intenta de nuevo.' };
  }

  // La API ya revocó todas las sesiones del usuario; se limpia también la
  // cookie local para que el login no rebote contra una sesión muerta.
  await endSession();
  redirect('/login?reset=1');
}
