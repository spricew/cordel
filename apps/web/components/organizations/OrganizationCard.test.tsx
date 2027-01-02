import { render, screen } from '@testing-library/react';
import type { ComponentProps, ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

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

import { OrganizationCard } from './OrganizationCard';

describe('OrganizationCard', () => {
  it('muestra nombre, slug, rol, conteos y enlace a la organización', () => {
    render(
      <OrganizationCard
        organization={{
          id: 'o1',
          name: 'Acme Studio',
          slug: 'acme-studio',
          role: 'ADMIN',
          members: 3,
          teams: 2,
          createdAt: '2026-01-15T12:00:00.000Z',
          accent: 'sage',
        }}
      />,
    );

    const link = screen.getByRole('link');
    expect(link.getAttribute('href')).toBe('/organizations/acme-studio');
    expect(screen.getByRole('heading', { name: 'Acme Studio' })).toBeTruthy();
    expect(screen.getByText('/acme-studio')).toBeTruthy();
    expect(screen.getByText('AS')).toBeTruthy();
    expect(screen.getByText('Administrador')).toBeTruthy();
    expect(screen.getByText('2 equipos')).toBeTruthy();
    expect(screen.getByText('3 miembros')).toBeTruthy();
    expect(screen.getByText(/Creada el .*2026/)).toBeTruthy();
  });

  it('usa singular para un equipo y un miembro y etiqueta al propietario', () => {
    render(
      <OrganizationCard
        organization={{
          id: 'o2',
          name: 'Cordel',
          slug: 'cordel',
          role: 'OWNER',
          members: 1,
          teams: 1,
          createdAt: '2026-02-01T12:00:00.000Z',
          accent: 'sand',
        }}
      />,
    );

    expect(screen.getByText('C')).toBeTruthy();
    expect(screen.getByText('Propietario')).toBeTruthy();
    expect(screen.getByText('1 equipo')).toBeTruthy();
    expect(screen.getByText('1 miembro')).toBeTruthy();
  });
});
