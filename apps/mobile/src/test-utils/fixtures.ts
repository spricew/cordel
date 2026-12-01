import type {
  EffectivePermissions,
  OrganizationOverview,
  Subtask,
  Task,
  Team,
  TeamMemberWithUser,
  UserSummary,
} from '@cordel/types';

export const user: UserSummary = { id: 'user-1', email: 'ana@cordel.app', name: 'Ana López' };

export const organizationOverview: OrganizationOverview = {
  id: 'org-1',
  name: 'Estudio Norte',
  slug: 'estudio-norte',
  ownerId: user.id,
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
  role: 'OWNER',
  memberCount: 3,
  teamCount: 1,
};

export const team: Team = {
  id: 'team-1',
  organizationId: 'org-1',
  name: 'Diseño',
  slug: 'diseno',
  description: null,
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
};

export const teamMember: TeamMemberWithUser = {
  teamId: team.id,
  userId: user.id,
  role: 'ADMIN',
  user,
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
};

export const permissions: EffectivePermissions = {
  organizationRole: 'OWNER',
  teamRole: 'ADMIN',
  effectiveRole: 'OWNER',
  permissions: ['task:create', 'task:update', 'task:delete'],
};

export const task: Task = {
  id: 'task-1',
  organizationId: 'org-1',
  teamId: team.id,
  title: 'Revisar maquetas',
  description: null,
  status: 'IN_PROGRESS',
  priority: 'HIGH',
  assigneeId: user.id,
  dueDate: '2026-12-15T00:00:00.000Z',
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
};

export const subtask: Subtask = {
  id: 'sub-1',
  taskId: task.id,
  title: 'Exportar pantallas',
  description: null,
  status: 'PENDING',
  priority: 'MEDIUM',
  dueDate: null,
  blockedReason: null,
  blockedAt: null,
  position: 0,
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
};
