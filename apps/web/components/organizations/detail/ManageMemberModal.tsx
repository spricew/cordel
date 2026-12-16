'use client';

import { IconCrown, IconUserCog } from '@tabler/icons-react';
import type { MembershipWithUser } from '@cordel/types';
import { useRouter } from 'next/navigation';
import { useId, useState, useTransition } from 'react';

import { Button } from '@components/ui/Button';
import { Modal, ModalBody, ModalError, ModalFooter, useModalDialog } from '@components/ui/Modal';
import { PrimarySelect } from '@components/ui/PrimarySelect';

import {
  removeOrganizationMemberAction,
  transferOrganizationOwnershipAction,
  updateOrganizationMemberRoleAction,
} from '@/actions/organizationActions';
import { ROLE_LABELS } from '@/lib/organizations/presentation';

type ManagedRole = 'ADMIN' | 'MEMBER';

type ManageMemberModalProps = {
  organizationSlug: string;
  organizationName: string;
  member: MembershipWithUser;
  actorIsOwner: boolean;
  onClose: () => void;
};

export function ManageMemberModal({
  organizationSlug,
  organizationName,
  member,
  actorIsOwner,
  onClose,
}: ManageMemberModalProps) {
  const router = useRouter();
  const { dialogRef, requestClose } = useModalDialog(onClose);
  const roleFieldId = useId();

  const [role, setRole] = useState<ManagedRole>(member.role === 'ADMIN' ? 'ADMIN' : 'MEMBER');
  const [confirmingRemoval, setConfirmingRemoval] = useState(false);
  const [confirmingTransfer, setConfirmingTransfer] = useState(false);
  const [error, setError] = useState<string | undefined>(undefined);
  const [isPending, startTransition] = useTransition();

  function finish() {
    requestClose();
    router.refresh();
  }

  function handleRoleChange() {
    setError(undefined);

    startTransition(async () => {
      const result = await updateOrganizationMemberRoleAction({
        orgSlug: organizationSlug,
        userId: member.userId,
        role,
      });

      if (!result.ok) {
        setError(result.message ?? 'No pudimos cambiar el rol.');
        return;
      }

      finish();
    });
  }

  function handleRemoval() {
    setError(undefined);

    startTransition(async () => {
      const result = await removeOrganizationMemberAction({
        orgSlug: organizationSlug,
        userId: member.userId,
      });

      if (!result.ok) {
        setError(result.message ?? 'No pudimos quitar al miembro.');
        return;
      }

      finish();
    });
  }

  function handleTransfer() {
    setError(undefined);

    startTransition(async () => {
      const result = await transferOrganizationOwnershipAction({
        orgSlug: organizationSlug,
        userId: member.userId,
      });

      if (!result.ok) {
        setError(result.message ?? 'No pudimos transferir la propiedad.');
        return;
      }

      finish();
    });
  }

  return (
    <Modal
      dialogRef={dialogRef}
      onRequestClose={requestClose}
      title={`Gestionar a ${member.user.name}`}
      description={member.user.email}
      icon={<IconUserCog className="size-5" stroke={1.75} />}
    >
      <ModalBody>
        {error !== undefined ? <ModalError>{error}</ModalError> : null}

        <section className="flex flex-col gap-2.5">
          <div className="flex flex-col gap-1">
            <h3 className="text-label-lg text-primary">Rol en la organización</h3>
            <p className="text-body-sm text-muted">
              Los administradores pueden gestionar equipos, miembros e invitaciones; los miembros
              solo trabajan en los equipos a los que pertenecen.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <PrimarySelect
              id={roleFieldId}
              label="Rol"
              value={role}
              disabled={isPending}
              onChange={(event) => setRole(event.target.value as ManagedRole)}
              className="sm:max-w-48"
            >
              <option value="MEMBER">{ROLE_LABELS.MEMBER}</option>
              <option value="ADMIN">{ROLE_LABELS.ADMIN}</option>
            </PrimarySelect>
            <Button
              variant="secondary"
              onClick={handleRoleChange}
              disabled={isPending || role === member.role}
              loading={isPending && !confirmingRemoval && !confirmingTransfer}
            >
              Guardar rol
            </Button>
          </div>
        </section>

        {actorIsOwner ? (
          <section className="flex flex-col gap-2.5 border-t border-border-subtle pt-4">
            <div className="flex flex-col gap-1">
              <h3 className="inline-flex items-center gap-1.5 text-label-lg text-primary">
                <IconCrown aria-hidden="true" className="size-4 text-secondary" stroke={1.75} />
                Transferir la propiedad
              </h3>
              <p className="text-body-sm text-muted">
                {member.user.name} pasará a ser propietario de {organizationName} y tú quedarás
                como administrador. Esta acción no se puede deshacer desde la aplicación.
              </p>
            </div>
            {confirmingTransfer ? (
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="ghost" onClick={() => setConfirmingTransfer(false)} disabled={isPending}>
                  Cancelar
                </Button>
                <Button variant="secondary" onClick={handleTransfer} loading={isPending}>
                  Confirmar transferencia
                </Button>
              </div>
            ) : (
              <Button
                variant="secondary"
                className="self-start"
                onClick={() => {
                  setConfirmingRemoval(false);
                  setConfirmingTransfer(true);
                }}
                disabled={isPending}
              >
                Transferir propiedad
              </Button>
            )}
          </section>
        ) : null}

        <section className="flex flex-col gap-2.5 border-t border-border-subtle pt-4">
          <div className="flex flex-col gap-1">
            <h3 className="text-label-lg text-error">Quitar de la organización</h3>
            <p className="text-body-sm text-muted">
              {member.user.name} saldrá de todos los equipos y sus tareas quedarán sin responsable.
              Sus comentarios y adjuntos se conservan.
            </p>
          </div>
          {confirmingRemoval ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="ghost" onClick={() => setConfirmingRemoval(false)} disabled={isPending}>
                Cancelar
              </Button>
              <Button
                variant="secondary"
                onClick={handleRemoval}
                loading={isPending}
                className="border-error/30 bg-error-container/50 text-on-error-container hover:border-error/50 hover:bg-error-container"
              >
                Confirmar y quitar
              </Button>
            </div>
          ) : (
            <Button
              variant="ghost"
              className="self-start hover:bg-error-container/50 hover:text-on-error-container"
              onClick={() => {
                setConfirmingTransfer(false);
                setConfirmingRemoval(true);
              }}
              disabled={isPending}
            >
              Quitar de la organización
            </Button>
          )}
        </section>
      </ModalBody>

      <ModalFooter>
        <Button variant="ghost" onClick={requestClose} disabled={isPending}>
          Cerrar
        </Button>
      </ModalFooter>
    </Modal>
  );
}
