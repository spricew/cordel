import type { ReactNode } from 'react';

import { AuthNavbar } from '@/components/layout/AuthNavbar';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <AuthNavbar />
      {children}
    </>
  );
}
