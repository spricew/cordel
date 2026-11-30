'use client';

import { IconSettings } from '@tabler/icons-react';
import type { Team } from '@cordel/types';
import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useId, useRef, useState, type FormEvent } from 'react';

import { Button } from '@components/ui/Button';
import { Modal, ModalBody, ModalError, ModalFooter, useModalDialog } from '@components/ui/Modal';
import { PrimaryInput } from '@components/ui/PrimaryInput';
import { PrimaryTextarea } from '@components/ui/PrimaryTextarea';

import { updateTeamAction } from '@/actions/updateTeamAction';
import {
  NAME_MAX_LENGTH,
  NAME_MIN_LENGTH,
  TEAM_DESCRIPTION_MAX_LENGTH,
} from '@/lib/organizations/presentation';
import type { UpdateTeamFieldErrors, UpdateTeamState } from '@/types';

const INITIAL_STATE: UpdateTeamState = { status: 'idle' };

type EditTeamModalProps = {
  orgSlug: string;
  team: Team;
  onClose: () => void;
};

export function EditTeamModal({ orgSlug, team, onClose }: EditTeamModalProps) {
  const router = useRouter();
  const nameRef = useRef<HTMLInputElement>(null);
  const formId = useId();

  const nameId = `${formId}-name`;
  const descriptionId = `${formId}-description`;

  const { dialogRef, requestClose } = useModalDialog(onClose);

  const [state, formAction, pending] = useActionState(updateTeamAction, INITIAL_STATE);
  const [name, setName] = useState(team.name);
  const [description, setDescription] = useState(team.description ?? '');
  const [clientErrors, setClientErrors] = useState<UpdateTeamFieldErrors>({});

  const errors: UpdateTeamFieldErrors = { ...state.fieldErrors, ...clientErrors };
  const message = state.status === 'error' ? state.message : undefined;

  useEffect(() => {
    if (state.status === 'success') {
      requestClose();
      router.refresh();
    }
  }, [requestClose, router, state.status]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const nextErrors: UpdateTeamFieldErrors = {};
    const trimmedName = name.trim();

    if (trimmedName.length < NAME_MIN_LENGTH) {
      nextErrors.name = `El nombre debe tener al menos ${NAME_MIN_LENGTH} caracteres`;
    } else if (trimmedName.length > NAME_MAX_LENGTH) {
      nextErrors.name = `El nombre no puede superar los ${NAME_MAX_LENGTH} caracteres`;
    }

    if (description.trim().length > TEAM_DESCRIPTION_MAX_LENGTH) {
      nextErrors.description = `La descripción no puede superar los ${TEAM_DESCRIPTION_MAX_LENGTH} caracteres`;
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
      title="Editar equipo"
      description="Cambia el nombre o la descripción con la que se muestra el equipo."
      icon={<IconSettings className="size-5" stroke={1.75} />}
      initialFocusRef={nameRef}
    >
      <form action={formAction} onSubmit={handleSubmit} className="flex flex-col">
        <input type="hidden" name="orgSlug" value={orgSlug} />
        <input type="hidden" name="teamSlug" value={team.slug} />

        <ModalBody>
          {message !== undefined ? <ModalError>{message}</ModalError> : null}

          <PrimaryInput
            ref={nameRef}
            id={nameId}
            name="name"
            label="Nombre del equipo"
            autoComplete="off"
            maxLength={NAME_MAX_LENGTH}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setClientErrors((current) => ({ ...current, name: undefined }));
            }}
            error={errors.name}
          />

          <PrimaryTextarea
            id={descriptionId}
            name="description"
            label="Descripción"
            placeholder="Qué hace este equipo y de qué se encarga…"
            maxLength={TEAM_DESCRIPTION_MAX_LENGTH}
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
              setClientErrors((current) => ({ ...current, description: undefined }));
            }}
            error={errors.description}
            hint={`Opcional. Máximo ${TEAM_DESCRIPTION_MAX_LENGTH} caracteres.`}
          />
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
