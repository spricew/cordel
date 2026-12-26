import { IconMailCheck } from '@tabler/icons-react';

import { ResendVerificationButton } from '@components/layout/ResendVerificationButton';
import { Chip } from '@components/ui/Chip';

import { formatDateTime } from '@/lib/organizations/presentation';

type EmailVerificationCardProps = {
  email: string;
  emailVerifiedAt: string | null;
};

export function EmailVerificationCard({ email, emailVerifiedAt }: EmailVerificationCardProps) {
  const isVerified = emailVerifiedAt !== null;

  return (
    <section className="rounded-lg border border-border bg-panel p-6">
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="grid size-10 shrink-0 place-items-center rounded-md bg-secondary-container/70 text-secondary"
        >
          <IconMailCheck className="size-5" stroke={1.75} />
        </span>
        <div className="flex flex-col gap-1">
          <h2 className="text-headline-sm text-primary">Verificación de correo</h2>
          <p className="max-w-xl text-body-sm text-muted">
            Confirma que este correo es tuyo para completar tu cuenta.
          </p>
        </div>
      </div>

      <div className="mt-6 flex max-w-xl flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border-subtle bg-surface-container-low/60 px-4 py-3">
          <div className="flex min-w-0 flex-col gap-1">
            <span className="truncate text-body-md text-primary">{email}</span>
            <span className="text-body-sm text-muted">
              {isVerified
                ? `Verificado el ${formatDateTime(emailVerifiedAt)}`
                : 'Aún no has confirmado este correo.'}
            </span>
          </div>
          {isVerified ? (
            <Chip tone="active" dot>
              Verificado
            </Chip>
          ) : (
            <Chip tone="queued" dot>
              Pendiente
            </Chip>
          )}
        </div>

        {!isVerified ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-sm text-body-sm text-muted">
              Si no recibiste el enlace, podemos enviarte uno nuevo. Vence en 24 horas.
            </p>
            <ResendVerificationButton />
          </div>
        ) : null}
      </div>
    </section>
  );
}
