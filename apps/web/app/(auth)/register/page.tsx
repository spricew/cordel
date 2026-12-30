import Image from 'next/image';

import { Navbar } from '@/components/layout/Navbar';

import { RegisterForm } from './RegisterForm';

export default function Register() {
  return (
    <main className="relative isolate flex h-dvh w-full flex-col overflow-hidden bg-canvas">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        <Image
          src="/images/register-bg.jpg"
          alt=""
          fill
          sizes="100vw"
          loading="eager"
          fetchPriority="high"
          className="object-cover object-[62%_38%] lg:object-center"
        />
        <div className="absolute inset-0 bg-linear-to-b from-transparent via-canvas/15 to-canvas lg:hidden" />
        <div className="absolute inset-0 hidden bg-linear-to-r from-surface/75 via-surface/20 to-transparent lg:block" />
      </div>

      <Navbar variant="overlay" />

      <div className="relative z-10 mx-auto flex min-h-0 w-full max-w-[90rem] flex-1 flex-col overflow-y-auto overscroll-contain px-4 pb-3 pt-2 sm:px-8 sm:pb-8 sm:pt-6 lg:grid lg:grid-cols-[minmax(0,1fr)_clamp(24rem,40vw,31rem)] lg:items-stretch lg:gap-10 lg:px-10 lg:pb-6 lg:pt-8 lg:[@media(min-height:700px)_and_(max-height:760px)]:pb-4 lg:[@media(min-height:700px)_and_(max-height:760px)]:pt-4 lg:[@media(max-height:699px)]:pb-2 lg:[@media(max-height:699px)]:pt-2 xl:gap-16 xl:px-14">
        <div className="flex flex-col justify-center lg:py-6">
          <div className="rise-in flex max-w-xl flex-col gap-y-2 sm:gap-y-space-md lg:max-w-[34rem]">
            <p className="flex items-center gap-x-3 text-label-md uppercase tracking-caps text-on-primary-fixed/80">
              <span aria-hidden="true" className="h-px w-6 bg-on-primary-fixed/40" />
              CORDEL MULTI TENANCY
            </p>
            <p className="text-balance text-headline-md text-on-primary-fixed sm:text-headline-lg lg:text-display-lg">
              Retoma tu ritmo de trabajo con serenidad y claridad.
            </p>
            <p className="hidden max-w-md text-pretty text-body-md text-on-primary-fixed-variant sm:block sm:text-body-lg">
              Un santuario digital concebido para disipar el ruido cognitivo y desplegar tu
              pensamiento más profundo.
            </p>
          </div>
        </div>

        <section
          aria-label="Crear cuenta"
          className="fade-in glass-surface mt-3 flex w-full flex-col justify-center self-stretch px-5 py-4 sm:mx-auto sm:mt-8 sm:max-w-xl sm:px-8 sm:py-8 lg:mt-0 lg:max-w-none lg:px-8 lg:py-8 lg:[@media(min-height:700px)_and_(max-height:760px)]:py-5 lg:[@media(max-height:699px)]:py-3 xl:px-10"
        >
          <div className="rise-in">
            <RegisterForm />
          </div>
        </section>
      </div>
    </main>
  );
}
