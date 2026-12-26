'use client';

import { IconCheck, IconKey } from '@tabler/icons-react';
import { useActionState, useEffect, useRef } from 'react';

import { changePasswordAction } from '@/actions/changePasswordAction';
import { Button } from '@components/ui/Button';
import { PrimaryInput } from '@components/ui/PrimaryInput';
import type { ChangePasswordState } from '@/types';

const INITIAL_STATE: ChangePasswordState = { status: 'idle' };

export function ChangePasswordForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(changePasswordAction, INITIAL_STATE);

  useEffect(() => {
    if (state.status === 'success') {
      formRef.current?.reset();
    }
  }, [state]);

  return (
    <section className="rounded-lg border border-border bg-panel p-6">
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="grid size-10 shrink-0 place-items-center rounded-md bg-secondary-container/70 text-secondary"
        >
          <IconKey className="size-5" stroke={1.75} />
        </span>
        <div className="flex flex-col gap-1">
          <h2 className="text-headline-sm text-primary">Cambiar contraseña</h2>
          <p className="max-w-xl text-body-sm text-muted">
            Se cerrarán las sesiones abiertas en otros dispositivos. Tu sesión actual se mantiene.
          </p>
        </div>
      </div>

      <form ref={formRef} action={formAction} className="mt-6 flex max-w-xl flex-col gap-4">
        {state.status === 'error' && state.message !== undefined ? (
          <p
            role="alert"
            className="rounded-md border border-error/20 bg-error-container/60 px-3 py-2 text-body-sm text-on-error-container"
          >
            {state.message}
          </p>
        ) : null}

        {state.status === 'success' ? (
          <p
            role="status"
            className="inline-flex items-center gap-2 rounded-md border border-tertiary-fixed-dim bg-tertiary-fixed/30 px-3 py-2 text-body-sm text-on-tertiary-fixed-variant"
          >
            <IconCheck aria-hidden="true" className="size-4" stroke={2} />
            {state.message ?? 'Contraseña actualizada.'}
          </p>
        ) : null}

        <PrimaryInput
          id="current-password"
          name="currentPassword"
          label="Contraseña actual"
          type="password"
          placeholder="********"
          autoComplete="current-password"
          maxLength={72}
          required
          error={state.fieldErrors?.currentPassword}
          disabled={pending}
        />

        <PrimaryInput
          id="new-password"
          name="newPassword"
          label="Nueva contraseña"
          type="password"
          placeholder="********"
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          required
          hint="Mínimo 8 caracteres."
          error={state.fieldErrors?.newPassword}
          disabled={pending}
        />

        <PrimaryInput
          id="confirm-password"
          name="confirmPassword"
          label="Confirmar contraseña"
          type="password"
          placeholder="********"
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          required
          error={state.fieldErrors?.confirmPassword}
          disabled={pending}
        />

        <div className="flex justify-end">
          <Button type="submit" loading={pending}>
            Cambiar contraseña
          </Button>
        </div>
      </form>
    </section>
  );
}
