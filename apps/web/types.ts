import type { CreatedInvitation, Subtask, Task } from '@cordel/types';

export interface LoginActionState {
  message?: string;
}

export interface RegisterActionState {
  message?: string;
}

export interface UpdateProfileFieldErrors {
  name?: string;
}

export interface UpdateProfileState {
  status: 'idle' | 'success' | 'error';
  message?: string;
  fieldErrors?: UpdateProfileFieldErrors;
}

export interface ChangePasswordFieldErrors {
  currentPassword?: string;
  newPassword?: string;
  confirmPassword?: string;
}

export interface ChangePasswordState {
  status: 'idle' | 'success' | 'error';
  message?: string;
  fieldErrors?: ChangePasswordFieldErrors;
}

export interface EmailVerificationState {
  status: 'idle' | 'success' | 'error';
  message?: string;
}

export interface ForgotPasswordState {
  status: 'idle' | 'success' | 'error';
  message?: string;
}

export interface ResetPasswordState {
  status: 'idle' | 'success' | 'error';
  message?: string;
}

export interface CreateOrganizationFieldErrors {
  name?: string;
  slug?: string;
}

export interface CreateOrganizationState {
  status: 'idle' | 'success' | 'error';
  message?: string;
  fieldErrors?: CreateOrganizationFieldErrors;
}

export interface UpdateOrganizationFieldErrors {
  name?: string;
  slug?: string;
}

export interface UpdateOrganizationState {
  status: 'idle' | 'success' | 'error';
  message?: string;
  fieldErrors?: UpdateOrganizationFieldErrors;
  slug?: string;
}

export interface CreateTeamFieldErrors {
  name?: string;
  slug?: string;
  description?: string;
}

export interface CreateTeamState {
  status: 'idle' | 'success' | 'error';
  message?: string;
  fieldErrors?: CreateTeamFieldErrors;
}

export interface UpdateTeamFieldErrors {
  name?: string;
  description?: string;
}

export interface UpdateTeamState {
  status: 'idle' | 'success' | 'error';
  message?: string;
  fieldErrors?: UpdateTeamFieldErrors;
}

export interface CreateTaskFieldErrors {
  title?: string;
  description?: string;
  assigneeId?: string;
  dueDate?: string;
}

export interface CreateTaskState {
  status: 'idle' | 'success' | 'error';
  message?: string;
  fieldErrors?: CreateTaskFieldErrors;
  task?: Task;
}

export interface UpdateTaskFieldErrors {
  title?: string;
  description?: string;
  status?: string;
  priority?: string;
  assigneeId?: string;
  dueDate?: string;
}

export interface UpdateTaskState {
  status: 'idle' | 'success' | 'error';
  message?: string;
  fieldErrors?: UpdateTaskFieldErrors;
}

export interface SubtaskFieldErrors {
  title?: string;
  description?: string;
  status?: string;
  priority?: string;
  dueDate?: string;
  blockedReason?: string;
}

export interface SubtaskFormState {
  status: 'idle' | 'success' | 'error';
  message?: string;
  fieldErrors?: SubtaskFieldErrors;
  subtask?: Subtask;
}

export interface TeamMemberFieldErrors {
  userId?: string;
  role?: string;
}

export interface TeamMemberState {
  status: 'idle' | 'success' | 'error';
  message?: string;
  fieldErrors?: TeamMemberFieldErrors;
}

export interface MutationResult {
  ok: boolean;
  message?: string;
}

export interface CreateInvitationFieldErrors {
  email?: string;
  role?: string;
}

export interface CreateInvitationState {
  status: 'idle' | 'success' | 'error';
  message?: string;
  fieldErrors?: CreateInvitationFieldErrors;
  invitation?: CreatedInvitation;
}

export interface RevokeInvitationResult {
  ok: boolean;
  message?: string;
}

export interface ResendInvitationResult {
  ok: boolean;
  message?: string;
  invitation?: CreatedInvitation;
}

export interface AcceptInvitationFieldErrors {
  token?: string;
}

export interface AcceptInvitationState {
  status: 'idle' | 'success' | 'error';
  message?: string;
  fieldErrors?: AcceptInvitationFieldErrors;
  organization?: {
    id: string;
    name: string;
    slug: string;
  };
  role?: 'OWNER' | 'ADMIN' | 'MEMBER';
}
