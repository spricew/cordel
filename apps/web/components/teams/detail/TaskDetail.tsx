'use client';

import {
  IconArrowLeft,
  IconCalendar,
  IconChecklist,
  IconPencil,
  IconTrash,
} from '@tabler/icons-react';
import type { TaskStatus } from '@cordel/types';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useState, useTransition } from 'react';

import { Button } from '@components/ui/Button';
import { Chip } from '@components/ui/Chip';

import { deleteTaskAction, updateTaskStatusAction } from '@/actions/taskActions';
import { formatShortDate } from '@/lib/organizations/presentation';
import type { TaskDetailData } from '@/lib/teams/get-task-detail';
import {
  PRIORITY_CLASSES,
  PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  TASK_STATUS_OPTIONS,
  formatDueDate,
} from '@/lib/teams/presentation';

import { EditTaskModal } from './EditTaskModal';
import { TaskAttachments } from './TaskAttachments';
import { TaskComments } from './TaskComments';
import { TaskSubtasks } from './TaskSubtasks';

type TaskDetailProps = {
  data: TaskDetailData;
};

export function TaskDetail({ data }: TaskDetailProps) {
  const {
    context,
    task,
    subtasks,
    comments,
    attachments,
    dependencies,
  } = data;
  const {
    organization,
    team,
    currentUserId,
    members,
    canUpdateTask,
    canDeleteTask,
    canCreateSubtask,
    canUpdateSubtask,
  } = context;

  const router = useRouter();
  const [isEditingTask, setIsEditingTask] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [error, setError] = useState<string | undefined>(undefined);
  const [isPending, startTransition] = useTransition();

  const teamHref = `/organizations/${encodeURIComponent(organization.slug)}/teams/${encodeURIComponent(team.slug)}`;
  const assignee =
    task.assigneeId === null
      ? 'Sin responsable'
      : (members.find((member) => member.userId === task.assigneeId)?.user.name ??
        'Miembro del equipo');

  const closeEditTask = useCallback(() => setIsEditingTask(false), []);

  function handleStatusChange(status: TaskStatus) {
    if (status === task.status) return;

    setError(undefined);

    startTransition(async () => {
      const result = await updateTaskStatusAction({
        orgSlug: organization.slug,
        teamSlug: team.slug,
        taskId: task.id,
        status,
      });

      if (!result.ok) {
        setError(result.message ?? 'No pudimos actualizar la tarea.');
        return;
      }

      router.refresh();
    });
  }

  function handleDelete() {
    setError(undefined);

    startTransition(async () => {
      const result = await deleteTaskAction({
        orgSlug: organization.slug,
        teamSlug: team.slug,
        taskId: task.id,
      });

      if (!result.ok) {
        setError(result.message ?? 'No pudimos eliminar la tarea.');
        return;
      }

      router.push(`${teamHref}?tab=tasks`);
      router.refresh();
    });
  }

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      <section className="flex min-h-0 min-w-0 flex-1 flex-col p-space-sm pt-0 lg:pl-0">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-border bg-panel">
          <div className="flex-1 overflow-y-auto scrollbar-calm">
            <div className="mx-auto flex min-h-full w-full max-w-6xl flex-col px-6 py-8 lg:px-12 lg:py-12">
              <nav
                aria-label="Ruta de navegación"
                className="mb-5 flex flex-wrap items-center gap-2 text-data-sm text-muted"
              >
                <Link
                  href="/organizations"
                  className="inline-flex items-center gap-1.5 rounded-sm transition-colors hover:text-primary"
                >
                  <IconArrowLeft aria-hidden="true" className="size-3.5" stroke={2} />
                  Organizaciones
                </Link>
                <span aria-hidden="true" className="text-outline-variant">
                  /
                </span>
                <Link
                  href={`/organizations/${encodeURIComponent(organization.slug)}`}
                  className="truncate rounded-sm transition-colors hover:text-primary"
                >
                  {organization.name}
                </Link>
                <span aria-hidden="true" className="text-outline-variant">
                  /
                </span>
                <Link
                  href={`${teamHref}?tab=tasks`}
                  className="truncate rounded-sm transition-colors hover:text-primary"
                >
                  {team.name}
                </Link>
                <span aria-hidden="true" className="text-outline-variant">
                  /
                </span>
                <span className="truncate font-medium text-primary">{task.title}</span>
              </nav>

              <header className="flex flex-col gap-5 border-b border-border-subtle pb-7">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 items-start gap-4">
                    <span
                      aria-hidden="true"
                      className="grid size-12 shrink-0 place-items-center rounded-md border border-secondary-fixed-dim bg-secondary-container/50 text-secondary"
                    >
                      <IconChecklist className="size-5" stroke={1.75} />
                    </span>
                    <div className="flex min-w-0 flex-col gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h1 className="text-display-lg text-primary">{task.title}</h1>
                        <span className={`text-label-sm ${PRIORITY_CLASSES[task.priority]}`}>
                          {PRIORITY_LABELS[task.priority]}
                        </span>
                      </div>
                      <p className="max-w-2xl whitespace-pre-wrap text-body-md text-muted">
                        {task.description?.trim()
                          ? task.description
                          : 'Esta tarea todavía no tiene una descripción.'}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-data-sm text-muted">
                        <span>Responsable: {assignee}</span>
                        <span className="inline-flex items-center gap-1.5">
                          <IconCalendar aria-hidden="true" className="size-3.5" stroke={1.5} />
                          Vence: {formatDueDate(task.dueDate)}
                        </span>
                        <span>Creada: {formatShortDate(task.createdAt)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2 self-start">
                    {canUpdateTask ? (
                      <Button variant="secondary" onClick={() => setIsEditingTask(true)}>
                        <IconPencil aria-hidden="true" className="size-4" stroke={1.75} />
                        Editar
                      </Button>
                    ) : null}

                    {canDeleteTask ? (
                      confirmingDelete ? (
                        <div className="flex items-center gap-1.5">
                          <Button
                            variant="secondary"
                            size="md"
                            className="min-h-9 px-3 text-label-sm"
                            onClick={() => setConfirmingDelete(false)}
                            disabled={isPending}
                          >
                            Cancelar
                          </Button>
                          <Button
                            size="md"
                            className="min-h-9 px-3 text-label-sm"
                            onClick={handleDelete}
                            loading={isPending}
                          >
                            Eliminar tarea
                          </Button>
                        </div>
                      ) : (
                        <Button
                          variant="ghost"
                          onClick={() => setConfirmingDelete(true)}
                          className="hover:text-error"
                        >
                          <IconTrash aria-hidden="true" className="size-4" stroke={1.75} />
                          Eliminar
                        </Button>
                      )
                    ) : null}
                  </div>
                </div>

                {error !== undefined ? (
                  <p
                    role="alert"
                    className="rounded-md border border-error/20 bg-error-container/60 px-3 py-2 text-body-sm text-on-error-container"
                  >
                    {error}
                  </p>
                ) : null}
              </header>

              <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
                <div className="flex min-w-0 flex-col gap-6">
                  <section className="rounded-lg border border-border bg-panel p-space-lg">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="text-headline-sm text-primary">Progreso</h2>
                        <p className="text-data-sm text-muted">
                          Divide la tarea en pasos y ordena sus dependencias.
                        </p>
                      </div>
                    </div>
                    <div className="mt-4">
                      <TaskSubtasks
                        orgSlug={organization.slug}
                        teamSlug={team.slug}
                        task={task}
                        subtasks={subtasks}
                        currentUserId={currentUserId}
                        canCreateSubtask={canCreateSubtask}
                        canUpdateSubtask={canUpdateSubtask}
                        dependencies={dependencies}
                        defaultExpanded
                      />
                    </div>
                  </section>

                  <TaskComments
                    orgSlug={organization.slug}
                    teamSlug={team.slug}
                    taskId={task.id}
                    comments={comments}
                    members={members}
                    currentUserId={currentUserId}
                  />
                </div>

                <div className="flex min-w-0 flex-col gap-6">
                  <section className="rounded-lg border border-border bg-panel p-space-lg">
                    <h2 className="text-headline-sm text-primary">Detalles</h2>

                    <dl className="mt-4 flex flex-col gap-3.5">
                      <div className="flex flex-col gap-1">
                        <dt className="text-label-sm text-muted">Estado</dt>
                        <dd>
                          {canUpdateTask ? (
                            <>
                              <label htmlFor={`task-detail-status-${task.id}`} className="sr-only">
                                Estado de {task.title}
                              </label>
                              <select
                                id={`task-detail-status-${task.id}`}
                                value={task.status}
                                disabled={isPending}
                                onChange={(event) =>
                                  handleStatusChange(event.target.value as TaskStatus)
                                }
                                className="w-full cursor-pointer rounded-full border border-input-border bg-panel px-3 py-1.5 text-label-md text-on-surface outline-none transition-colors focus-visible:border-action/70 disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                {TASK_STATUS_OPTIONS.map((status) => (
                                  <option key={status} value={status}>
                                    {TASK_STATUS_LABELS[status]}
                                  </option>
                                ))}
                              </select>
                            </>
                          ) : (
                            <Chip tone="neutral">{TASK_STATUS_LABELS[task.status]}</Chip>
                          )}
                        </dd>
                      </div>

                      <div className="flex flex-col gap-1">
                        <dt className="text-label-sm text-muted">Prioridad</dt>
                        <dd className={`text-label-md ${PRIORITY_CLASSES[task.priority]}`}>
                          {PRIORITY_LABELS[task.priority]}
                        </dd>
                      </div>

                      <div className="flex flex-col gap-1">
                        <dt className="text-label-sm text-muted">Responsable</dt>
                        <dd className="text-label-md text-on-surface">{assignee}</dd>
                      </div>

                      <div className="flex flex-col gap-1">
                        <dt className="text-label-sm text-muted">Fecha límite</dt>
                        <dd className="text-label-md text-on-surface">
                          {formatDueDate(task.dueDate)}
                        </dd>
                      </div>

                      <div className="flex flex-col gap-1">
                        <dt className="text-label-sm text-muted">Creada</dt>
                        <dd className="text-label-md text-on-surface">
                          {formatShortDate(task.createdAt)}
                        </dd>
                      </div>
                    </dl>
                  </section>

                  <TaskAttachments
                    orgSlug={organization.slug}
                    teamSlug={team.slug}
                    taskId={task.id}
                    attachments={attachments}
                    members={members}
                    currentUserId={currentUserId}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {isEditingTask ? (
        <EditTaskModal
          orgSlug={organization.slug}
          teamSlug={team.slug}
          task={task}
          members={members}
          onClose={closeEditTask}
        />
      ) : null}
    </div>
  );
}
