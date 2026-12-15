'use client';

import { IconChevronDown, IconLock, IconPencil, IconPlus, IconTrash } from '@tabler/icons-react';
import type { Subtask, SubtaskDependency, Task, TaskStatus } from '@cordel/types';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { Button } from '@components/ui/Button';
import { Chip } from '@components/ui/Chip';

import { deleteSubtaskAction, updateSubtaskStatusAction } from '@/actions/subtaskActions';
import {
  PRIORITY_CLASSES,
  PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  TASK_STATUS_OPTIONS,
  formatDueDate,
} from '@/lib/teams/presentation';

import { BlockSubtaskModal } from './BlockSubtaskModal';
import { SubtaskDependencies } from './SubtaskDependencies';
import { SubtaskModal } from './SubtaskModal';

type TaskSubtasksProps = {
  orgSlug: string;
  teamSlug: string;
  task: Task;
  subtasks: Subtask[] | null;
  currentUserId: string;
  canCreateSubtask: boolean;
  canUpdateSubtask: boolean;
  /** undefined oculta la sección; null indica que no se pudo cargar. */
  dependencies?: SubtaskDependency[] | null;
  defaultExpanded?: boolean;
};

export function TaskSubtasks({
  orgSlug,
  teamSlug,
  task,
  subtasks,
  currentUserId,
  canCreateSubtask,
  canUpdateSubtask,
  dependencies,
  defaultExpanded = false,
}: TaskSubtasksProps) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [isCreating, setIsCreating] = useState(false);
  const [editing, setEditing] = useState<Subtask | null>(null);
  const [blocking, setBlocking] = useState<Subtask | null>(null);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>(undefined);
  const [isPending, startTransition] = useTransition();

  const canManage = canUpdateSubtask || task.assigneeId === currentUserId;
  const canCreate = canCreateSubtask || task.assigneeId === currentUserId;

  const total = subtasks?.length ?? 0;
  const done = subtasks?.filter((subtask) => subtask.status === 'DONE').length ?? 0;

  if (subtasks !== null && total === 0 && !canCreate) {
    return null;
  }

  function handleStatusChange(subtask: Subtask, status: TaskStatus) {
    if (status === subtask.status) return;

    if (status === 'BLOCKED') {
      setBlocking(subtask);
      return;
    }

    setError(undefined);
    setPendingId(subtask.id);

    startTransition(async () => {
      const result = await updateSubtaskStatusAction({
        orgSlug,
        teamSlug,
        taskId: task.id,
        subtaskId: subtask.id,
        status,
      });

      setPendingId(null);

      if (!result.ok) {
        setError(result.message ?? 'No pudimos actualizar la subtarea.');
        return;
      }

      router.refresh();
    });
  }

  function handleDelete(subtask: Subtask) {
    setError(undefined);
    setPendingId(subtask.id);

    startTransition(async () => {
      const result = await deleteSubtaskAction({
        orgSlug,
        teamSlug,
        taskId: task.id,
        subtaskId: subtask.id,
      });

      setPendingId(null);
      setConfirmingDeleteId(null);

      if (!result.ok) {
        setError(result.message ?? 'No pudimos eliminar la subtarea.');
        return;
      }

      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => setExpanded((current) => !current)}
        aria-expanded={expanded}
        className="inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-sm text-data-sm text-muted transition-colors hover:text-action"
      >
        <IconChevronDown
          aria-hidden="true"
          className={[
            'size-3.5 transition-transform duration-150',
            expanded ? 'rotate-180' : '',
          ].join(' ')}
          stroke={2}
        />
        Subtareas
        <span className="rounded-full border border-border bg-surface-container-low px-2 py-0.5 text-data-sm text-on-surface">
          {done}/{total}
        </span>
        {subtasks === null ? <span className="text-error">sin cargar</span> : null}
      </button>

      {expanded ? (
        <div className="flex flex-col gap-2 rounded-md border border-border-subtle bg-surface-container-low/40 p-3">
          {error !== undefined ? (
            <p
              role="alert"
              className="rounded-md border border-error/20 bg-error-container/60 px-3 py-2 text-body-sm text-on-error-container"
            >
              {error}
            </p>
          ) : null}

          {subtasks === null ? (
            <p className="text-body-sm text-muted">
              No pudimos cargar las subtareas de esta tarea. Recarga la página para reintentarlo.
            </p>
          ) : subtasks.length === 0 ? (
            <p className="text-body-sm text-muted">
              Aún no hay pasos definidos.{' '}
              {canCreate ? 'Crea el primero para dividir el trabajo.' : ''}
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {subtasks.map((subtask) => {
                const isRowPending = isPending && pendingId === subtask.id;
                const isConfirmingDelete = confirmingDeleteId === subtask.id;

                return (
                  <li
                    key={subtask.id}
                    className="flex flex-col gap-2 rounded-md border border-border bg-panel px-3 py-2.5 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={[
                            'text-body-md',
                            subtask.status === 'DONE' ? 'text-muted line-through' : 'text-primary',
                          ].join(' ')}
                        >
                          {subtask.title}
                        </span>
                        <span className={`text-label-sm ${PRIORITY_CLASSES[subtask.priority]}`}>
                          {PRIORITY_LABELS[subtask.priority]}
                        </span>
                      </div>

                      {subtask.description !== null && subtask.description.trim() !== '' ? (
                        <p className="line-clamp-2 text-body-sm text-muted">
                          {subtask.description}
                        </p>
                      ) : null}

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-data-sm text-muted">
                        <span>Vence: {formatDueDate(subtask.dueDate)}</span>
                        {subtask.status === 'BLOCKED' && subtask.blockedReason !== null ? (
                          <span className="inline-flex items-center gap-1 text-error">
                            <IconLock aria-hidden="true" className="size-3.5" stroke={1.75} />
                            {subtask.blockedReason}
                          </span>
                        ) : null}
                      </div>

                      {dependencies !== undefined ? (
                        dependencies === null ? (
                          <p className="text-data-sm text-error">
                            No pudimos cargar las dependencias de esta subtarea.
                          </p>
                        ) : (
                          <SubtaskDependencies
                            orgSlug={orgSlug}
                            teamSlug={teamSlug}
                            taskId={task.id}
                            subtask={subtask}
                            subtasks={subtasks}
                            dependencies={dependencies}
                            canManage={canManage}
                          />
                        )
                      ) : null}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      {canManage ? (
                        <>
                          <label htmlFor={`subtask-status-${subtask.id}`} className="sr-only">
                            Estado de {subtask.title}
                          </label>
                          <select
                            id={`subtask-status-${subtask.id}`}
                            value={subtask.status}
                            disabled={isRowPending}
                            onChange={(event) =>
                              handleStatusChange(subtask, event.target.value as TaskStatus)
                            }
                            className="cursor-pointer rounded-full border border-input-border bg-panel px-3 py-1 text-label-sm text-on-surface outline-none transition-colors focus-visible:border-action/70 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {TASK_STATUS_OPTIONS.map((status) => (
                              <option key={status} value={status}>
                                {TASK_STATUS_LABELS[status]}
                              </option>
                            ))}
                          </select>

                          <Button
                            variant="ghost"
                            size="md"
                            aria-label={`Editar la subtarea ${subtask.title}`}
                            className="min-h-7 min-w-7 px-1.5 text-muted hover:text-action"
                            onClick={() => setEditing(subtask)}
                            disabled={isRowPending}
                          >
                            <IconPencil aria-hidden="true" className="size-3.5" stroke={1.75} />
                          </Button>

                          {isConfirmingDelete ? (
                            <div className="flex items-center gap-1.5">
                              <Button
                                variant="secondary"
                                size="md"
                                className="min-h-7 px-2 text-label-sm"
                                onClick={() => setConfirmingDeleteId(null)}
                                disabled={isRowPending}
                              >
                                Cancelar
                              </Button>
                              <Button
                                size="md"
                                className="min-h-7 px-2 text-label-sm"
                                onClick={() => handleDelete(subtask)}
                                loading={isRowPending}
                              >
                                Eliminar
                              </Button>
                            </div>
                          ) : (
                            <Button
                              variant="ghost"
                              size="md"
                              aria-label={`Eliminar la subtarea ${subtask.title}`}
                              className="min-h-7 min-w-7 px-1.5 text-muted hover:text-error"
                              onClick={() => setConfirmingDeleteId(subtask.id)}
                              disabled={isRowPending}
                            >
                              <IconTrash aria-hidden="true" className="size-3.5" stroke={1.75} />
                            </Button>
                          )}
                        </>
                      ) : (
                        <Chip tone="neutral">{TASK_STATUS_LABELS[subtask.status]}</Chip>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {canCreate && subtasks !== null ? (
            <div>
              <Button
                variant="ghost"
                size="md"
                className="min-h-8 px-2 text-label-sm"
                onClick={() => setIsCreating(true)}
              >
                <IconPlus aria-hidden="true" className="size-3.5" stroke={2.5} />
                Agregar subtarea
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      {isCreating ? (
        <SubtaskModal
          orgSlug={orgSlug}
          teamSlug={teamSlug}
          taskId={task.id}
          onClose={() => setIsCreating(false)}
        />
      ) : null}

      {editing !== null ? (
        <SubtaskModal
          orgSlug={orgSlug}
          teamSlug={teamSlug}
          taskId={task.id}
          subtask={editing}
          onClose={() => setEditing(null)}
        />
      ) : null}

      {blocking !== null ? (
        <BlockSubtaskModal
          orgSlug={orgSlug}
          teamSlug={teamSlug}
          taskId={task.id}
          subtask={blocking}
          onClose={() => setBlocking(null)}
        />
      ) : null}
    </div>
  );
}
