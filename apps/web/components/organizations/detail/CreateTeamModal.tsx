'use client';

import { IconUsersPlus } from '@tabler/icons-react';
import type { MembershipWithUser } from '@cordel/types';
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
import { PrimaryTextarea } from '@components/ui/PrimaryTextarea';

import { createTeamAction } from '@/actions/createTeamAction';
import {
  NAME_MAX_LENGTH,
  NAME_MIN_LENGTH,
  ROLE_LABELS,
  SLUG_MAX_LENGTH,
  SLUG_PATTERN,
  TEAM_DESCRIPTION_MAX_LENGTH,
  normalizeSlugInput,
  toSlug,
} from '@/lib/organizations/presentation';
import type { CreateTeamFieldErrors, CreateTeamState } from '@/types';

const INITIAL_STATE: CreateTeamState = { status: 'idle' };

type CreateTeamModalProps = {
  organizationSlug: string;
  organizationName: string;
  currentUserId: string;
  members: MembershipWithUser[];
  onClose: () => void;
};

export function CreateTeamModal({
  organizationSlug,
  organizationName,
  currentUserId,
  members,
  onClose,
}: CreateTeamModalProps) {
  const router = useRouter();
  const nameRef = useRef<HTMLInputElement>(null);
  const formId = useId();

  const nameId = `${formId}-name`;
  const slugId = `${formId}-slug`;
  const descriptionId = `${formId}-description`;

  const { dialogRef, requestClose } = useModalDialog(onClose);

  const [state, formAction, pending] = useActionState(createTeamAction, INITIAL_STATE);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [clientErrors, setClientErrors] = useState<CreateTeamFieldErrors>({});

  const availableMembers = members.filter((member) => member.userId !== currentUserId);
  const errors: CreateTeamFieldErrors = { ...state.fieldErrors, ...clientErrors };
  const message = state.status === 'error' ? state.message : undefined;

  useEffect(() => {
    if (state.status === 'success') {
      requestClose();
      router.push(
        `/organizations/${encodeURIComponent(organizationSlug)}/teams/${encodeURIComponent(slug)}`,
      );
      router.refresh();
    }
  }, [organizationSlug, requestClose, router, slug, state.status]);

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

  function toggleMember(userId: string) {
    setSelectedMemberIds((current) =>
      current.includes(userId) ? current.filter((id) => id !== userId) : [...current, userId],
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const nextErrors: CreateTeamFieldErrors = {};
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
      title="Nuevo equipo"
      description={`Cada equipo dentro de ${organizationName} mantiene sus tareas y permisos aislados.`}
      icon={<IconUsersPlus className="size-5" stroke={1.75} />}
      size="lg"
      initialFocusRef={nameRef}
    >
      <form action={formAction} onSubmit={handleSubmit} className="flex flex-col">
        <input type="hidden" name="orgSlug" value={organizationSlug} />

        <ModalBody>
          {message !== undefined ? <ModalError>{message}</ModalError> : null}

          <PrimaryInput
            ref={nameRef}
            id={nameId}
            name="name"
            label="Nombre del equipo"
            placeholder="Producto"
            autoComplete="off"
            maxLength={NAME_MAX_LENGTH}
            value={name}
            onChange={handleNameChange}
            error={errors.name}
          />

          <PrimaryInput
            id={slugId}
            name="slug"
            label="Identificador"
            placeholder="producto"
            autoComplete="off"
            spellCheck={false}
            maxLength={SLUG_MAX_LENGTH}
            value={slug}
            onChange={handleSlugChange}
            error={errors.slug}
            hint="Solo minúsculas, números y guiones. Se usará en la dirección del equipo."
          />

          <PrimaryTextarea
            id={descriptionId}
            name="description"
            label="Descripción"
            placeholder="De qué se encarga este equipo…"
            maxLength={TEAM_DESCRIPTION_MAX_LENGTH}
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
              setClientErrors((current) => ({ ...current, description: undefined }));
            }}
            error={errors.description}
            hint={`Opcional. Máximo ${TEAM_DESCRIPTION_MAX_LENGTH} caracteres.`}
          />

          <fieldset className="flex flex-col gap-2">
            <legend className="text-label-lg text-primary">Miembros iniciales</legend>
            <p className="text-body-sm text-muted">
              Tú serás el propietario del equipo. Puedes sumar a otras personas ahora o después.
            </p>

            {availableMembers.length === 0 ? (
              <p className="rounded-md border border-border-subtle bg-surface-container-low/50 px-3 py-2 text-body-sm text-muted">
                No hay otras personas en la organización para agregar.
              </p>
            ) : (
              <ul className="flex max-h-44 flex-col divide-y divide-border-subtle overflow-y-auto rounded-md border border-border bg-panel scrollbar-calm">
                {availableMembers.map((member) => {
                  const checked = selectedMemberIds.includes(member.userId);

                  return (
                    <li key={member.userId}>
                      <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 transition-colors hover:bg-hover-muted">
                        <input
                          type="checkbox"
                          name="memberIds"
                          value={member.userId}
                          checked={checked}
                          onChange={() => toggleMember(member.userId)}
                          className="size-4 accent-action"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-body-md text-primary">
                            {member.user.name}
                          </span>
                          <span className="block truncate text-data-sm text-muted">
                            {member.user.email}
                          </span>
                        </span>
                        <span className="shrink-0 text-data-sm text-muted">
                          {ROLE_LABELS[member.role]}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </fieldset>
        </ModalBody>

        <ModalFooter>
          <Button variant="secondary" onClick={requestClose} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" loading={pending}>
            Crear equipo
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
