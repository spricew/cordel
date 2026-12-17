'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { PrimaryInput } from '@/components/ui/PrimaryInput';
import { loginAction } from '@/actions/loginAction';
import type { LoginActionState } from '@/types';
import { Button } from '@/components/ui/Button';

const initialState: LoginActionState = {};

export function LoginForm({
  justRegistered = false,
  justReset = false,
  nextPath = '',
}: {
  justRegistered?: boolean;
  justReset?: boolean;
  nextPath?: string;
}) {
  const [state, formAction, pending] = useActionState(loginAction, initialState);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  return (
    <form action={formAction} className="flex flex-col gap-y-space-sm">
      {nextPath !== '' ? <input type="hidden" name="next" value={nextPath} /> : null}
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

      <PrimaryInput
        label="Contraseña"
        labelAction={
          <Link
            href="/forgot-password"
            className="text-label-md text-action underline-offset-4 transition-colors hover:underline"
          >
            ¿Olvidaste tu contraseña?
          </Link>
        }
        type="password"
        id="password"
        name="password"
        placeholder="********"
        autoComplete="current-password"
        minLength={8}
        required
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />

      {justRegistered && (
        <p aria-live="polite" className="text-body-sm text-muted">
          Cuenta creada. Inicia sesión.
        </p>
      )}

      {justReset && (
        <p aria-live="polite" className="text-body-sm text-muted">
          Contraseña actualizada. Inicia sesión con tu nueva contraseña.
        </p>
      )}

      {state.message && (
        <p aria-live="polite" className="text-body-sm text-muted">
          {state.message}
        </p>
      )}

      <Button type="submit" size="lg" fullWidth loading={pending}>
        Iniciar sesión
      </Button>

      <p className="text-body-sm text-center text-muted">
        ¿No tienes cuenta?{' '}
        <Link
          href="/register"
          className="text-label-md text-action underline-offset-4 transition-colors hover:underline"
        >
          Crear cuenta
        </Link>
      </p>
    </form>
  );
}
