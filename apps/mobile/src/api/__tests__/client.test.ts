import { mockFetch } from '@/test-utils/fetch-mock';

import { configureApiClient, request } from '../client';
import { isUserSummary } from '../guards';

const onUnauthorized = jest.fn();

beforeEach(() => {
  onUnauthorized.mockClear();
  configureApiClient({ getToken: () => 'token-123', onUnauthorized });
});

describe('api/client request', () => {
  it('manda el token como Bearer y valida la respuesta', async () => {
    const { requests } = mockFetch({
      'GET /auth/me': { status: 200, body: { id: 'u1', email: 'a@b.co', name: 'Ana' } },
    });

    const result = await request('/auth/me', { guard: isUserSummary });

    expect(result).toEqual({ ok: true, data: { id: 'u1', email: 'a@b.co', name: 'Ana' } });
    expect(requests[0]?.url).toBe('http://api.test/api/v1/auth/me');
    expect(requests[0]?.headers.Authorization).toBe('Bearer token-123');
  });

  it('no manda token en rutas públicas', async () => {
    const { requests } = mockFetch({ 'POST /auth/login': { status: 401 } });

    const result = await request('/auth/login', { method: 'POST', body: {}, auth: false });

    expect(requests[0]?.headers.Authorization).toBeUndefined();
    expect(result.ok).toBe(false);
    // Un 401 en login son credenciales inválidas, no una sesión vencida.
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('avisa al AuthProvider cuando una ruta protegida responde 401', async () => {
    mockFetch({ 'GET /organizations': { status: 401 } });

    const result = await request('/organizations');

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.reason).toBe('unauthorized');
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('usa el mensaje de la API y toma el primero de una lista de validación', async () => {
    mockFetch({
      'POST /organizations': {
        status: 400,
        body: { statusCode: 400, message: JSON.stringify(['El nombre es obligatorio']) },
      },
    });

    const result = await request('/organizations', { method: 'POST', body: {} });

    expect(result).toEqual({
      ok: false,
      error: { reason: 'validation', status: 400, message: 'El nombre es obligatorio' },
    });
  });

  it('convierte un fallo de red en "unavailable"', async () => {
    mockFetch({});
    const result = await request('/organizations');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.reason).toBe('unavailable');
  });

  it('rechaza respuestas con forma inesperada', async () => {
    mockFetch({ 'GET /auth/me': { status: 200, body: { id: 1 } } });
    const result = await request('/auth/me', { guard: isUserSummary });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.reason).toBe('invalid-response');
  });

  it('no hace la petición si una ruta protegida no tiene token', async () => {
    configureApiClient({ getToken: () => null, onUnauthorized });
    const { fetchMock } = mockFetch({});
    const result = await request('/organizations');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.ok).toBe(false);
  });
});
