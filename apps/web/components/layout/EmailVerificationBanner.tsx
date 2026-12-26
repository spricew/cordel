import { IconMail } from '@tabler/icons-react';

import { ResendVerificationButton } from '@components/layout/ResendVerificationButton';

export function EmailVerificationBanner({ email }: { email: string }) {
  return (
    <div className="shrink-0 border-b border-tertiary-fixed-dim bg-tertiary-fixed/35">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2.5 sm:px-6">
        <p className="flex items-center gap-2 text-body-sm text-on-tertiary-fixed-variant">
          <IconMail aria-hidden="true" className="size-4 shrink-0" stroke={1.75} />
          <span>
            Confirma tu correo{' '}
            <strong className="font-semibold text-primary">{email}</strong> para completar tu
            cuenta.
          </span>
        </p>
        <ResendVerificationButton />
      </div>
    </div>
  );
}
