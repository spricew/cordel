import type { EffectivePermissions, Team, TeamMemberWithUser } from '@cordel/types';

import { request, type ApiResult } from './client';
import { isEffectivePermissions, isTeam, isTeamList, isTeamMemberWithUserList } from './guards';

export interface CreateTeamInput {
  name: string;
  slug: string;
  description?: string;
  memberIds?: string[];
}

export const teamPath = (orgSlug: string, teamSlug?: string): string => {
  const base = `/organizations/${encodeURIComponent(orgSlug)}/teams`;
  return teamSlug === undefined ? base : `${base}/${encodeURIComponent(teamSlug)}`;
};

export function listTeams(orgSlug: string): Promise<ApiResult<Team[]>> {
  return request(teamPath(orgSlug), { guard: isTeamList });
}

export function getTeam(orgSlug: string, teamSlug: string): Promise<ApiResult<Team>> {
  return request(teamPath(orgSlug, teamSlug), { guard: isTeam });
}

export function createTeam(orgSlug: string, input: CreateTeamInput): Promise<ApiResult<Team>> {
  return request(teamPath(orgSlug), { method: 'POST', body: input, guard: isTeam });
}

export function listTeamMembers(
  orgSlug: string,
  teamSlug: string,
): Promise<ApiResult<TeamMemberWithUser[]>> {
  return request(`${teamPath(orgSlug, teamSlug)}/members`, { guard: isTeamMemberWithUserList });
}

export function getEffectivePermissions(
  orgSlug: string,
  teamSlug: string,
): Promise<ApiResult<EffectivePermissions>> {
  return request(`${teamPath(orgSlug, teamSlug)}/effective-role`, {
    guard: isEffectivePermissions,
  });
}
