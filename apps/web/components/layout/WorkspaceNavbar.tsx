import { IconLogout } from '@tabler/icons-react';
import type { Notification, UserSummary } from '@cordel/types';
import Link from 'next/link';

import { logoutAction } from '@/actions/logoutAction';
import { NotificationBell } from '@components/notifications/NotificationBell';

import { getInitials } from '@/lib/organizations/presentation';

type WorkspaceNavbarProps = {
  user: UserSummary;
  initialNotifications: Notification[];
  initialUnreadCount: number;
};

/**
 * Barra superior del espacio de trabajo. La bandeja vive aquí para que
 * esté disponible desde cualquier organización, equipo o tarea.
 */
export function WorkspaceNavbar({
  user,
  initialNotifications,
  initialUnreadCount,
}: WorkspaceNavbarProps) {
  return (
    <header className="relative z-40 shrink-0 backdrop-blur-xl backdrop-saturate-150">
      <div className="flex h-14 w-full items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/organizations"
          className="rounded-sm text-headline-sm text-primary transition-colors duration-150 ease-out hover:text-action focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
        >
          Cordel
        </Link>

        <div className="flex items-center gap-1 sm:gap-1.5">
          <NotificationBell
            initialNotifications={initialNotifications}
            initialUnreadCount={initialUnreadCount}
          />

          <span aria-hidden="true" className="mx-1 hidden h-5 w-px bg-border sm:block" />

          <div className="flex items-center gap-2 pl-0.5">
            <span
              aria-hidden="true"
              className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-fixed text-data-sm font-semibold text-on-primary-fixed-variant"
            >
              {getInitials(user.name)}
            </span>
            <span className="hidden max-w-40 truncate text-label-md text-on-surface-variant sm:block">
              {user.name}
            </span>
          </div>

          <form action={logoutAction}>
            <button
              type="submit"
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
              className="grid size-9 cursor-pointer place-items-center rounded-full text-muted transition-colors duration-150 ease-out hover:bg-hover-muted hover:text-action focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
            >
              <IconLogout aria-hidden="true" className="size-4.5" stroke={1.75} />
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
