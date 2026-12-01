import type { AcceptedInvitation } from '@cordel/types';

import { request, type ApiResult } from './client';
import { isAcceptedInvitation } from './guards';

export function acceptInvitation(token: string): Promise<ApiResult<AcceptedInvitation>> {
  return request('/me/invitations/accept', {
    method: 'POST',
    body: { token },
    guard: isAcceptedInvitation,
  });
}
