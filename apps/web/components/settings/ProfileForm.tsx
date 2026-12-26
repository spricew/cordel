'use client';

import { IconCheck, IconUserCog } from '@tabler/icons-react';
import { useRouter } from 'next/navigation';
import { useActionState, useEffect } from 'react';

import { updateProfileAction } from '@/actions/updateProfileAction';
import { Button } from '@components/ui/Button';
import { PrimaryInput } from '@components/ui/PrimaryInput';
import type { UpdateProfileState } from '@/types';

const INITIAL_STATE: UpdateProfileState = { status: 'idle' };

type ProfileFormProps = {
  name: string;
  email: string;
};

export function ProfileForm({ name, email }: ProfileFormProps) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(updateProfileAction, INITIAL_STATE);

  useEffect(() => {
    if (state.status === 'success') {
      router.refresh();
    }
  }, [router, state]);

  return (
    <section className="rounded-lg border border-border bg-panel p-6">
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="grid size-10 shrink-0 place-items-center rounded-md bg-secondary-container/70 text-secondary"
        >
          <IconUserCog className="size-5" stroke={1.75} />
        </span>
        <div className="flex flex-col gap-1">
          <h2 className="text-headline-sm text-primary">Perfil</h2>
          <p className="max-w-xl text-body-sm text-muted">
            Tu nombre se muestra en la barra superior y en la actividad de las organizaciones.
          </p>
        </div>
      </div>

      <form action={formAction} className="mt-6 flex max-w-xl flex-col gap-4">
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
            {state.message ?? 'Perfil actualizado.'}
          </p>
        ) : null}

        <PrimaryInput
          id="settings-email"
          label="Correo electrónico"
          type="email"
          value={email}
          readOnly
          disabled
          hint="El correo no se puede cambiar desde aquí."
        />

        <PrimaryInput
          id="settings-name"
          name="name"
          label="Nombre"
          defaultValue={name}
          required
          minLength={1}
          maxLength={100}
          autoComplete="name"
          error={state.fieldErrors?.name}
          disabled={pending}
        />

        <div className="flex justify-end">
          <Button type="submit" loading={pending}>
            Guardar cambios
          </Button>
        </div>
      </form>
    </section>
  );
}
