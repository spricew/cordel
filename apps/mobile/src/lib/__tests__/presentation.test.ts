import {
  accentFor,
  dateInputToIso,
  extractInvitationToken,
  formatDueDate,
  getInitials,
  isoToDateInput,
  orgRoleCan,
  toSlug,
} from '../presentation';

describe('lib/presentation', () => {
  it('genera slugs sin acentos ni símbolos', () => {
    expect(toSlug('  Diseño & Producto  ')).toBe('diseno-producto');
  });

  it('obtiene iniciales', () => {
    expect(getInitials('ana maría lópez')).toBe('AM');
    expect(getInitials('   ')).toBe('?');
  });

  it('convierte fechas AAAA-MM-DD a ISO y rechaza fechas imposibles', () => {
    expect(dateInputToIso('2026-12-15')).toBe('2026-12-15T00:00:00.000Z');
    expect(dateInputToIso('2026-02-30')).toBeNull();
    expect(dateInputToIso('15/12/2026')).toBeNull();
    expect(isoToDateInput('2026-12-15T00:00:00.000Z')).toBe('2026-12-15');
  });

  it('formatea la fecha límite', () => {
    expect(formatDueDate(null)).toBe('Sin fecha límite');
    expect(formatDueDate('no-es-fecha')).toBe('Fecha inválida');
  });

  it('extrae el token de un enlace de invitación o lo deja como está', () => {
    expect(extractInvitationToken('https://cordel.app/invitations?token=abc%2B1')).toBe('abc+1');
    expect(extractInvitationToken('  abc123 ')).toBe('abc123');
  });

  it('aplica la matriz de permisos de organización', () => {
    expect(orgRoleCan('ADMIN', 'team:create')).toBe(true);
    expect(orgRoleCan('MEMBER', 'team:create')).toBe(false);
  });

  it('asigna siempre el mismo acento a la misma semilla', () => {
    expect(accentFor('diseno')).toBe(accentFor('diseno'));
  });
});
