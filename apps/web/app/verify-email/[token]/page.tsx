import {
  IconAlertTriangle,
  IconMailCancel,
  IconMailCheck,
  type Icon,
} from '@tabler/icons-react';
import type { Metadata } from 'next';

import { ButtonLink } from '@components/ui/Button';

export const metadata: Metadata = {
  title: 'Verificación de correo',
};

const API_URL = process.env.API_URL;
const REQUEST_TIMEOUT_MS = 10_000;

type VerificationOutcome = 'verified' | 'invalid' | 'unavailable';

async function verifyEmailToken(token: string): Promise<VerificationOutcome> {
  if (API_URL === undefined || API_URL === '') {
    return 'unavailable';
  }

  try {
    const response = await fetch(`${API_URL}/api/v1/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
      cache: 'no-store',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (response.ok) return 'verified';
    if (response.status === 400) return 'invalid';
    return 'unavailable';
  } catch {
    return 'unavailable';
  }
}

const OUTCOMES: Record<
  VerificationOutcome,
  {
    icon: Icon;
    iconClassName: string;
    title: string;
    description: string;
  }
> = {
  verified: {
    icon: IconMailCheck,
    iconClassName: 'bg-secondary-container text-secondary',
    title: 'Correo verificado',
    description:
      'Tu correo electrónico quedó confirmado. Ya puedes usar tu cuenta con normalidad.',
  },
  invalid: {
    icon: IconMailCancel,
    iconClassName: 'bg-error-container text-on-error-container',
    title: 'Enlace no válido',
    description:
      'Este enlace ya se usó o venció. Inicia sesión y pide uno nuevo desde ajustes de cuenta.',
  },
  unavailable: {
    icon: IconAlertTriangle,
    iconClassName: 'bg-surface-container-high text-muted',
    title: 'No pudimos verificar tu correo',
    description: 'El servicio no respondió. Intenta de nuevo en un momento.',
  },
};

type VerifyEmailPageProps = {
  params: Promise<{ token: string }>;
};

export default async function VerifyEmailPage({ params }: VerifyEmailPageProps) {
  const { token } = await params;
  const outcome = await verifyEmailToken(token);
  const content = OUTCOMES[outcome];
  const Icon = content.icon;

  return (
    <div className="flex min-h-screen w-full flex-col bg-surface-container">
      <section className="flex w-full flex-1 p-space-md pt-0">
        <div className="flex h-full w-full flex-col items-center justify-center rounded-xl border border-border bg-panel">
          <div className="flex max-w-115 flex-col items-center gap-y-space-md text-center rise-in">
            <span
              aria-hidden="true"
              className={`flex size-12 items-center justify-center rounded-full ${content.iconClassName}`}
            >
              <Icon className="size-6" stroke={1.5} />
            </span>
            <header className="flex flex-col gap-y-space-sm">
              <h1 className="text-headline-lg text-primary">{content.title}</h1>
              <p className="text-body-lg text-muted">{content.description}</p>
            </header>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {outcome === 'verified' ? (
                <ButtonLink href="/login?next=/settings" size="lg">
                  Continuar
                </ButtonLink>
              ) : null}
              {outcome === 'invalid' ? (
                <>
                  <ButtonLink href="/login?next=/settings" size="lg">
                    Iniciar sesión
                  </ButtonLink>
                  <ButtonLink href="/" variant="ghost" size="lg">
                    Volver al inicio
                  </ButtonLink>
                </>
              ) : null}
              {outcome === 'unavailable' ? (
                <>
                  <ButtonLink
                    href={`/verify-email/${encodeURIComponent(token)}`}
                    size="lg"
                  >
                    Reintentar
                  </ButtonLink>
                  <ButtonLink href="/" variant="ghost" size="lg">
                    Volver al inicio
                  </ButtonLink>
                </>
              ) : null}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
