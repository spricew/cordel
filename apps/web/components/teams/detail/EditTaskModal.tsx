'use client';

import { IconPencil } from '@tabler/icons-react';
import type { Task, TeamMemberWithUser } from '@cordel/types';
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

import { updateTaskAction } from '@/actions/taskActions';
import {
  PRIORITY_LABELS,
  PRIORITY_OPTIONS,
  TASK_STATUS_LABELS,
  TASK_STATUS_OPTIONS,
} from '@/lib/teams/presentation';
import type { UpdateTaskFieldErrors, UpdateTaskState } from '@/types';

const TITLE_MAX_LENGTH = 150;
const INITIAL_STATE: UpdateTaskState = { status: 'idle' };

function toDateInputValue(value: string | null): string {
  if (value === null) return '';
  return value.slice(0, 10);
}

type EditTaskModalProps = {
  orgSlug: string;
  teamSlug: string;
  task: Task;
  members: TeamMemberWithUser[];
  onClose: () => void;
};

export function EditTaskModal({ orgSlug, teamSlug, task, members, onClose }: EditTaskModalProps) {
  const router = useRouter();
  const titleRef = useRef<HTMLInputElement>(null);
  const formId = useId();

  const titleId = `${formId}-title`;
  const descriptionId = `${formId}-description`;
  const statusId = `${formId}-status`;
  const priorityId = `${formId}-priority`;
  const assigneeId = `${formId}-assignee`;
  const dueDateId = `${formId}-due-date`;

  const { dialogRef, requestClose } = useModalDialog(onClose);

  const [state, formAction, pending] = useActionState(updateTaskAction, INITIAL_STATE);
  const [title, setTitle] = useState(task.title);
  const [clientErrors, setClientErrors] = useState<UpdateTaskFieldErrors>({});

  const errors: UpdateTaskFieldErrors = { ...state.fieldErrors, ...clientErrors };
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

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const nextErrors: UpdateTaskFieldErrors = {};
    const trimmedTitle = title.trim();

    if (trimmedTitle.length === 0) {
      nextErrors.title = 'El título es obligatorio';
    } else if (trimmedTitle.length > TITLE_MAX_LENGTH) {
      nextErrors.title = `El título no puede superar los ${TITLE_MAX_LENGTH} caracteres`;
    }

    setClientErrors(nextErrors);

    if (nextErrors.title !== undefined) {
      event.preventDefault();
    }
  }

  return (
    <Modal
      dialogRef={dialogRef}
      onRequestClose={requestClose}
      title="Editar tarea"
      description="Actualiza los datos de la tarea, su responsable y su fecha límite."
      icon={<IconPencil className="size-5" stroke={1.75} />}
      size="lg"
      initialFocusRef={titleRef}
    >
      <form action={formAction} onSubmit={handleSubmit} className="flex flex-col">
        <input type="hidden" name="orgSlug" value={orgSlug} />
        <input type="hidden" name="teamSlug" value={teamSlug} />
        <input type="hidden" name="taskId" value={task.id} />

        <ModalBody>
          {message !== undefined ? <ModalError>{message}</ModalError> : null}

          <PrimaryInput
            ref={titleRef}
            id={titleId}
            name="title"
            label="Título"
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
            placeholder="Contexto, criterios de aceptación o notas útiles…"
            defaultValue={task.description ?? ''}
            error={errors.description}
            hint="Opcional. Déjalo vacío para quitarla."
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <PrimarySelect
              id={statusId}
              name="status"
              label="Estado"
              defaultValue={task.status}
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
              defaultValue={task.priority}
              error={errors.priority}
            >
              {PRIORITY_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {PRIORITY_LABELS[option]}
                </option>
              ))}
            </PrimarySelect>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <PrimarySelect
              id={assigneeId}
              name="assigneeId"
              label="Responsable"
              defaultValue={task.assigneeId ?? ''}
              error={errors.assigneeId}
              hint="Solo miembros del equipo."
            >
              <option value="">Sin responsable</option>
              {members.map((member) => (
                <option key={member.userId} value={member.userId}>
                  {member.user.name}
                </option>
              ))}
            </PrimarySelect>

            <PrimaryInput
              id={dueDateId}
              name="dueDate"
              type="date"
              label="Fecha límite"
              defaultValue={toDateInputValue(task.dueDate)}
              error={errors.dueDate}
              hint="Opcional. Déjala vacía para quitarla."
            />
          </div>
        </ModalBody>

        <ModalFooter>
          <Button variant="secondary" onClick={requestClose} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" loading={pending}>
            Guardar cambios
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
