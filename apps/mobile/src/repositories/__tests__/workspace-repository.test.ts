import { configureApiClient } from '@/api/client';
import { mockFetch } from '@/test-utils/fetch-mock';
import { permissions, task, team, teamMember } from '@/test-utils/fixtures';

import { isTeamDetail, loadTeamDetail } from '../workspace-repository';

const BASE = '/organizations/estudio-norte/teams/diseno';

beforeEach(() => {
  configureApiClient({ getToken: () => 'token', onUnauthorized: () => undefined });
});

describe('repositories/workspace-repository', () => {
  it('une equipo, integrantes, permisos y tareas en un solo modelo', async () => {
    mockFetch({
      [`GET ${BASE}`]: { status: 200, body: team },
      [`GET ${BASE}/members`]: { status: 200, body: [teamMember] },
      [`GET ${BASE}/effective-role`]: { status: 200, body: permissions },
      [`GET ${BASE}/tasks`]: { status: 200, body: [task] },
    });

    const result = await loadTeamDetail('estudio-norte', 'diseno');

    expect(result).toEqual({
      ok: true,
      data: { team, members: [teamMember], permissions, tasks: [task] },
    });
    if (result.ok) expect(isTeamDetail(result.data)).toBe(true);
  });

  it('devuelve tasks null cuando la persona no pertenece al equipo (403)', async () => {
    mockFetch({
      [`GET ${BASE}`]: { status: 200, body: team },
      [`GET ${BASE}/members`]: { status: 200, body: [teamMember] },
      [`GET ${BASE}/effective-role`]: { status: 200, body: permissions },
      [`GET ${BASE}/tasks`]: { status: 403 },
    });

    const result = await loadTeamDetail('estudio-norte', 'diseno');

    expect(result.ok && result.data.tasks).toBeNull();
  });

  it('propaga el primer error', async () => {
    mockFetch({ [`GET ${BASE}`]: { status: 404 } });
    const result = await loadTeamDetail('estudio-norte', 'diseno');
    expect(result.ok).toBe(false);
  });
});
