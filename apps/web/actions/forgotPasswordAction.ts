'use server';

import type { ForgotPasswordState } from '@/types';

const API_URL = process.env.API_URL;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function forgotPasswordAction(
  _previousState: ForgotPasswordState,
  formData: FormData,
): Promise<ForgotPasswordState> {
  const email = String(formData.get('email') ?? '')
    .trim()
    .toLowerCase();

  if (!EMAIL_PATTERN.test(email)) {
    return { status: 'error', message: 'Escribe un correo válido' };
  }

  if (!API_URL) {
    return { status: 'error', message: 'Falta configurar API_URL en el servidor' };
  }

  let response: Response;

  try {
    response = await fetch(`${API_URL}/api/v1/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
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

  if (!response.ok) {
    return { status: 'error', message: 'No pudimos enviar el enlace. Intenta de nuevo.' };
  }

  // Misma respuesta exista o no la cuenta: no se revela qué correos están
  // registrados.
  return {
    status: 'success',
    message: 'Si el correo está registrado, te enviamos un enlace para restablecer la contraseña.',
  };
}
