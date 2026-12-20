'use client';

import {
  IconAlertTriangle,
  IconArrowRight,
  IconChecklist,
  IconCircleCheck,
  IconClockHour4,
  IconLock,
  IconPlus,
  IconTrash,
  IconUsers,
} from '@tabler/icons-react';
import type { Task, Team, TeamMemberWithUser } from '@cordel/types';
import Link from 'next/link';

import { Button } from '@components/ui/Button';
import { Chip } from '@components/ui/Chip';

import {
  AVATAR_TONES,
  ROLE_LABELS,
  accentFor,
  formatShortDate,
  getInitials,
} from '@/lib/organizations/presentation';
import type { TeamTasksAccess } from '@/lib/teams/get-team-detail';
import { PRIORITY_CLASSES, PRIORITY_LABELS, TASK_STATUS_LABELS } from '@/lib/teams/presentation';

type TeamOverviewSectionProps = {
  team: Team;
  organizationSlug: string;
  organizationName: string;
  effectiveRole: 'OWNER' | 'ADMIN' | 'MEMBER';
  teamRole: 'OWNER' | 'ADMIN' | 'MEMBER' | null;
  tasks: Task[] | null;
  tasksAccess: TeamTasksAccess;
  members: TeamMemberWithUser[];
  canCreateTask: boolean;
  canDeleteTeam: boolean;
  onOpenTasks: () => void;
  onOpenMembers: () => void;
  onOpenCreateTask: () => void;
  onOpenDeleteTeam: () => void;
};

type StatCardProps = {
  label: string;
  value: number;
  icon: typeof IconChecklist;
  tone: string;
};

function StatCard({ label, value, icon: Icon, tone }: StatCardProps) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-border bg-surface-container-low/40 p-space-md">
      <span className={`grid size-10 shrink-0 place-items-center rounded-md ${tone}`}>
        <Icon aria-hidden="true" className="size-5" stroke={1.75} />
      </span>
      <div className="min-w-0">
        <p className="text-headline-md text-primary">{value}</p>
        <p className="truncate text-data-sm text-muted">{label}</p>
      </div>
    </div>
  );
}

export function TeamOverviewSection({
  team,
  organizationSlug,
  organizationName,
  effectiveRole,
  teamRole,
  tasks,
  tasksAccess,
  members,
  canCreateTask,
  canDeleteTeam,
  onOpenTasks,
  onOpenMembers,
  onOpenCreateTask,
  onOpenDeleteTeam,
}: TeamOverviewSectionProps) {
  const accent = accentFor(team.slug);
  const taskList = tasks ?? [];
  const inProgress = taskList.filter((task) => task.status === 'IN_PROGRESS').length;
  const done = taskList.filter((task) => task.status === 'DONE').length;
  const recentTasks = taskList.slice(0, 5);
  const visibleMembers = members.slice(0, 6);

  function assigneeName(userId: string | null): string {
    if (userId === null) return 'Sin responsable';
    return members.find((member) => member.userId === userId)?.user.name ?? 'Sin responsable';
  }

  return (
    <div className="rise-in mt-8 flex flex-col gap-space-lg">
      <div className="grid grid-cols-2 gap-space-md lg:grid-cols-4">
        <StatCard
          label="Tareas totales"
          value={taskList.length}
          icon={IconChecklist}
          tone="bg-primary-fixed text-on-primary-fixed-variant"
        />
        <StatCard
          label="En curso"
          value={inProgress}
          icon={IconClockHour4}
          tone="bg-chip-in-review text-chip-in-review-text"
        />
        <StatCard
          label="Completadas"
          value={done}
          icon={IconCircleCheck}
          tone="bg-secondary-container text-on-secondary-container"
        />
        <StatCard
          label="Miembros"
          value={members.length}
          icon={IconUsers}
          tone="bg-tertiary-fixed text-on-tertiary-fixed-variant"
        />
      </div>

      <div className="grid gap-space-md lg:grid-cols-2">
        <section className="flex flex-col rounded-lg border border-border bg-panel p-space-lg">
          <header className="flex items-center justify-between gap-3 border-b border-border-subtle pb-3">
            <h2 className="text-headline-sm text-primary">Detalles del equipo</h2>
            <span
              aria-hidden="true"
              className={`grid size-9 place-items-center rounded-md text-label-md ${AVATAR_TONES[accent]}`}
            >
              {getInitials(team.name)}
            </span>
          </header>

          <p className="mt-3 text-body-md text-muted">
            {team.description?.trim() ? team.description : 'Sin descripción registrada.'}
          </p>

          <dl className="mt-4 grid gap-3 border-t border-border-subtle pt-4 sm:grid-cols-2">
            <div className="flex flex-col gap-0.5">
              <dt className="text-data-sm text-muted">Identificador</dt>
              <dd className="truncate font-mono text-body-sm text-primary">
                /{organizationSlug}/{team.slug}
              </dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-data-sm text-muted">Tu rol</dt>
              <dd className="text-body-sm text-primary">
                {teamRole !== null
                  ? `${ROLE_LABELS[teamRole]} del equipo`
                  : `${ROLE_LABELS[effectiveRole]} de la organización`}
              </dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-data-sm text-muted">Creado</dt>
              <dd className="text-body-sm text-primary">{formatShortDate(team.createdAt)}</dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-data-sm text-muted">Última actualización</dt>
              <dd className="text-body-sm text-primary">{formatShortDate(team.updatedAt)}</dd>
            </div>
          </dl>

          <p className="mt-4 flex items-center gap-1.5 border-t border-border-subtle pt-4 text-data-sm text-secondary">
            <IconLock aria-hidden="true" className="size-3.5 shrink-0" stroke={1.75} />
            Espacio aislado dentro de {organizationName}
          </p>
        </section>

        <section className="flex flex-col rounded-lg border border-border bg-panel p-space-lg">
          <header className="flex items-center justify-between gap-3 border-b border-border-subtle pb-3">
            <h2 className="text-headline-sm text-primary">Últimas tareas</h2>
            <Button
              variant="ghost"
              size="md"
              className="min-h-8 px-2.5 text-label-sm"
              onClick={onOpenTasks}
            >
              Ver todas
              <IconArrowRight aria-hidden="true" className="size-3.5" stroke={2} />
            </Button>
          </header>

          {tasksAccess === 'not-member' ? (
            <div className="mt-4 flex flex-1 flex-col items-center justify-center gap-2 rounded-md border border-border-subtle bg-surface-container-low/50 px-4 py-8 text-center">
              <IconLock aria-hidden="true" className="size-5 text-muted" stroke={1.5} />
              <p className="text-body-sm text-muted">
                No eres miembro de este equipo, así que sus tareas no son visibles para tu cuenta.
              </p>
            </div>
          ) : tasksAccess === 'error' ? (
            <div className="mt-4 flex flex-1 flex-col items-center justify-center gap-2 rounded-md border border-error/20 bg-error-container/40 px-4 py-8 text-center">
              <IconAlertTriangle aria-hidden="true" className="size-5 text-error" stroke={1.5} />
              <p className="text-body-sm text-muted">No pudimos cargar las tareas del equipo.</p>
            </div>
          ) : recentTasks.length === 0 ? (
            <div className="mt-4 flex flex-1 flex-col items-center justify-center gap-2 rounded-md border border-border-subtle bg-surface-container-low/50 px-4 py-8 text-center">
              <IconChecklist aria-hidden="true" className="size-5 text-muted" stroke={1.5} />
              <p className="text-body-sm text-muted">Todavía no hay tareas en este equipo.</p>
              {canCreateTask ? (
                <Button variant="secondary" className="mt-2" onClick={onOpenCreateTask}>
                  <IconPlus aria-hidden="true" className="size-4" stroke={2.5} />
                  Crear tarea
                </Button>
              ) : null}
            </div>
          ) : (
            <ul className="mt-3 flex flex-col divide-y divide-border-subtle">
              {recentTasks.map((task) => (
                <li key={task.id} className="flex flex-col gap-1 py-2.5 first:pt-1 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 flex-1 truncate text-body-md">
                      <Link
                        href={`/organizations/${encodeURIComponent(organizationSlug)}/teams/${encodeURIComponent(team.slug)}/tasks/${encodeURIComponent(task.id)}`}
                        className="rounded-sm text-primary transition-colors hover:text-action focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
                      >
                        {task.title}
                      </Link>
                    </p>
                    <Chip tone="neutral" className="shrink-0">
                      {TASK_STATUS_LABELS[task.status]}
                    </Chip>
                  </div>
                  <p className="text-data-sm text-muted">
                    <span className={PRIORITY_CLASSES[task.priority]}>
                      {PRIORITY_LABELS[task.priority]}
                    </span>
                    <span aria-hidden="true"> · </span>
                    {assigneeName(task.assigneeId)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="flex flex-col rounded-lg border border-border bg-panel p-space-lg">
        <header className="flex items-center justify-between gap-3 border-b border-border-subtle pb-3">
          <h2 className="text-headline-sm text-primary">Personas en el equipo</h2>
          <Button
            variant="ghost"
            size="md"
            className="min-h-8 px-2.5 text-label-sm"
            onClick={onOpenMembers}
          >
            Gestionar
            <IconArrowRight aria-hidden="true" className="size-3.5" stroke={2} />
          </Button>
        </header>

        <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visibleMembers.map((member) => {
            const memberAccent = accentFor(member.userId);

            return (
              <li key={member.userId} className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className={`grid size-9 shrink-0 place-items-center rounded-full text-label-sm ${AVATAR_TONES[memberAccent]}`}
                >
                  {getInitials(member.user.name)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-body-md text-primary">{member.user.name}</p>
                  <p className="truncate text-data-sm text-muted">{ROLE_LABELS[member.role]}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {canDeleteTeam ? (
        <section className="rounded-lg border border-error/25 bg-error-container/25 p-space-lg">
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="grid size-10 shrink-0 place-items-center rounded-md bg-error-container text-on-error-container"
            >
              <IconAlertTriangle className="size-5" stroke={1.75} />
            </span>
            <div className="flex flex-col gap-1">
              <h2 className="text-headline-sm text-error">Zona de peligro</h2>
              <p className="max-w-xl text-body-sm text-muted">
                Eliminar el equipo borra de forma permanente sus tareas, subtareas, comentarios y
                adjuntos, y deja sin acceso a sus {members.length}{' '}
                {members.length === 1 ? 'miembro' : 'miembros'}. La organización y el resto de
                equipos no se modifican. No se puede deshacer.
              </p>
            </div>
          </div>

          <div className="mt-5 flex justify-end">
            <Button
              variant="secondary"
              onClick={onOpenDeleteTeam}
              className="border-error/30 bg-error-container/60 text-on-error-container hover:border-error/50 hover:bg-error-container"
            >
              <IconTrash aria-hidden="true" className="size-4" stroke={1.75} />
              Eliminar equipo
            </Button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
