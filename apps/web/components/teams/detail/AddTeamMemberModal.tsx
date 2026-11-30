'use client';

import { IconUserPlus } from '@tabler/icons-react';
import type { MembershipWithUser } from '@cordel/types';
import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useId, useRef, useState } from 'react';

import { Button } from '@components/ui/Button';
import { Modal, ModalBody, ModalError, ModalFooter, useModalDialog } from '@components/ui/Modal';
import { PrimarySelect } from '@components/ui/PrimarySelect';

import { addTeamMemberAction } from '@/actions/teamMemberActions';
import type { TeamMemberFieldErrors, TeamMemberState } from '@/types';

const INITIAL_STATE: TeamMemberState = { status: 'idle' };

const MEMBER_ROLES: readonly {
  value: 'MEMBER' | 'ADMIN';
  label: string;
  description: string;
}[] = [
  {
    value: 'MEMBER',
    label: 'Miembro',
    description: 'Consulta y trabaja en las tareas del equipo.',
  },
  {
    value: 'ADMIN',
    label: 'Administrador',
    description: 'Además, crea tareas y gestiona a las personas del equipo.',
  },
];

type AddTeamMemberModalProps = {
  orgSlug: string;
  teamSlug: string;
  teamName: string;
  availableMembers: MembershipWithUser[];
  onClose: () => void;
};

export function AddTeamMemberModal({
  orgSlug,
  teamSlug,
  teamName,
  availableMembers,
  onClose,
}: AddTeamMemberModalProps) {
  const router = useRouter();
  const selectRef = useRef<HTMLSelectElement>(null);
  const formId = useId();

  const userIdFieldId = `${formId}-user`;

  const { dialogRef, requestClose } = useModalDialog(onClose);

  const [state, formAction, pending] = useActionState(addTeamMemberAction, INITIAL_STATE);
  const [role, setRole] = useState<'MEMBER' | 'ADMIN'>('MEMBER');
  const [clientErrors, setClientErrors] = useState<TeamMemberFieldErrors>({});

  const errors: TeamMemberFieldErrors = { ...state.fieldErrors, ...clientErrors };
  const message = state.status === 'error' ? state.message : undefined;

  useEffect(() => {
    if (state.status === 'success') {
      requestClose();
      router.refresh();
    }
  }, [requestClose, router, state.status]);

  if (availableMembers.length === 0) {
    return (
      <Modal
        dialogRef={dialogRef}
        onRequestClose={requestClose}
        title="Agregar miembro"
        description={`Todas las personas de la organización ya pertenecen a ${teamName}.`}
        icon={<IconUserPlus className="size-5" stroke={1.75} />}
      >
        <ModalBody>
          <p className="text-body-md text-muted">
            Para sumar a alguien nuevo, primero invítalo a la organización desde el panel de la
            organización.
          </p>
        </ModalBody>
        <ModalFooter>
          <Button onClick={requestClose}>Entendido</Button>
        </ModalFooter>
      </Modal>
    );
  }

  return (
    <Modal
      dialogRef={dialogRef}
      onRequestClose={requestClose}
      title="Agregar miembro"
      description={`Suma a alguien de la organización a ${teamName}.`}
      icon={<IconUserPlus className="size-5" stroke={1.75} />}
      size="lg"
      initialFocusRef={selectRef}
    >
      <form action={formAction} className="flex flex-col">
        <input type="hidden" name="orgSlug" value={orgSlug} />
        <input type="hidden" name="teamSlug" value={teamSlug} />

        <ModalBody>
          {message !== undefined ? <ModalError>{message}</ModalError> : null}

          <PrimarySelect
            ref={selectRef}
            id={userIdFieldId}
            name="userId"
            label="Persona"
            defaultValue={availableMembers[0]?.userId ?? ''}
            error={errors.userId}
            onChange={() => setClientErrors((current) => ({ ...current, userId: undefined }))}
          >
            {availableMembers.map((member) => (
              <option key={member.userId} value={member.userId}>
                {member.user.name} · {member.user.email}
              </option>
            ))}
          </PrimarySelect>

          <fieldset className="flex flex-col gap-2">
            <legend className="text-label-lg text-primary">Rol en el equipo</legend>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {MEMBER_ROLES.map((option) => {
                const selected = role === option.value;

                return (
                  <label
                    key={option.value}
                    className={[
                      'flex cursor-pointer flex-col gap-1 rounded-md border p-3 transition-colors',
                      selected
                        ? 'border-secondary-fixed-dim bg-secondary-container/40'
                        : 'border-border bg-panel hover:border-border-strong hover:bg-hover-surface',
                    ].join(' ')}
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="role"
                        value={option.value}
                        checked={selected}
                        onChange={() => setRole(option.value)}
                        className="accent-action"
                      />
                      <span className="text-label-md text-primary">{option.label}</span>
                    </span>
                    <span className="pl-5 text-body-sm text-muted">{option.description}</span>
                  </label>
                );
              })}
            </div>
            {errors.role !== undefined ? (
              <p className="text-body-sm text-error">{errors.role}</p>
            ) : null}
          </fieldset>
        </ModalBody>

        <ModalFooter>
          <Button variant="secondary" onClick={requestClose} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" loading={pending}>
            Agregar al equipo
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
