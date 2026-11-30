import { cache } from 'react';
import type {
  AuditLog,
  Invitation,
  MembershipWithUser,
  Organization,
  Role,
  Team,
} from '@cordel/types';

import {
  isAuditLogList,
  isInvitationList,
  isMembershipWithUserList,
  isOrganization,
  isTeamList,
} from '@/lib/api-guards';
import { fetchTyped } from '@/lib/api-json';

export interface OrganizationDetailData {
  organization: Organization;
  currentUserId: string;
  currentUserRole: Role;
  canManage: boolean;
  teams: Team[];
  members: MembershipWithUser[];
  invitations: Invitation[] | null;
  auditLogs: AuditLog[] | null;
  renderedAt: number;
}

export type GetOrganizationDetailResult =
  | { readonly ok: true; readonly data: OrganizationDetailData }
  | {
      readonly ok: false;
      readonly reason: 'unauthorized' | 'not-found' | 'unavailable' | 'invalid-response';
    };

/**
 * Carga la organización por slug junto con sus equipos, miembros y,
 * cuando el usuario tiene rol OWNER o ADMIN, invitaciones y auditoría.
 * `cache()` evita duplicar peticiones entre `generateMetadata` y la página.
 */
export const getOrganizationDetail = cache(
  async (orgSlug: string, currentUserId: string): Promise<GetOrganizationDetailResult> => {
    const encodedSlug = encodeURIComponent(orgSlug);

    const [orgResult, teamsResult, membersResult] = await Promise.all([
      fetchTyped(`/api/v1/organizations/${encodedSlug}`, isOrganization),
      fetchTyped(`/api/v1/organizations/${encodedSlug}/teams`, isTeamList),
      fetchTyped(`/api/v1/organizations/${encodedSlug}/members`, isMembershipWithUserList),
    ]);

    const primaryFailure = [orgResult, teamsResult, membersResult].find((res) => !res.ok);

    if (primaryFailure !== undefined && !primaryFailure.ok) {
      if (primaryFailure.reason === 'unauthorized') {
        return { ok: false, reason: 'unauthorized' };
      }
      if (primaryFailure.reason === 'not-found') {
        return { ok: false, reason: 'not-found' };
      }
      if (primaryFailure.reason === 'invalid-response') {
        return { ok: false, reason: 'invalid-response' };
      }
      return { ok: false, reason: 'unavailable' };
    }

    if (!orgResult.ok || !teamsResult.ok || !membersResult.ok) {
      return { ok: false, reason: 'unavailable' };
    }

    const organization = orgResult.data;
    const members = membersResult.data;
    const currentMembership = members.find((member) => member.userId === currentUserId);
    const currentUserRole: Role =
      currentMembership?.role ?? (organization.ownerId === currentUserId ? 'OWNER' : 'MEMBER');
    const canManage = currentUserRole === 'OWNER' || currentUserRole === 'ADMIN';

    let invitations: Invitation[] | null = null;
    let auditLogs: AuditLog[] | null = null;

    if (canManage) {
      const [invitationsResult, auditResult] = await Promise.all([
        fetchTyped(`/api/v1/organizations/${encodedSlug}/invitations`, isInvitationList),
        fetchTyped(`/api/v1/organizations/${encodedSlug}/audit-logs?limit=30`, isAuditLogList),
      ]);

      if (invitationsResult.ok) {
        invitations = invitationsResult.data;
      } else if (invitationsResult.reason === 'unauthorized') {
        return { ok: false, reason: 'unauthorized' };
      }

      if (auditResult.ok) {
        auditLogs = auditResult.data;
      } else if (auditResult.reason === 'unauthorized') {
        return { ok: false, reason: 'unauthorized' };
      }
    }

    return {
      ok: true,
      data: {
        organization,
        currentUserId,
        currentUserRole,
        canManage,
        teams: teamsResult.data,
        members,
        invitations,
        auditLogs,
        renderedAt: Date.now(),
      },
    };
  },
);
