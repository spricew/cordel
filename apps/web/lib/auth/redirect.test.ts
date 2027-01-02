import { describe, expect, it } from 'vitest';

import { sanitizeRedirectPath } from './redirect.ts';

describe('sanitizeRedirectPath', () => {
  it('acepta rutas relativas seguras del mismo origen', () => {
    expect(sanitizeRedirectPath('/organizations')).toBe('/organizations');
    expect(sanitizeRedirectPath('/invitations')).toBe('/invitations');
    expect(sanitizeRedirectPath('/organizations/acme?tab=members')).toBe(
      '/organizations/acme?tab=members',
    );
  });

  it('bloquea open redirects y rutas inválidas', () => {
    const malicious = [
      'https://evil.example/phish',
      'http://localhost:3000/organizations',
      '//evil.example/steal',
      '/\\evil.example',
      'javascript:alert(1)',
      '/organizations\r\nSet-Cookie: bad=1',
      '/login',
      '/register?foo=1',
      '/session-expired',
      '',
      'relative-without-slash',
      null,
      undefined,
    ];

    for (const candidate of malicious) {
      expect(
        sanitizeRedirectPath(candidate, '/organizations'),
        `debió rechazar: ${String(candidate)}`,
      ).toBe('/organizations');
    }
  });
});
