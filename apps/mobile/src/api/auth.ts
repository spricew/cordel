import type { UserSummary } from '@cordel/types';

import { request, type ApiResult } from './client';
import { isLoggedUser, isUserSummary } from './guards';

/* Respuesta de POST /auth/login (LoggedUser en apps/api/src/auth/auth.service.ts). */
export interface LoggedUser extends UserSummary {
  token: string;
  expiresAt: string;
}

/* Respuesta de POST /organizations (CreatedOrganization en la API). */
export interface CreatedOrganization {
  id: string;
  name: string;
  slug: string;
}

/* Lo que la app guarda en el almacenamiento seguro del dispositivo. */
export interface StoredSession {
  token: string;
  expiresAt: string;
  user: UserSummary;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput extends LoginInput {
  name: string;
}

export function login(input: LoginInput): Promise<ApiResult<LoggedUser>> {
  return request('/auth/login', { method: 'POST', body: input, guard: isLoggedUser, auth: false });
}

export function register(input: RegisterInput): Promise<ApiResult<UserSummary>> {
  return request('/auth/register', {
    method: 'POST',
    body: input,
    guard: isUserSummary,
    auth: false,
  });
}

export function logout(): Promise<ApiResult<void>> {
  return request('/auth/logout', { method: 'POST' });
}

export function me(): Promise<ApiResult<UserSummary>> {
  return request('/auth/me', { guard: isUserSummary });
}
