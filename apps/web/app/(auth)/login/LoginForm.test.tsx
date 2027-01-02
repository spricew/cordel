import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ComponentProps, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { LoginActionState } from '@/types';

const { loginActionMock } = vi.hoisted(() => ({
  loginActionMock:
    vi.fn<(state: LoginActionState, formData: FormData) => Promise<LoginActionState>>(),
}));

vi.mock('@/actions/loginAction', () => ({
  loginAction: loginActionMock,
}));

vi.mock('next/link', () => ({
  default: function MockLink({
    href,
    children,
    ...props
  }: { href: string; children?: ReactNode } & Omit<ComponentProps<'a'>, 'href'>) {
    return (
      <a href={href} {...props}>
        {children}
      </a>
    );
  },
}));

import { LoginForm } from './LoginForm';

describe('LoginForm', () => {
  beforeEach(() => {
    loginActionMock.mockReset();
    loginActionMock.mockResolvedValue({});
  });

  it('muestra los campos, el destino seguro y los avisos de registro y reset', () => {
    const { rerender } = render(<LoginForm nextPath="/organizations/acme" justRegistered />);

    const email = screen.getByLabelText('Correo electrónico') as HTMLInputElement;
    const password = screen.getByLabelText('Contraseña') as HTMLInputElement;
    expect(email.type).toBe('email');
    expect(email.name).toBe('email');
    expect(password.type).toBe('password');
    expect(password.name).toBe('password');
    expect(password.minLength).toBe(8);
    expect(screen.getByText('Cuenta creada. Inicia sesión.')).toBeTruthy();
    expect(
      screen.queryByText('Contraseña actualizada. Inicia sesión con tu nueva contraseña.'),
    ).toBeNull();

    const hidden = document.querySelector(
      'input[type="hidden"][name="next"]',
    ) as HTMLInputElement | null;
    expect(hidden?.value).toBe('/organizations/acme');
    expect(
      screen.getByRole('link', { name: '¿Olvidaste tu contraseña?' }).getAttribute('href'),
    ).toBe('/forgot-password');
    expect(screen.getByRole('link', { name: 'Crear cuenta' }).getAttribute('href')).toBe(
      '/register',
    );

    rerender(<LoginForm justReset />);
    expect(
      screen.getByText('Contraseña actualizada. Inicia sesión con tu nueva contraseña.'),
    ).toBeTruthy();
    expect(document.querySelector('input[name="next"]')).toBeNull();
  });

  it('envía el formulario y muestra el mensaje devuelto por la acción', async () => {
    loginActionMock.mockResolvedValue({ message: 'Correo o contraseña incorrectos' });
    render(<LoginForm nextPath="/settings" />);

    fireEvent.change(screen.getByLabelText('Correo electrónico'), {
      target: { value: 'ana@cordel.test' },
    });
    fireEvent.change(screen.getByLabelText('Contraseña'), {
      target: { value: 'Secreta-123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    expect(await screen.findByText('Correo o contraseña incorrectos')).toBeTruthy();
    expect(loginActionMock).toHaveBeenCalledTimes(1);
    const [previousState, formData] = loginActionMock.mock.calls[0] ?? [];
    expect(previousState).toEqual({});
    expect(formData?.get('email')).toBe('ana@cordel.test');
    expect(formData?.get('password')).toBe('Secreta-123');
    expect(formData?.get('next')).toBe('/settings');
  });

  it('deshabilita el botón y marca aria-busy mientras la acción está pendiente', async () => {
    let resolveAction!: (state: LoginActionState) => void;
    loginActionMock.mockReturnValue(
      new Promise<LoginActionState>((resolve) => {
        resolveAction = resolve;
      }),
    );
    render(<LoginForm />);

    fireEvent.change(screen.getByLabelText('Correo electrónico'), {
      target: { value: 'ana@cordel.test' },
    });
    fireEvent.change(screen.getByLabelText('Contraseña'), {
      target: { value: 'Secreta-123' },
    });
    const button = screen.getByRole('button', { name: 'Iniciar sesión' }) as HTMLButtonElement;
    fireEvent.click(button);

    await waitFor(() => expect(button.disabled).toBe(true));
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.getAttribute('data-loading')).toBe('true');

    resolveAction({ message: 'No se pudo iniciar sesión. Intenta de nuevo.' });
    expect(await screen.findByText('No se pudo iniciar sesión. Intenta de nuevo.')).toBeTruthy();
    await waitFor(() => expect(button.disabled).toBe(false));
  });
});
