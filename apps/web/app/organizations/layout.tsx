import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';

import { WorkspaceNavbar } from '@components/layout/WorkspaceNavbar';

import { getCurrentUser } from '@/lib/auth/current-user';
import { getNotificationFeed } from '@/lib/notifications/get-notifications';

export default async function OrganizationsLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();

  if (user === null) {
    redirect('/session-expired');
  }

  const feed = await getNotificationFeed();

  return (
    <>
      <WorkspaceNavbar
        user={user}
        initialNotifications={feed.ok ? feed.feed.notifications : []}
        initialUnreadCount={feed.ok ? feed.feed.unreadCount : 0}
      />
      {children}
    </>
  );
}
