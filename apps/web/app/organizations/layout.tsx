import type { ReactNode } from 'react';

import { WorkspaceShell } from '@components/layout/WorkspaceShell';

export default function OrganizationsLayout({ children }: { children: ReactNode }) {
  return <WorkspaceShell>{children}</WorkspaceShell>;
}
