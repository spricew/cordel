'use client';

import { IconCornerDownRight, IconPlus, IconX } from '@tabler/icons-react';
import type { Subtask, SubtaskDependency } from '@cordel/types';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { Button } from '@components/ui/Button';

import {
  addSubtaskDependencyAction,
  removeSubtaskDependencyAction,
} from '@/actions/subtaskActions';

type SubtaskDependenciesProps = {
  orgSlug: string;
  teamSlug: string;
  taskId: string;
  subtask: Subtask;
  subtasks: Subtask[];
  dependencies: SubtaskDependency[];
  canManage: boolean;
};

/**
 * Dependencias de una subtarea dentro del detalle de la tarea. La API
 * valida ciclos y pertenencia; aquí se descartan la propia subtarea,
 * las ya enlazadas y las que dependen de esta para no ofrecer nunca
 * una opción que la API rechazaría.
 */
export function SubtaskDependencies({
  orgSlug,
  teamSlug,
  taskId,
  subtask,
  subtasks,
  dependencies,
  canManage,
}: SubtaskDependenciesProps) {
  const router = useRouter();
  const [isAdding, setIsAdding] = useState(false);
  const [selectedId, setSelectedId] = useState('');
  const [pendingRemoveId, setPendingRemoveId] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>(undefined);
  const [isPending, startTransition] = useTransition();

  const dependsOnIds = dependencies
    .filter((dependency) => dependency.subtaskId === subtask.id)
    .map((dependency) => dependency.dependsOnSubtaskId);

  // Se cierran las subtareas que dependen de esta, directa o
  // transitivamente: enlazarlas crearía un ciclo que la API rechaza.
  const excluded = new Set<string>([subtask.id]);
  let grew = true;

  while (grew) {
    grew = false;

    for (const dependency of dependencies) {
      if (excluded.has(dependency.dependsOnSubtaskId) && !excluded.has(dependency.subtaskId)) {
        excluded.add(dependency.subtaskId);
        grew = true;
      }
    }
  }

  const candidates = subtasks.filter(
    (candidate) => !excluded.has(candidate.id) && !dependsOnIds.includes(candidate.id),
  );

  function handleAdd() {
    if (selectedId.length === 0) return;

    setError(undefined);

    startTransition(async () => {
      const result = await addSubtaskDependencyAction({
        orgSlug,
        teamSlug,
        taskId,
        subtaskId: subtask.id,
        dependsOnSubtaskId: selectedId,
      });

      if (!result.ok) {
        setError(result.message ?? 'No pudimos crear la dependencia.');
        return;
      }

      setSelectedId('');
      setIsAdding(false);
      router.refresh();
    });
  }

  function handleRemove(dependsOnSubtaskId: string) {
    setError(undefined);
    setPendingRemoveId(dependsOnSubtaskId);

    startTransition(async () => {
      const result = await removeSubtaskDependencyAction({
        orgSlug,
        teamSlug,
        taskId,
        subtaskId: subtask.id,
        dependsOnSubtaskId,
      });

      setPendingRemoveId(null);

      if (!result.ok) {
        setError(result.message ?? 'No pudimos quitar la dependencia.');
        return;
      }

      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 text-data-sm text-muted">
          <IconCornerDownRight aria-hidden="true" className="size-3.5" stroke={1.75} />
          Depende de:
        </span>

        {dependsOnIds.length === 0 ? (
          <span className="text-data-sm text-text-subtle">ninguna subtarea</span>
        ) : (
          dependsOnIds.map((dependsOnId) => {
            const target = subtasks.find((candidate) => candidate.id === dependsOnId);
            const isRemoving = isPending && pendingRemoveId === dependsOnId;

            return (
              <span
                key={dependsOnId}
                className="inline-flex max-w-full items-center gap-1 rounded-full border border-border bg-surface-container-low py-0.5 pl-2 pr-1 text-data-sm text-on-surface"
              >
                <span className="max-w-48 truncate">
                  {target?.title ?? 'Subtarea no disponible'}
                </span>
                {canManage ? (
                  <button
                    type="button"
                    aria-label={`Quitar la dependencia con ${target?.title ?? 'la subtarea'}`}
                    onClick={() => handleRemove(dependsOnId)}
                    disabled={isRemoving}
                    className="grid size-5 cursor-pointer place-items-center rounded-full text-muted transition-colors hover:bg-hover-muted hover:text-error disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
                  >
                    <IconX aria-hidden="true" className="size-3" stroke={2.25} />
                  </button>
                ) : null}
              </span>
            );
          })
        )}
      </div>

      {canManage ? (
        isAdding ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <label htmlFor={`dependency-${subtask.id}`} className="sr-only">
              Subtarea de la que depende {subtask.title}
            </label>
            <select
              id={`dependency-${subtask.id}`}
              value={selectedId}
              disabled={isPending}
              onChange={(event) => setSelectedId(event.target.value)}
              className="max-w-64 cursor-pointer rounded-full border border-input-border bg-panel px-3 py-1 text-label-sm text-on-surface outline-none transition-colors focus-visible:border-action/70 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <option value="">Elige una subtarea…</option>
              {candidates.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.title}
                </option>
              ))}
            </select>
            <Button
              variant="secondary"
              size="md"
              className="min-h-7 px-2.5 text-label-sm"
              onClick={handleAdd}
              disabled={selectedId.length === 0}
              loading={isPending}
            >
              Agregar
            </Button>
            <Button
              variant="ghost"
              size="md"
              className="min-h-7 px-2 text-label-sm"
              onClick={() => {
                setIsAdding(false);
                setSelectedId('');
              }}
              disabled={isPending}
            >
              Cancelar
            </Button>
          </div>
        ) : (
          <div>
            <Button
              variant="ghost"
              size="md"
              className="min-h-7 px-1.5 text-label-sm"
              onClick={() => setIsAdding(true)}
              disabled={candidates.length === 0}
            >
              <IconPlus aria-hidden="true" className="size-3.5" stroke={2.5} />
              Dependencia
            </Button>
          </div>
        )
      ) : null}

      {error !== undefined ? (
        <p role="alert" className="text-body-sm text-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
