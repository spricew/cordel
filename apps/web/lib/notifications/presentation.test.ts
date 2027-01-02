import type { NotificationType } from '@cordel/types';
import { describe, expect, it } from 'vitest';

import {
  NOTIFICATION_PRESENTATION,
  formatNotificationDate,
  formatNotificationFullDate,
  formatNotificationRelativeDate,
  presentationFor,
} from './presentation';

const NOTIFICATION_TYPES: readonly NotificationType[] = [
  'TASK_ASSIGNED',
  'TASK_DUE_SOON',
  'SUBTASK_BLOCKED',
  'SUBTASK_UNBLOCKED',
  'MEMBER_ADDED',
];

describe('presentación de notificaciones', () => {
  it('cubre todos los tipos conocidos y usa un fallback para tipos desconocidos', () => {
    for (const type of NOTIFICATION_TYPES) {
      const presentation = presentationFor(type);
      expect(presentation).toBe(NOTIFICATION_PRESENTATION[type]);
      expect(presentation.label.length).toBeGreaterThan(0);
      expect(presentation.icon).toBeDefined();
    }

    expect(presentationFor('DESCONOCIDO' as unknown as NotificationType).label).toBe(
      'Notificación',
    );
  });

  it('formatea fechas inválidas y relativas con sus límites', () => {
    expect(formatNotificationDate('no-es-fecha')).toBe('fecha desconocida');
    expect(formatNotificationFullDate('no-es-fecha')).toBe('fecha desconocida');
    expect(formatNotificationRelativeDate('no-es-fecha', Date.now())).toBe('fecha desconocida');

    const now = Date.UTC(2026, 0, 10, 12, 0, 0);
    expect(formatNotificationRelativeDate(new Date(now - 30_000).toISOString(), now)).toBe('Ahora');
    expect(formatNotificationRelativeDate(new Date(now + 10_000).toISOString(), now)).toBe('Ahora');
    expect(formatNotificationRelativeDate(new Date(now - 5 * 60_000).toISOString(), now)).toBe(
      'Hace 5 min',
    );
    expect(formatNotificationRelativeDate(new Date(now - 3 * 3_600_000).toISOString(), now)).toBe(
      'Hace 3 h',
    );
    expect(formatNotificationRelativeDate(new Date(now - 2 * 86_400_000).toISOString(), now)).toBe(
      'Hace 2 d',
    );

    const older = new Date(now - 8 * 86_400_000).toISOString();
    expect(formatNotificationRelativeDate(older, now)).toBe(formatNotificationDate(older));
    expect(formatNotificationFullDate(older)).toContain('2026');
  });
});
