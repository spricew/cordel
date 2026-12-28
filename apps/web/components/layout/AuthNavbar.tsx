'use client';

import { usePathname } from 'next/navigation';

import { Navbar } from './Navbar';

export function AuthNavbar() {
  const pathname = usePathname();

  // El registro renderiza su propia navbar transparente sobre la foto.
  if (pathname === '/register') {
    return null;
  }

  return <Navbar />;
}
