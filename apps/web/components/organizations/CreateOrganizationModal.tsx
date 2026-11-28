'use client';

import { IconBuildingPlus } from '@tabler/icons-react';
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

import { createOrganizationAction } from '@/actions/createOrganizationAction';
import {
  NAME_MAX_LENGTH,
  NAME_MIN_LENGTH,
  SLUG_MAX_LENGTH,
  SLUG_PATTERN,
  normalizeSlugInput,
  toSlug,
} from '@/lib/organizations/presentation';
import type { CreateOrganizationFieldErrors, CreateOrganizationState } from '@/types';

const INITIAL_STATE: CreateOrganizationState = { status: 'idle' };

type CreateOrganizationModalProps = {
  onClose: () => void;
};

export function CreateOrganizationModal({ onClose }: CreateOrganizationModalProps) {
  const nameRef = useRef<HTMLInputElement>(null);
  const formId = useId();

  const nameId = `${formId}-name`;
  const slugId = `${formId}-slug`;

  const { dialogRef, requestClose } = useModalDialog(onClose);

  const [state, formAction, pending] = useActionState(createOrganizationAction, INITIAL_STATE);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [clientErrors, setClientErrors] = useState<CreateOrganizationFieldErrors>({});

  const errors: CreateOrganizationFieldErrors = { ...state.fieldErrors, ...clientErrors };
  const message = state.status === 'error' ? state.message : undefined;

  useEffect(() => {
    if (state.status === 'success') {
      requestClose();
    }
  }, [requestClose, state.status]);

  function handleNameChange(event: ChangeEvent<HTMLInputElement>) {
    const value = event.target.value;
    setName(value);
    setClientErrors((current) => ({ ...current, name: undefined }));

    if (!slugEdited) {
      setSlug(toSlug(value));
    }
  }

  function handleSlugChange(event: ChangeEvent<HTMLInputElement>) {
    setSlug(normalizeSlugInput(event.target.value));
    setSlugEdited(true);
    setClientErrors((current) => ({ ...current, slug: undefined }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const nextErrors: CreateOrganizationFieldErrors = {};
    const trimmedName = name.trim();

    if (trimmedName.length < NAME_MIN_LENGTH) {
      nextErrors.name = `El nombre debe tener al menos ${NAME_MIN_LENGTH} caracteres`;
    } else if (trimmedName.length > NAME_MAX_LENGTH) {
      nextErrors.name = `El nombre no puede superar los ${NAME_MAX_LENGTH} caracteres`;
    }

    if (slug.length === 0) {
      nextErrors.slug = 'El identificador es obligatorio';
    } else if (!SLUG_PATTERN.test(slug)) {
      nextErrors.slug = 'No puede empezar ni terminar con guion, ni tener guiones seguidos';
    }

    setClientErrors(nextErrors);

    if (nextErrors.name !== undefined || nextErrors.slug !== undefined) {
      event.preventDefault();
    }
  }

  return (
    <Modal
      dialogRef={dialogRef}
      onRequestClose={requestClose}
      title="Nueva organización"
      description="Reúne equipos, personas y permisos en un espacio propio."
      icon={<IconBuildingPlus className="size-5" stroke={1.75} />}
      initialFocusRef={nameRef}
    >
      <form action={formAction} onSubmit={handleSubmit} className="flex flex-col">
        <ModalBody>
          {message !== undefined ? <ModalError>{message}</ModalError> : null}

          <PrimaryInput
            ref={nameRef}
            id={nameId}
            name="name"
            label="Nombre"
            placeholder="Acme"
            autoComplete="organization"
            maxLength={NAME_MAX_LENGTH}
            value={name}
            onChange={handleNameChange}
            error={errors.name}
          />

          <PrimaryInput
            id={slugId}
            name="slug"
            label="Identificador"
            placeholder="acme"
            autoComplete="off"
            spellCheck={false}
            maxLength={SLUG_MAX_LENGTH}
            value={slug}
            onChange={handleSlugChange}
            error={errors.slug}
            hint="Solo minúsculas, números y guiones. Se usa en la dirección del espacio."
          />
        </ModalBody>

        <ModalFooter>
          <Button variant="secondary" onClick={requestClose} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" loading={pending}>
            Crear organización
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
