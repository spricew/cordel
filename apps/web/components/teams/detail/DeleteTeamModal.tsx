'use client';

import { IconTrash } from '@tabler/icons-react';
import type { Team } from '@cordel/types';
import { useId, useState, useTransition } from 'react';

import { Button } from '@components/ui/Button';
import { Modal, ModalBody, ModalError, ModalFooter, useModalDialog } from '@components/ui/Modal';
import { PrimaryInput } from '@components/ui/PrimaryInput';

import { deleteTeamAction } from '@/actions/deleteTeamAction';
import type { MutationResult } from '@/types';

type DeleteTeamModalProps = {
  orgSlug: string;
  team: Team;
  onClose: () => void;
};

export function DeleteTeamModal({ orgSlug, team, onClose }: DeleteTeamModalProps) {
  const { dialogRef, requestClose } = useModalDialog(onClose);
  const fieldId = useId();
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | undefined>(undefined);
  const [isPending, startTransition] = useTransition();

  const matches = confirmation.trim() === team.slug;

  function handleDelete() {
    setError(undefined);

    startTransition(async () => {
      const result: MutationResult = await deleteTeamAction({
        orgSlug,
        teamSlug: team.slug,
        confirmation,
      });

      if (!result.ok) {
        setError(result.message ?? 'No pudimos eliminar el equipo.');
      }
    });
  }

  return (
    <Modal
      dialogRef={dialogRef}
      onRequestClose={requestClose}
      title="Eliminar equipo"
      description={`Esta acción borra ${team.name} para siempre.`}
      icon={<IconTrash className="size-5" stroke={1.75} />}
    >
      <ModalBody>
        {error !== undefined ? <ModalError>{error}</ModalError> : null}

        <p className="text-body-sm text-muted">
          Se eliminarán las tareas, subtareas, comentarios, adjuntos y notificaciones del equipo. La
          organización y el resto de equipos no se modifican. Escribe{' '}
          <strong className="font-semibold text-primary">{team.slug}</strong> para confirmar.
        </p>

        <PrimaryInput
          id={fieldId}
          name="confirmation"
          label="Identificador del equipo"
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
          disabled={isPending}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
        />
      </ModalBody>

      <ModalFooter>
        <Button variant="ghost" onClick={requestClose} disabled={isPending}>
          Cancelar
        </Button>
        <Button
          variant="secondary"
          onClick={handleDelete}
          disabled={!matches || isPending}
          loading={isPending}
          className="border-error/30 bg-error-container/60 text-on-error-container hover:border-error/50 hover:bg-error-container"
        >
          Eliminar definitivamente
        </Button>
      </ModalFooter>
    </Modal>
  );
}
