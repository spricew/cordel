'use client';

import { useActionState, useState } from 'react';

import { resetPasswordAction } from '@/actions/resetPasswordAction';
import { Button } from '@/components/ui/Button';
import { PrimaryInput } from '@/components/ui/PrimaryInput';
import type { ResetPasswordState } from '@/types';

const initialState: ResetPasswordState = { status: 'idle' };

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState(resetPasswordAction, initialState);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  return (
    <form action={formAction} className="flex flex-col gap-y-space-sm">
      <input type="hidden" name="token" value={token} />

      <PrimaryInput
        label="Nueva contraseña"
        type="password"
        id="new-password"
        name="password"
        placeholder="********"
        autoComplete="new-password"
        minLength={8}
        maxLength={72}
        required
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />

      <PrimaryInput
        label="Confirmar contraseña"
        type="password"
        id="confirm-password"
        name="confirmPassword"
        placeholder="********"
        autoComplete="new-password"
        minLength={8}
        maxLength={72}
        required
        value={confirmPassword}
        onChange={(event) => setConfirmPassword(event.target.value)}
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
        Guardar contraseña
      </Button>
    </form>
  );
}
