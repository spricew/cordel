import { organizationOverview, task, user } from '@/test-utils/fixtures';

import { isOrganizationOverviewList, isStoredSession, isTask, isTaskStatus } from '../guards';

describe('api/guards', () => {
  it('acepta una lista de organizaciones válida', () => {
    expect(isOrganizationOverviewList([organizationOverview])).toBe(true);
  });

  it('rechaza roles desconocidos', () => {
    expect(isOrganizationOverviewList([{ ...organizationOverview, role: 'ROOT' }])).toBe(false);
  });

  it('valida estados y tareas', () => {
    expect(isTaskStatus('DONE')).toBe(true);
    expect(isTaskStatus('ARCHIVED')).toBe(false);
    expect(isTask(task)).toBe(true);
    expect(isTask({ ...task, priority: 'CRITICAL' })).toBe(false);
  });

  it('valida la sesión guardada', () => {
    expect(isStoredSession({ token: 't', expiresAt: '2030-01-01T00:00:00.000Z', user })).toBe(true);
    expect(isStoredSession({ token: 't', user })).toBe(false);
    expect(isStoredSession(null)).toBe(false);
  });
});
