'use client';

import { IconLock } from '@tabler/icons-react';
import type { Subtask } from '@cordel/types';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState, useTransition, type FormEvent } from 'react';

import { Button } from '@components/ui/Button';
import { Modal, ModalBody, ModalError, ModalFooter, useModalDialog } from '@components/ui/Modal';
import { PrimaryTextarea } from '@components/ui/PrimaryTextarea';

import { updateSubtaskStatusAction } from '@/actions/subtaskActions';

type BlockSubtaskModalProps = {
  orgSlug: string;
  teamSlug: string;
  taskId: string;
  subtask: Subtask;
  onClose: () => void;
};

export function BlockSubtaskModal({
  orgSlug,
  teamSlug,
  taskId,
  subtask,
  onClose,
}: BlockSubtaskModalProps) {
  const router = useRouter();
  const reasonRef = useRef<HTMLTextAreaElement>(null);
  const formId = useId();
  const reasonId = `${formId}-reason`;

  const { dialogRef, requestClose } = useModalDialog(onClose);

  const [reason, setReason] = useState(subtask.blockedReason ?? '');
  const [error, setError] = useState<string | undefined>(undefined);
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmed = reason.trim();
    if (trimmed.length === 0) {
      setError('Explica por qué está bloqueada.');
      return;
    }

    setError(undefined);

    startTransition(async () => {
      const result = await updateSubtaskStatusAction({
        orgSlug,
        teamSlug,
        taskId,
        subtaskId: subtask.id,
        status: 'BLOCKED',
        blockedReason: trimmed,
      });

      if (!result.ok) {
        setError(result.message ?? 'No pudimos bloquear la subtarea.');
        return;
      }

      requestClose();
      router.refresh();
    });
  }

  return (
    <Modal
      dialogRef={dialogRef}
      onRequestClose={requestClose}
      title="Bloquear subtarea"
      description="El motivo queda visible para el equipo y se limpia al desbloquearla."
      icon={<IconLock className="size-5" stroke={1.75} />}
      size="md"
      initialFocusRef={reasonRef}
    >
      <form onSubmit={handleSubmit} className="flex flex-col">
        <ModalBody>
          {error !== undefined ? <ModalError>{error}</ModalError> : null}

          <p className="rounded-md border border-border-subtle bg-surface-container-low/60 px-3 py-2 text-body-sm text-muted">
            <span className="font-medium text-primary">{subtask.title}</span>
          </p>

          <PrimaryTextarea
            ref={reasonRef}
            id={reasonId}
            name="blockedReason"
            label="Motivo del bloqueo"
            placeholder="Qué impide avanzar y quién puede desbloquearlo"
            value={reason}
            onChange={(event) => {
              setReason(event.target.value);
              setError(undefined);
            }}
            error={error}
          />
        </ModalBody>

        <ModalFooter>
          <Button variant="secondary" onClick={requestClose} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" loading={pending}>
            Bloquear
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
