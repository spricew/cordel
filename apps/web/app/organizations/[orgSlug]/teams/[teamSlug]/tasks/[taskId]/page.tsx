import { IconAlertTriangle, IconLock } from '@tabler/icons-react';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';

import { TaskDetail } from '@components/teams/detail/TaskDetail';
import { ButtonLink } from '@components/ui/Button';

import { getCurrentUser } from '@/lib/auth/current-user';
import { getTaskDetail } from '@/lib/teams/get-task-detail';

type TaskPageProps = {
  params: Promise<{ orgSlug: string; teamSlug: string; taskId: string }>;
};

export async function generateMetadata({ params }: TaskPageProps): Promise<Metadata> {
  const user = await getCurrentUser();
  if (user === null) {
    return { title: 'Tarea' };
  }

  const { orgSlug, teamSlug, taskId } = await params;
  const result = await getTaskDetail(orgSlug, teamSlug, taskId, user.id);

  if (!result.ok) {
    return { title: 'Tarea' };
  }

  return {
    title: `${result.data.task.title} · ${result.data.context.team.name}`,
  };
}

export default async function TaskDetailPage({ params }: TaskPageProps) {
  const user = await getCurrentUser();

  if (user === null) {
    redirect('/session-expired');
  }

  const { orgSlug, teamSlug, taskId } = await params;
  const result = await getTaskDetail(orgSlug, teamSlug, taskId, user.id);

  if (!result.ok) {
    if (result.reason === 'unauthorized') {
      redirect('/session-expired');
    }

    if (result.reason === 'not-found') {
      notFound();
    }

    if (result.reason === 'forbidden') {
      return <TaskAccessDenied orgSlug={orgSlug} teamSlug={teamSlug} />;
    }

    return (
      <TaskUnavailable orgSlug={orgSlug} teamSlug={teamSlug} taskId={taskId} />
    );
  }

  return <TaskDetail data={result.data} />;
}

function TaskAccessDenied({ orgSlug, teamSlug }: { orgSlug: string; teamSlug: string }) {
  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      <section className="flex min-h-0 min-w-0 flex-1 flex-col p-space-sm pt-0 lg:pl-0">
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 rounded-lg border border-border bg-panel px-6 py-16 text-center">
          <span className="grid size-14 place-items-center rounded-md border border-border-strong bg-surface-container-low text-muted">
            <IconLock aria-hidden="true" className="size-6" stroke={1.5} />
          </span>
          <div className="flex max-w-md flex-col gap-1.5">
            <h1 className="text-headline-md text-primary">Sin acceso a esta tarea</h1>
            <p className="text-body-md text-muted">
              La tarea pertenece a un equipo al que tu cuenta no está agregada. Pide a un
              administrador que te sume para consultar su detalle.
            </p>
          </div>
          <ButtonLink
            href={`/organizations/${encodeURIComponent(orgSlug)}/teams/${encodeURIComponent(teamSlug)}`}
            variant="secondary"
            className="mt-2"
          >
            Volver al equipo
          </ButtonLink>
        </div>
      </section>
    </div>
  );
}

function TaskUnavailable({
  orgSlug,
  teamSlug,
  taskId,
}: {
  orgSlug: string;
  teamSlug: string;
  taskId: string;
}) {
  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      <section className="flex min-h-0 min-w-0 flex-1 flex-col p-space-sm pt-0 lg:pl-0">
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 rounded-lg border border-border bg-panel px-6 py-16 text-center">
          <span className="grid size-12 place-items-center rounded-full bg-surface-container-high text-muted">
            <IconAlertTriangle aria-hidden="true" className="size-5" stroke={1.5} />
          </span>
          <div className="flex max-w-sm flex-col gap-1">
            <h1 className="text-headline-sm text-primary">No pudimos cargar la tarea</h1>
            <p className="text-body-sm text-muted">
              El servicio no respondió al consultar el detalle. Vuelve a intentarlo en un momento.
            </p>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
            <ButtonLink
              href={`/organizations/${encodeURIComponent(orgSlug)}/teams/${encodeURIComponent(teamSlug)}?tab=tasks`}
              variant="ghost"
            >
              Volver al equipo
            </ButtonLink>
            <ButtonLink
              href={`/organizations/${encodeURIComponent(orgSlug)}/teams/${encodeURIComponent(teamSlug)}/tasks/${encodeURIComponent(taskId)}`}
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
