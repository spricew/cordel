import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { ChangePasswordForm } from '@components/settings/ChangePasswordForm';
import { EmailVerificationCard } from '@components/settings/EmailVerificationCard';
import { ProfileForm } from '@components/settings/ProfileForm';

import { getCurrentUser } from '@/lib/auth/current-user';

export const metadata: Metadata = {
  title: 'Ajustes',
};

export default async function SettingsPage() {
  const user = await getCurrentUser();

  if (user === null) {
    redirect('/session-expired');
  }

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      <section className="flex min-h-0 min-w-0 flex-1 flex-col p-space-sm pt-0 lg:pl-0">
        <div className="min-h-0 flex-1 overflow-y-auto rounded-lg border border-border bg-panel scrollbar-calm">
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-10 lg:px-10 lg:py-14">
            <header className="flex flex-col gap-1.5">
              <p className="text-label-sm uppercase tracking-caps text-muted">Cuenta</p>
              <h1 className="text-headline-lg text-primary">Ajustes de cuenta</h1>
              <p className="max-w-xl text-body-md text-muted">
                Actualiza tu nombre, confirma tu correo y cambia tu contraseña.
              </p>
            </header>

            <ProfileForm name={user.name} email={user.email} />
            <EmailVerificationCard email={user.email} emailVerifiedAt={user.emailVerifiedAt} />
            <ChangePasswordForm />
          </div>
        </div>
      </section>
    </div>
  );
}
