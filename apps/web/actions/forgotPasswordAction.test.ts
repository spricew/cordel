import type { ForgotPasswordState } from '@/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type ForgotPasswordAction = (
  previousState: ForgotPasswordState,
  formData: FormData,
) => Promise<ForgotPasswordState>;

const initialState: ForgotPasswordState = { status: 'idle' };

function formDataWithEmail(email: string): FormData {
  const formData = new FormData();
  formData.set('email', email);
  return formData;
}

async function loadAction(apiUrl = 'http://api.test'): Promise<ForgotPasswordAction> {
  vi.resetModules();
  vi.stubEnv('API_URL', apiUrl);
  const actionModule = await import('./forgotPasswordAction');
  return actionModule.forgotPasswordAction;
}

describe('forgotPasswordAction', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('rechaza un correo inválido sin llamar a la API', async () => {
    const action = await loadAction();

    const result = await action(initialState, formDataWithEmail('  no-es-correo '));

    expect(result).toEqual({ status: 'error', message: 'Escribe un correo válido' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('normaliza el correo y devuelve el mensaje genérico si la API responde ok', async () => {
    const fetchMock = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>();
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ message: 'ok' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const action = await loadAction('http://api.test');

    const result = await action(initialState, formDataWithEmail('  Ana@Cordel.Test '));

    expect(result).toEqual({
      status: 'success',
      message:
        'Si el correo está registrado, te enviamos un enlace para restablecer la contraseña.',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('http://api.test/api/v1/auth/forgot-password');
    expect(init?.method).toBe('POST');
    expect(init?.body).toBe(JSON.stringify({ email: 'ana@cordel.test' }));
  });

  it('mapea 429, errores del servidor y fallos de red a mensajes concretos', async () => {
    const fetchMock = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>();
    fetchMock
      .mockResolvedValueOnce(new Response(null, { status: 429 }))
      .mockResolvedValueOnce(new Response(null, { status: 500 }))
      .mockRejectedValueOnce(new TypeError('network'));
    vi.stubGlobal('fetch', fetchMock);
    const action = await loadAction();

    await expect(action(initialState, formDataWithEmail('ana@cordel.test'))).resolves.toEqual({
      status: 'error',
      message: 'Demasiadas solicitudes. Espera unos minutos e intenta de nuevo.',
    });
    await expect(action(initialState, formDataWithEmail('ana@cordel.test'))).resolves.toEqual({
      status: 'error',
      message: 'No pudimos enviar el enlace. Intenta de nuevo.',
    });
    await expect(action(initialState, formDataWithEmail('ana@cordel.test'))).resolves.toEqual({
      status: 'error',
      message: 'No pudimos conectar con el servidor. Intenta de nuevo.',
    });
  });

  it('avisa si falta configurar API_URL', async () => {
    const action = await loadAction('');

    const result = await action(initialState, formDataWithEmail('ana@cordel.test'));

    expect(result).toEqual({
      status: 'error',
      message: 'Falta configurar API_URL en el servidor',
    });
    expect(fetch).not.toHaveBeenCalled();
  });
});
