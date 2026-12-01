import { IconAlertTriangle, IconLock } from '@tabler/icons-react';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';

import { TeamWorkspace } from '@components/teams/detail/TeamWorkspace';
import { isValidTeamSection, type TeamSection } from '@components/teams/detail/types';
import { ButtonLink } from '@components/ui/Button';

import { getCurrentUser } from '@/lib/auth/current-user';
import { getTeamDetail } from '@/lib/teams/get-team-detail';

type TeamPageProps = {
  params: Promise<{ orgSlug: string; teamSlug: string }>;
  searchParams: Promise<{ tab?: string | string[] }>;
};

function initialSectionFrom(value: string | string[] | undefined): TeamSection {
  const tab = Array.isArray(value) ? value[0] : value;
  return isValidTeamSection(tab) ? tab : 'overview';
}

export async function generateMetadata({ params }: TeamPageProps): Promise<Metadata> {
  const user = await getCurrentUser();
  if (user === null) {
    return { title: 'Equipo' };
  }

  const { orgSlug, teamSlug } = await params;
  const result = await getTeamDetail(orgSlug, teamSlug, user.id);

  if (!result.ok) {
    return { title: 'Equipo' };
  }

  return {
    title: `${result.data.team.name} · ${result.data.organization.name}`,
  };
}

export default async function TeamDetailPage({ params, searchParams }: TeamPageProps) {
  const user = await getCurrentUser();

  if (user === null) {
    redirect('/session-expired');
  }

  const { orgSlug, teamSlug } = await params;
  const { tab } = await searchParams;
  const result = await getTeamDetail(orgSlug, teamSlug, user.id);

  if (!result.ok) {
    if (result.reason === 'unauthorized') {
      redirect('/session-expired');
    }

    if (result.reason === 'not-found') {
      notFound();
    }

    if (result.reason === 'forbidden') {
      return <TeamAccessDenied orgSlug={orgSlug} />;
    }

    return <TeamUnavailable orgSlug={orgSlug} teamSlug={teamSlug} />;
  }

  return <TeamWorkspace data={result.data} initialSection={initialSectionFrom(tab)} />;
}

function TeamAccessDenied({ orgSlug }: { orgSlug: string }) {
  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      <section className="flex min-h-0 min-w-0 flex-1 flex-col p-space-sm pt-0 lg:pl-0">
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 rounded-lg border border-border bg-panel px-6 py-16 text-center">
          <span className="grid size-14 place-items-center rounded-md border border-border-strong bg-surface-container-low text-muted">
            <IconLock aria-hidden="true" className="size-6" stroke={1.5} />
          </span>
          <div className="flex max-w-md flex-col gap-1.5">
            <h1 className="text-headline-md text-primary">Sin acceso a este equipo</h1>
            <p className="text-body-md text-muted">
              Tu cuenta pertenece a la organización, pero no a este equipo. Pide a un administrador
              que te agregue para consultar sus tareas.
            </p>
          </div>
          <ButtonLink
            href={`/organizations/${encodeURIComponent(orgSlug)}`}
            variant="secondary"
            className="mt-2"
          >
            Volver a la organización
          </ButtonLink>
        </div>
      </section>
    </div>
  );
}

function TeamUnavailable({ orgSlug, teamSlug }: { orgSlug: string; teamSlug: string }) {
  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      <section className="flex min-h-0 min-w-0 flex-1 flex-col p-space-sm pt-0 lg:pl-0">
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 rounded-lg border border-border bg-panel px-6 py-16 text-center">
          <span className="grid size-12 place-items-center rounded-full bg-surface-container-high text-muted">
            <IconAlertTriangle aria-hidden="true" className="size-5" stroke={1.5} />
          </span>
          <div className="flex max-w-sm flex-col gap-1">
            <h1 className="text-headline-sm text-primary">No pudimos cargar el equipo</h1>
            <p className="text-body-sm text-muted">
              El servicio no respondió al consultar /{orgSlug}/{teamSlug}. Vuelve a intentarlo en un
              momento.
            </p>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
            <ButtonLink href={`/organizations/${encodeURIComponent(orgSlug)}`} variant="ghost">
              Volver a la organización
            </ButtonLink>
            <ButtonLink
              href={`/organizations/${encodeURIComponent(orgSlug)}/teams/${encodeURIComponent(teamSlug)}`}
              variant="secondary"
            >
              Reintentar
            </ButtonLink>
          </div>
        </div>
      </section>
    </div>
  );
}
