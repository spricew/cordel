'use client';

import { IconPencil, IconSubtask } from '@tabler/icons-react';
import type { Priority, Subtask, TaskStatus } from '@cordel/types';
import { useRouter } from 'next/navigation';
import {
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';

import { Button } from '@components/ui/Button';
import { Modal, ModalBody, ModalError, ModalFooter, useModalDialog } from '@components/ui/Modal';
import { PrimaryInput } from '@components/ui/PrimaryInput';
import { PrimarySelect } from '@components/ui/PrimarySelect';
import { PrimaryTextarea } from '@components/ui/PrimaryTextarea';

import { createSubtaskAction, updateSubtaskAction } from '@/actions/subtaskActions';
import {
  PRIORITY_LABELS,
  PRIORITY_OPTIONS,
  TASK_STATUS_LABELS,
  TASK_STATUS_OPTIONS,
} from '@/lib/teams/presentation';
import type { SubtaskFieldErrors, SubtaskFormState } from '@/types';

const TITLE_MAX_LENGTH = 150;
const INITIAL_STATE: SubtaskFormState = { status: 'idle' };

function toDateInputValue(value: string | null): string {
  if (value === null) return '';
  return value.slice(0, 10);
}

type SubtaskModalProps = {
  orgSlug: string;
  teamSlug: string;
  taskId: string;
  /** Sin subtarea el modal crea una nueva; con ella edita la existente. */
  subtask?: Subtask;
  onClose: () => void;
};

export function SubtaskModal({ orgSlug, teamSlug, taskId, subtask, onClose }: SubtaskModalProps) {
  const isEditing = subtask !== undefined;
  const router = useRouter();
  const titleRef = useRef<HTMLInputElement>(null);
  const formId = useId();

  const titleId = `${formId}-title`;
  const descriptionId = `${formId}-description`;
  const statusId = `${formId}-status`;
  const priorityId = `${formId}-priority`;
  const dueDateId = `${formId}-due-date`;
  const blockedReasonId = `${formId}-blocked-reason`;

  const { dialogRef, requestClose } = useModalDialog(onClose);

  const [state, formAction, pending] = useActionState(
    isEditing ? updateSubtaskAction : createSubtaskAction,
    INITIAL_STATE,
  );
  const [title, setTitle] = useState(subtask?.title ?? '');
  const [status, setStatus] = useState<TaskStatus>(subtask?.status ?? 'PENDING');
  const [blockedReason, setBlockedReason] = useState(subtask?.blockedReason ?? '');
  const [clientErrors, setClientErrors] = useState<SubtaskFieldErrors>({});

  const errors: SubtaskFieldErrors = { ...state.fieldErrors, ...clientErrors };
  const message = state.status === 'error' ? state.message : undefined;

  useEffect(() => {
    if (state.status === 'success') {
      requestClose();
      router.refresh();
    }
  }, [requestClose, router, state.status]);

  function handleTitleChange(event: ChangeEvent<HTMLInputElement>) {
    setTitle(event.target.value);
    setClientErrors((current) => ({ ...current, title: undefined }));
  }

  function handleStatusChange(event: ChangeEvent<HTMLSelectElement>) {
    setStatus(event.target.value as TaskStatus);
    setClientErrors((current) => ({
      ...current,
      status: undefined,
      blockedReason: undefined,
    }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const nextErrors: SubtaskFieldErrors = {};
    const trimmedTitle = title.trim();

    if (trimmedTitle.length === 0) {
      nextErrors.title = 'El título es obligatorio';
    } else if (trimmedTitle.length > TITLE_MAX_LENGTH) {
      nextErrors.title = `El título no puede superar los ${TITLE_MAX_LENGTH} caracteres`;
    }

    if (status === 'BLOCKED' && blockedReason.trim().length === 0) {
      nextErrors.blockedReason = 'Explica por qué está bloqueada';
    }

    setClientErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      event.preventDefault();
    }
  }

  return (
    <Modal
      dialogRef={dialogRef}
      onRequestClose={requestClose}
      title={isEditing ? 'Editar subtarea' : 'Nueva subtarea'}
      description={
        isEditing
          ? 'Actualiza el paso, su estado y su prioridad.'
          : 'Divide la tarea en pasos concretos y define su prioridad.'
      }
      icon={
        isEditing ? (
          <IconPencil className="size-5" stroke={1.75} />
        ) : (
          <IconSubtask className="size-5" stroke={1.75} />
        )
      }
      size="lg"
      initialFocusRef={titleRef}
    >
      <form action={formAction} onSubmit={handleSubmit} className="flex flex-col">
        <input type="hidden" name="orgSlug" value={orgSlug} />
        <input type="hidden" name="teamSlug" value={teamSlug} />
        <input type="hidden" name="taskId" value={taskId} />
        {isEditing ? <input type="hidden" name="subtaskId" value={subtask.id} /> : null}

        <ModalBody>
          {message !== undefined ? <ModalError>{message}</ModalError> : null}

          <PrimaryInput
            ref={titleRef}
            id={titleId}
            name="title"
            label="Título"
            placeholder="Revisar los criterios de aceptación"
            autoComplete="off"
            maxLength={TITLE_MAX_LENGTH}
            value={title}
            onChange={handleTitleChange}
            error={errors.title}
          />

          <PrimaryTextarea
            id={descriptionId}
            name="description"
            label="Descripción"
            placeholder="Detalle del paso, notas o condiciones…"
            defaultValue={subtask?.description ?? ''}
            error={errors.description}
            hint="Opcional."
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <PrimarySelect
              id={statusId}
              name="status"
              label="Estado"
              value={status}
              onChange={handleStatusChange}
              error={errors.status}
            >
              {TASK_STATUS_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {TASK_STATUS_LABELS[option]}
                </option>
              ))}
            </PrimarySelect>

            <PrimarySelect
              id={priorityId}
              name="priority"
              label="Prioridad"
              defaultValue={subtask?.priority ?? ('MEDIUM' as Priority)}
              error={errors.priority}
            >
              {PRIORITY_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {PRIORITY_LABELS[option]}
                </option>
              ))}
            </PrimarySelect>
          </div>

          <PrimaryInput
            id={dueDateId}
            name="dueDate"
            type="date"
            label="Fecha límite"
            defaultValue={toDateInputValue(subtask?.dueDate ?? null)}
            error={errors.dueDate}
            hint="Opcional."
          />

          {status === 'BLOCKED' ? (
            <PrimaryTextarea
              id={blockedReasonId}
              name="blockedReason"
              label="Motivo del bloqueo"
              placeholder="Qué impide avanzar y quién puede desbloquearlo"
              value={blockedReason}
              onChange={(event) => {
                setBlockedReason(event.target.value);
                setClientErrors((current) => ({ ...current, blockedReason: undefined }));
              }}
              error={errors.blockedReason}
            />
          ) : null}
        </ModalBody>

        <ModalFooter>
          <Button variant="secondary" onClick={requestClose} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" loading={pending}>
            {isEditing ? 'Guardar cambios' : 'Crear subtarea'}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
