import type { ReactNode } from 'react';

import { WorkspaceShell } from '@components/layout/WorkspaceShell';

export default function SettingsLayout({ children }: { children: ReactNode }) {
  return <WorkspaceShell>{children}</WorkspaceShell>;
}
