import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PrimaryInput } from './PrimaryInput';

describe('PrimaryInput', () => {
  it('asocia label, hint y descripción accesible', () => {
    render(<PrimaryInput label="Correo electrónico" id="email" hint="Usa tu correo de trabajo" />);

    const input = screen.getByLabelText('Correo electrónico') as HTMLInputElement;
    expect(input.id).toBe('email');
    expect(input.getAttribute('aria-invalid')).toBeNull();
    expect(input.getAttribute('aria-describedby')).toBe('email-hint');
    expect(screen.getByText('Usa tu correo de trabajo').id).toBe('email-hint');
  });

  it('prioriza el error sobre el hint y conserva aria-describedby externo', () => {
    render(
      <PrimaryInput
        label="Correo"
        id="email"
        hint="Ayuda"
        error="Correo inválido"
        aria-describedby="extra"
      />,
    );

    const input = screen.getByLabelText('Correo');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe('extra email-error');
    expect(screen.getByText('Correo inválido').id).toBe('email-error');
    expect(screen.queryByText('Ayuda')).toBeNull();
  });

  it('renderiza una acción junto al label sin romper la asociación', () => {
    render(
      <PrimaryInput
        label="Contraseña"
        labelAction={<a href="/forgot-password">¿La olvidaste?</a>}
        id="password"
        type="password"
      />,
    );

    const input = screen.getByLabelText('Contraseña', { exact: true }) as HTMLInputElement;
    expect(input.type).toBe('password');
    expect(screen.getByRole('link', { name: '¿La olvidaste?' })).toBeTruthy();
  });
});
