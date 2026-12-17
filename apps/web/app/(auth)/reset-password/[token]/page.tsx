import Link from 'next/link';

import { ResetPasswordForm } from './ResetPasswordForm';

export default async function ResetPassword({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <div className="flex flex-col w-full h-screen bg-surface-container">
      <section className="flex w-full flex-1 p-space-md pt-0">
        <div className="flex flex-col justify-center items-center w-full h-full rounded-xl bg-white">
          <div className="flex flex-col max-w-115 gap-y-space-md">
            <header>
              <h1 className="text-headline-lg text-on-surface">Restablecer contraseña</h1>
              <p className="text-body-lg text-muted">
                Escribe tu nueva contraseña para volver a entrar.
              </p>
            </header>

            <ResetPasswordForm token={token} />

            <Link
              href="/login"
              className="self-end text-label-md text-action underline-offset-4 transition-colors hover:underline"
            >
              Volver a iniciar sesión
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
