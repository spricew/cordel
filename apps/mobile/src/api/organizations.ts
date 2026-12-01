import type { MembershipWithUser, Organization, OrganizationOverview } from '@cordel/types';

import type { CreatedOrganization } from './auth';
import { request, type ApiResult } from './client';
import {
  isCreatedOrganization,
  isMembershipWithUserList,
  isOrganization,
  isOrganizationOverviewList,
} from './guards';

export interface CreateOrganizationInput {
  name: string;
  slug: string;
}

const org = (slug: string): string => `/organizations/${encodeURIComponent(slug)}`;

export function listMyOrganizations(): Promise<ApiResult<OrganizationOverview[]>> {
  return request('/organizations', { guard: isOrganizationOverviewList });
}

export function getOrganization(slug: string): Promise<ApiResult<Organization>> {
  return request(org(slug), { guard: isOrganization });
}

export function listOrganizationMembers(slug: string): Promise<ApiResult<MembershipWithUser[]>> {
  return request(`${org(slug)}/members`, { guard: isMembershipWithUserList });
}

export function createOrganization(
  input: CreateOrganizationInput,
): Promise<ApiResult<CreatedOrganization>> {
  return request('/organizations', { method: 'POST', body: input, guard: isCreatedOrganization });
}
