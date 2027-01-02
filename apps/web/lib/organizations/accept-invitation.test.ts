import { describe, expect, it } from 'vitest';

import {
  executeAcceptInvitation,
  isAcceptedInvitation,
  readInvitationTokenFromSearchParams,
  validateInvitationToken,
} from './accept-invitation.ts';

function createFormData(token: string): FormData {
  const formData = new FormData();
  formData.set('token', token);
  return formData;
}

describe('accept-invitation', () => {
  it('validateInvitationToken recorta espacios y rechaza formatos inválidos', () => {
    expect(validateInvitationToken('  tok_123  ')).toEqual({ token: 'tok_123' });
    expect(validateInvitationToken('   ').error).toBe('El código de invitación es obligatorio');
    expect(validateInvitationToken('tok con espacios').error).toBe(
      'El código de invitación no tiene un formato válido',
    );
    expect(validateInvitationToken('a'.repeat(257)).error).toBe(
      'El código de invitación no tiene un formato válido',
    );
  });

  it('readInvitationTokenFromSearchParams acepta string o array y recorta el valor', () => {
    expect(readInvitationTokenFromSearchParams('  tok_123  ')).toBe('tok_123');
    expect(readInvitationTokenFromSearchParams(['tok_array', 'otro'])).toBe('tok_array');
    expect(readInvitationTokenFromSearchParams(undefined)).toBe('');
    expect(readInvitationTokenFromSearchParams('a'.repeat(300)).length).toBe(256);
  });

  it('executeAcceptInvitation acepta invitación válida, revalida rutas y no filtra el token', async () => {
    const revalidated: string[] = [];
    let requestedUrl = '';

    const state = await executeAcceptInvitation(createFormData('  secret-token-xyz  '), {
      fetchWithAuth: async (path, init) => {
        requestedUrl = path;
        expect(init?.method).toBe('POST');
        expect(init?.body).toBe(JSON.stringify({ token: 'secret-token-xyz' }));
        return {
          ok: true,
          response: new Response(
            JSON.stringify({
              userId: 'u1',
              organizationId: 'o1',
              role: 'ADMIN',
              createdAt: '2026-01-01T00:00:00.000Z',
              updatedAt: '2026-01-01T00:00:00.000Z',
              organization: { id: 'o1', name: 'Acme', slug: 'acme' },
            }),
            { status: 201 },
          ),
        };
      },
      revalidate: (path) => {
        revalidated.push(path);
      },
    });

    expect(requestedUrl).toBe('/api/v1/me/invitations/accept');
    expect(state).toEqual({
      status: 'success',
      organization: { id: 'o1', name: 'Acme', slug: 'acme' },
      role: 'ADMIN',
    });
    expect(revalidated).toEqual(['/organizations', '/organizations/acme']);
    expect(JSON.stringify(state).includes('secret-token-xyz')).toBe(false);
  });

  it('executeAcceptInvitation maneja 404 sin filtrar existencia ni estado y maneja 429', async () => {
    const notFound = await executeAcceptInvitation(createFormData('tok-x'), {
      fetchWithAuth: async () => ({
        ok: true,
        response: new Response(JSON.stringify({ message: 'Invitación no encontrada' }), {
          status: 404,
        }),
      }),
      revalidate: () => {},
    });

    expect(notFound.status).toBe('error');
    expect(notFound.message ?? '').toMatch(/No encontramos una invitación válida/);
    expect(JSON.stringify(notFound).includes('tok-x')).toBe(false);

    const throttled = await executeAcceptInvitation(createFormData('tok-x'), {
      fetchWithAuth: async () => ({
        ok: true,
        response: new Response(JSON.stringify({ message: 'Too many' }), { status: 429 }),
      }),
      revalidate: () => {},
    });

    expect(throttled.status).toBe('error');
    expect(throttled.message ?? '').toMatch(/Demasiados intentos fallidos/);
  });

  it('executeAcceptInvitation maneja errores de sesión, red y respuestas malformadas', async () => {
    const noSession = await executeAcceptInvitation(createFormData('tok-x'), {
      fetchWithAuth: async () => ({ ok: false, reason: 'no-session' }),
      revalidate: () => {},
    });
    expect(noSession.status).toBe('error');
    expect(noSession.message ?? '').toMatch(/sesión expiró/);

    const badShape = await executeAcceptInvitation(createFormData('tok-x'), {
      fetchWithAuth: async () => ({
        ok: true,
        response: new Response(JSON.stringify({ unexpected: true }), { status: 201 }),
      }),
      revalidate: () => {},
    });
    expect(badShape.status).toBe('error');
    expect(badShape.message ?? '').toMatch(/respuesta inesperada/);
  });

  it('isAcceptedInvitation valida la forma estricta de la respuesta', () => {
    expect(
      isAcceptedInvitation({
        userId: 'u1',
        organizationId: 'o1',
        role: 'MEMBER',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        organization: { id: 'o1', name: 'Acme', slug: 'acme' },
      }),
    ).toBe(true);
    expect(
      isAcceptedInvitation({ userId: 'u1', organization: { id: 'o1', name: 'Acme', slug: '' } }),
    ).toBe(false);
  });
});
