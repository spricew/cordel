'use client';

import {
  IconAlertTriangle,
  IconChecklist,
  IconLock,
  IconPencil,
  IconPlus,
  IconSearchOff,
  IconTrash,
} from '@tabler/icons-react';
import type { Subtask, Task, TaskStatus, TeamMemberWithUser } from '@cordel/types';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState, useTransition } from 'react';

import { Button } from '@components/ui/Button';
import { Chip } from '@components/ui/Chip';
import { SearchField } from '@components/ui/SearchField';

import { formatShortDate } from '@/lib/organizations/presentation';
import type { TeamTasksAccess } from '@/lib/teams/get-team-detail';
import {
  PRIORITY_CLASSES,
  PRIORITY_LABELS,
  TASK_STATUS_LABELS,
  TASK_STATUS_OPTIONS,
  formatDueDate,
} from '@/lib/teams/presentation';

import { deleteTaskAction, updateTaskStatusAction } from '@/actions/taskActions';

import { EditTaskModal } from './EditTaskModal';
import { TaskSubtasks } from './TaskSubtasks';

type StatusFilter = 'all' | TaskStatus;

type TeamTasksSectionProps = {
  orgSlug: string;
  teamSlug: string;
  tasks: Task[] | null;
  tasksAccess: TeamTasksAccess;
  members: TeamMemberWithUser[];
  currentUserId: string;
  canCreateTask: boolean;
  canUpdateTask: boolean;
  canDeleteTask: boolean;
  canCreateSubtask: boolean;
  canUpdateSubtask: boolean;
  subtasks: Subtask[] | null;
  onOpenCreateTask: () => void;
};

const STATUS_FILTERS: readonly { id: StatusFilter; label: string }[] = [
  { id: 'all', label: 'Todas' },
  { id: 'PENDING', label: 'Pendientes' },
  { id: 'IN_PROGRESS', label: 'En curso' },
  { id: 'DONE', label: 'Completadas' },
  { id: 'BLOCKED', label: 'Bloqueadas' },
];

export function TeamTasksSection({
  orgSlug,
  teamSlug,
  tasks,
  tasksAccess,
  members,
  currentUserId,
  canCreateTask,
  canUpdateTask,
  canDeleteTask,
  canCreateSubtask,
  canUpdateSubtask,
  subtasks,
  onOpenCreateTask,
}: TeamTasksSectionProps) {
  const router = useRouter();
  const searchRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [pendingTaskId, setPendingTaskId] = useState<string | null>(null);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>(undefined);
  const [isPending, startTransition] = useTransition();

  const taskList = useMemo(() => tasks ?? [], [tasks]);

  const subtasksByTask = useMemo(() => {
    const grouped = new Map<string, Subtask[]>();

    for (const subtask of subtasks ?? []) {
      const current = grouped.get(subtask.taskId);
      if (current === undefined) {
        grouped.set(subtask.taskId, [subtask]);
      } else {
        current.push(subtask);
      }
    }

    return grouped;
  }, [subtasks]);

  const filteredTasks = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return taskList.filter((task) => {
      const matchesStatus = statusFilter === 'all' || task.status === statusFilter;
      const matchesQuery =
        normalizedQuery === '' ||
        task.title.toLowerCase().includes(normalizedQuery) ||
        (task.description ?? '').toLowerCase().includes(normalizedQuery);

      return matchesStatus && matchesQuery;
    });
  }, [query, statusFilter, taskList]);

  function assigneeName(userId: string | null): string {
    if (userId === null) return 'Sin responsable';
    return members.find((member) => member.userId === userId)?.user.name ?? 'Sin responsable';
  }

  function handleStatusChange(task: Task, status: TaskStatus) {
    if (status === task.status) return;

    setError(undefined);
    setPendingTaskId(task.id);

    startTransition(async () => {
      const result = await updateTaskStatusAction({
        orgSlug,
        teamSlug,
        taskId: task.id,
        status,
      });

      setPendingTaskId(null);

      if (!result.ok) {
        setError(result.message ?? 'No pudimos actualizar la tarea.');
        return;
      }

      router.refresh();
    });
  }

  function handleDelete(task: Task) {
    setError(undefined);
    setPendingTaskId(task.id);

    startTransition(async () => {
      const result = await deleteTaskAction({ orgSlug, teamSlug, taskId: task.id });

      setPendingTaskId(null);
      setConfirmingDeleteId(null);

      if (!result.ok) {
        setError(result.message ?? 'No pudimos eliminar la tarea.');
        return;
      }

      router.refresh();
    });
  }

  if (tasksAccess !== 'member') {
    const isLocked = tasksAccess === 'not-member';

    return (
      <div className="rise-in mt-8 flex flex-1 flex-col items-center justify-center rounded-lg border border-border-subtle bg-surface-container-low/40 px-6 py-12 text-center">
        <span
          className={[
            'grid size-14 place-items-center rounded-md border',
            isLocked
              ? 'border-border-strong bg-panel text-muted'
              : 'border-error/20 bg-error-container/40 text-error',
          ].join(' ')}
        >
          {isLocked ? (
            <IconLock aria-hidden="true" className="size-6" stroke={1.5} />
          ) : (
            <IconAlertTriangle aria-hidden="true" className="size-6" stroke={1.5} />
          )}
        </span>
        <h2 className="mt-4 text-headline-md text-primary">
          {isLocked ? 'Tareas reservadas al equipo' : 'No pudimos cargar las tareas'}
        </h2>
        <p className="mt-1.5 max-w-md text-body-md text-muted">
          {isLocked
            ? 'Perteneces a la organización, pero no a este equipo. Solo sus miembros pueden consultar las tareas.'
            : 'El servicio no respondió al consultar las tareas. Vuelve a intentarlo en un momento.'}
        </p>
      </div>
    );
  }

  if (taskList.length === 0) {
    return (
      <div className="rise-in mt-8 flex flex-1 flex-col items-center justify-center rounded-lg border border-border-subtle bg-surface-container-low/40 px-6 py-12 text-center">
        <span className="grid size-14 place-items-center rounded-md border border-secondary-fixed-dim bg-panel text-secondary">
          <IconChecklist aria-hidden="true" className="size-7" stroke={1.5} />
        </span>
        <h2 className="mt-4 text-headline-md text-primary">Aún no hay tareas</h2>
        <p className="mt-1.5 max-w-md text-body-md text-muted">
          Crea la primera tarea del equipo, asígnale un responsable y define su prioridad.
        </p>
        {canCreateTask ? (
          <Button className="mt-6" onClick={onOpenCreateTask}>
            <IconPlus aria-hidden="true" className="size-[1.15em]" stroke={2.5} />
            Crear primera tarea
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="rise-in mt-8 flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchField
          ref={searchRef}
          aria-label="Buscar tareas"
          placeholder="Buscar por título o descripción…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="w-full sm:max-w-xs"
        />
        <div className="flex items-center justify-between gap-3 sm:justify-end">
          <p aria-live="polite" className="text-data-sm text-muted">
            {filteredTasks.length} de {taskList.length} tareas
          </p>
          {canCreateTask ? (
            <Button variant="secondary" onClick={onOpenCreateTask}>
              <IconPlus aria-hidden="true" className="size-4" stroke={2.5} />
              Nueva tarea
            </Button>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((filter) => {
          const isActive = statusFilter === filter.id;
          const count =
            filter.id === 'all'
              ? taskList.length
              : taskList.filter((task) => task.status === filter.id).length;

          return (
            <button
              key={filter.id}
              type="button"
              onClick={() => setStatusFilter(filter.id)}
              aria-pressed={isActive}
              className={[
                'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-label-sm transition-colors',
                isActive
                  ? 'border-secondary-fixed-dim bg-secondary-container text-on-secondary-fixed-variant'
                  : 'border-border bg-panel text-muted hover:bg-hover-muted hover:text-primary',
              ].join(' ')}
            >
              {filter.label}
              <span className="text-data-sm">{count}</span>
            </button>
          );
        })}
      </div>

      {error !== undefined ? (
        <p
          role="alert"
          className="rounded-md border border-error/20 bg-error-container/60 px-3 py-2 text-body-sm text-on-error-container"
        >
          {error}
        </p>
      ) : null}

      {filteredTasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-border-subtle bg-surface-container-low/40 px-6 py-10 text-center">
          <span className="grid size-12 place-items-center rounded-md border border-border-strong bg-panel text-muted">
            <IconSearchOff aria-hidden="true" className="size-6" stroke={1.5} />
          </span>
          <h3 className="mt-3 text-headline-sm text-primary">Sin tareas que coincidan</h3>
          <p className="mt-1 max-w-sm text-body-sm text-muted">
            Cambia el filtro de estado o borra la búsqueda para ver el resto.
          </p>
          <Button
            variant="secondary"
            className="mt-5"
            onClick={() => {
              setQuery('');
              setStatusFilter('all');
              searchRef.current?.focus();
            }}
          >
            Limpiar filtros
          </Button>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {filteredTasks.map((task) => {
            const isRowPending = isPending && pendingTaskId === task.id;
            const isConfirmingDelete = confirmingDeleteId === task.id;

            return (
              <li
                key={task.id}
                className="flex flex-col gap-3 rounded-lg border border-border bg-panel p-space-md transition-colors hover:border-border-strong sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="min-w-0 text-body-lg">
                      <Link
                        href={`/organizations/${encodeURIComponent(orgSlug)}/teams/${encodeURIComponent(teamSlug)}/tasks/${encodeURIComponent(task.id)}`}
                        className="rounded-sm text-primary transition-colors hover:text-action focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
                      >
                        {task.title}
                      </Link>
                    </h3>
                    <span className={`text-label-sm ${PRIORITY_CLASSES[task.priority]}`}>
                      {PRIORITY_LABELS[task.priority]}
                    </span>
                  </div>

                  {task.description !== null && task.description.trim() !== '' ? (
                    <p className="line-clamp-2 text-body-sm text-muted">{task.description}</p>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-data-sm text-muted">
                    <span>Responsable: {assigneeName(task.assigneeId)}</span>
                    <span>Vence: {formatDueDate(task.dueDate)}</span>
                    <span>Creada: {formatShortDate(task.createdAt)}</span>
                  </div>

                  <TaskSubtasks
                    orgSlug={orgSlug}
                    teamSlug={teamSlug}
                    task={task}
                    subtasks={subtasks === null ? null : (subtasksByTask.get(task.id) ?? [])}
                    currentUserId={currentUserId}
                    canCreateSubtask={canCreateSubtask}
                    canUpdateSubtask={canUpdateSubtask}
                  />
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {canUpdateTask ? (
                    <>
                      <label htmlFor={`task-status-${task.id}`} className="sr-only">
                        Estado de {task.title}
                      </label>
                      <select
                        id={`task-status-${task.id}`}
                        value={task.status}
                        disabled={isRowPending}
                        onChange={(event) =>
                          handleStatusChange(task, event.target.value as TaskStatus)
                        }
                        className="cursor-pointer rounded-full border border-input-border bg-panel px-3 py-1.5 text-label-md text-on-surface outline-none transition-colors focus-visible:border-action/70 disabled:cursor-not-allowed disabled:opacity-60"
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

                  {canUpdateTask ? (
                    <Button
                      variant="ghost"
                      size="md"
                      aria-label={`Editar la tarea ${task.title}`}
                      className="min-h-8 min-w-8 px-2 text-muted hover:text-action"
                      onClick={() => setEditingTask(task)}
                      disabled={isRowPending}
                    >
                      <IconPencil aria-hidden="true" className="size-4" stroke={1.75} />
                    </Button>
                  ) : null}

                  {canDeleteTask ? (
                    isConfirmingDelete ? (
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="secondary"
                          size="md"
                          className="min-h-8 px-2.5 text-label-sm"
                          onClick={() => setConfirmingDeleteId(null)}
                          disabled={isRowPending}
                        >
                          Cancelar
                        </Button>
                        <Button
                          size="md"
                          className="min-h-8 px-2.5 text-label-sm"
                          onClick={() => handleDelete(task)}
                          loading={isRowPending}
                        >
                          Eliminar
                        </Button>
                      </div>
                    ) : (
                      <Button
                        variant="ghost"
                        size="md"
                        aria-label={`Eliminar la tarea ${task.title}`}
                        className="min-h-8 min-w-8 px-2 text-muted hover:text-error"
                        onClick={() => setConfirmingDeleteId(task.id)}
                      >
                        <IconTrash aria-hidden="true" className="size-4" stroke={1.75} />
                      </Button>
                    )
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editingTask !== null ? (
        <EditTaskModal
          orgSlug={orgSlug}
          teamSlug={teamSlug}
          task={editingTask}
          members={members}
          onClose={() => setEditingTask(null)}
        />
      ) : null}
    </div>
  );
}
