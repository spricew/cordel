'use server';

import { authFetch, type AuthFetchResult } from '@/lib/api';
import type { EmailVerificationState } from '@/types';

export async function resendVerificationAction(): Promise<EmailVerificationState> {
  let result: AuthFetchResult;

  try {
    result = await authFetch('/api/v1/auth/resend-verification', { method: 'POST' });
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

  if (result.response.status === 429) {
    return {
      status: 'error',
      message: 'Demasiadas solicitudes. Espera unos minutos e intenta de nuevo.',
    };
  }

  if (!result.response.ok) {
    return { status: 'error', message: 'No pudimos reenviar el correo. Intenta de nuevo.' };
  }

  return {
    status: 'success',
    message: 'Te enviamos un enlace para confirmar tu correo.',
  };
}
