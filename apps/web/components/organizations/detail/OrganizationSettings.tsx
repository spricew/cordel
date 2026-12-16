'use client';

import { IconAlertTriangle, IconCheck, IconSettings, IconTrash } from '@tabler/icons-react';
import type { Organization } from '@cordel/types';
import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useId, useState, useTransition } from 'react';

import { Button } from '@components/ui/Button';
import { Modal, ModalBody, ModalError, ModalFooter, useModalDialog } from '@components/ui/Modal';
import { PrimaryInput } from '@components/ui/PrimaryInput';

import { deleteOrganizationAction, updateOrganizationAction } from '@/actions/organizationActions';
import type { MutationResult, UpdateOrganizationState } from '@/types';

const INITIAL_STATE: UpdateOrganizationState = { status: 'idle' };

type OrganizationSettingsProps = {
  organization: Organization;
  isOwner: boolean;
  teamCount: number;
  memberCount: number;
};

export function OrganizationSettings({
  organization,
  isOwner,
  teamCount,
  memberCount,
}: OrganizationSettingsProps) {
  const router = useRouter();
  const formId = useId();
  const [state, formAction, pending] = useActionState(updateOrganizationAction, INITIAL_STATE);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  useEffect(() => {
    if (state.status !== 'success' || state.slug === undefined) return;

    if (state.slug !== organization.slug) {
      router.replace(`/organizations/${encodeURIComponent(state.slug)}?tab=settings`);
    }
    router.refresh();
  }, [organization.slug, router, state.slug, state.status]);

  const message = state.status === 'error' ? state.message : undefined;

  return (
    <div className="mt-8 flex flex-col gap-6">
      <section className="rounded-lg border border-border bg-panel p-6">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="grid size-10 shrink-0 place-items-center rounded-md bg-secondary-container/70 text-secondary"
          >
            <IconSettings className="size-5" stroke={1.75} />
          </span>
          <div className="flex flex-col gap-1">
            <h2 className="text-headline-sm text-primary">Identidad de la organización</h2>
            <p className="max-w-xl text-body-sm text-muted">
              El nombre es visible para todos los miembros. El identificador forma parte de la URL
              de la organización; cambiarlo actualiza los enlaces existentes.
            </p>
          </div>
        </div>

        <form action={formAction} className="mt-6 flex max-w-xl flex-col gap-4">
          <input type="hidden" name="orgSlug" value={organization.slug} />

          {message !== undefined ? (
            <p
              role="alert"
              className="rounded-md border border-error/20 bg-error-container/60 px-3 py-2 text-body-sm text-on-error-container"
            >
              {message}
            </p>
          ) : null}

          {state.status === 'success' ? (
            <p
              role="status"
              className="inline-flex items-center gap-2 rounded-md border border-tertiary-fixed-dim bg-tertiary-fixed/30 px-3 py-2 text-body-sm text-on-tertiary-fixed-variant"
            >
              <IconCheck aria-hidden="true" className="size-4" stroke={2} />
              Cambios guardados.
            </p>
          ) : null}

          <PrimaryInput
            id={`${formId}-name`}
            name="name"
            label="Nombre"
            defaultValue={organization.name}
            required
            minLength={2}
            maxLength={100}
            error={state.fieldErrors?.name}
            disabled={pending}
            autoComplete="organization"
          />

          <PrimaryInput
            id={`${formId}-slug`}
            name="slug"
            label="Identificador"
            hint="Minúsculas, números y guiones intermedios."
            defaultValue={organization.slug}
            required
            maxLength={100}
            pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
            error={state.fieldErrors?.slug}
            disabled={pending}
            autoCapitalize="none"
            spellCheck={false}
          />

          <div className="flex justify-end">
            <Button type="submit" loading={pending}>
              Guardar cambios
            </Button>
          </div>
        </form>
      </section>

      {isOwner ? (
        <section className="rounded-lg border border-error/25 bg-error-container/25 p-6">
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="grid size-10 shrink-0 place-items-center rounded-md bg-error-container text-on-error-container"
            >
              <IconAlertTriangle className="size-5" stroke={1.75} />
            </span>
            <div className="flex flex-col gap-1">
              <h2 className="text-headline-sm text-error">Zona de peligro</h2>
              <p className="max-w-xl text-body-sm text-muted">
                Eliminar la organización borra de forma permanente sus {teamCount}{' '}
                {teamCount === 1 ? 'equipo' : 'equipos'}, las tareas, comentarios, adjuntos e
                invitaciones, y deja sin acceso a sus {memberCount}{' '}
                {memberCount === 1 ? 'miembro' : 'miembros'}. No se puede deshacer.
              </p>
            </div>
          </div>

          <div className="mt-5 flex justify-end">
            <Button
              variant="secondary"
              onClick={() => setIsDeleteOpen(true)}
              className="border-error/30 bg-error-container/60 text-on-error-container hover:border-error/50 hover:bg-error-container"
            >
              <IconTrash aria-hidden="true" className="size-4" stroke={1.75} />
              Eliminar organización
            </Button>
          </div>
        </section>
      ) : null}

      {isDeleteOpen ? (
        <DeleteOrganizationModal
          organizationSlug={organization.slug}
          organizationName={organization.name}
          onClose={() => setIsDeleteOpen(false)}
        />
      ) : null}
    </div>
  );
}

type DeleteOrganizationModalProps = {
  organizationSlug: string;
  organizationName: string;
  onClose: () => void;
};

function DeleteOrganizationModal({
  organizationSlug,
  organizationName,
  onClose,
}: DeleteOrganizationModalProps) {
  const { dialogRef, requestClose } = useModalDialog(onClose);
  const fieldId = useId();
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | undefined>(undefined);
  const [isPending, startTransition] = useTransition();

  const matches = confirmation.trim() === organizationSlug;

  function handleDelete() {
    setError(undefined);

    startTransition(async () => {
      const result: MutationResult = await deleteOrganizationAction({
        orgSlug: organizationSlug,
        confirmation,
      });

      if (!result.ok) {
        setError(result.message ?? 'No pudimos eliminar la organización.');
      }
    });
  }

  return (
    <Modal
      dialogRef={dialogRef}
      onRequestClose={requestClose}
      title="Eliminar organización"
      description={`Esta acción borra ${organizationName} para siempre.`}
      icon={<IconTrash className="size-5" stroke={1.75} />}
    >
      <ModalBody>
        {error !== undefined ? <ModalError>{error}</ModalError> : null}

        <p className="text-body-sm text-muted">
          Se eliminarán equipos, tareas, subtareas, comentarios, adjuntos e invitaciones. Escribe{' '}
          <strong className="font-semibold text-primary">{organizationSlug}</strong> para confirmar.
        </p>

        <PrimaryInput
          id={fieldId}
          name="confirmation"
          label="Identificador de la organización"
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
