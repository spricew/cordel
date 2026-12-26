'use client';

import { useActionState } from 'react';

import { resendVerificationAction } from '@/actions/resendVerificationAction';
import { Button, type ButtonSize, type ButtonVariant } from '@components/ui/Button';
import type { EmailVerificationState } from '@/types';

const INITIAL_STATE: EmailVerificationState = { status: 'idle' };

type ResendVerificationButtonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
};

export function ResendVerificationButton({
  variant = 'secondary',
  size = 'md',
}: ResendVerificationButtonProps) {
  const [state, formAction, pending] = useActionState(resendVerificationAction, INITIAL_STATE);

  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <Button type="submit" variant={variant} size={size} loading={pending}>
        Reenviar correo
      </Button>
      {state.message !== undefined ? (
        <p
          role={state.status === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={state.status === 'error' ? 'text-body-sm text-error' : 'text-body-sm text-muted'}
        >
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
