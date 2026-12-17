'use client';

import { useActionState, useState } from 'react';

import { forgotPasswordAction } from '@/actions/forgotPasswordAction';
import { Button } from '@/components/ui/Button';
import { PrimaryInput } from '@/components/ui/PrimaryInput';
import type { ForgotPasswordState } from '@/types';

const initialState: ForgotPasswordState = { status: 'idle' };

export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState(forgotPasswordAction, initialState);
  const [email, setEmail] = useState('');

  return (
    <form action={formAction} className="flex flex-col gap-y-space-sm">
      <PrimaryInput
        label="Correo electrónico"
        type="email"
        id="email"
        name="email"
        placeholder="example@email.com"
        autoComplete="email"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />

      {state.message && (
        <p
          aria-live="polite"
          className={
            state.status === 'error' ? 'text-body-sm text-error' : 'text-body-sm text-muted'
          }
        >
          {state.message}
        </p>
      )}

      <Button type="submit" size="lg" fullWidth loading={pending}>
        Enviar enlace
      </Button>
    </form>
  );
}
