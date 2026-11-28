'use client';

import { IconCheck, IconCopy, IconMailPlus } from '@tabler/icons-react';
import { useActionState, useId, useRef, useState, type FormEvent } from 'react';

import { Button } from '@components/ui/Button';
import { Modal, ModalBody, ModalError, ModalFooter, useModalDialog } from '@components/ui/Modal';
import { PrimaryInput } from '@components/ui/PrimaryInput';

import { createInvitationAction } from '@/actions/createInvitationAction';
import { ROLE_LABELS } from '@/lib/organizations/presentation';
import type { CreateInvitationFieldErrors, CreateInvitationState } from '@/types';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INITIAL_STATE: CreateInvitationState = { status: 'idle' };

const INVITABLE_ROLES: readonly {
  value: 'MEMBER' | 'ADMIN';
  label: string;
  description: string;
}[] = [
  {
    value: 'MEMBER',
    label: 'Miembro',
    description: 'Participa en los equipos asignados y gestiona sus tareas.',
  },
  {
    value: 'ADMIN',
    label: 'Administrador',
    description: 'Crea equipos, invita personas y consulta la actividad.',
  },
];

type InviteMemberModalProps = {
  organizationSlug: string;
  organizationName: string;
  onClose: () => void;
};

export function InviteMemberModal({
  organizationSlug,
  organizationName,
  onClose,
}: InviteMemberModalProps) {
  const emailRef = useRef<HTMLInputElement>(null);
  const formId = useId();

  const emailId = `${formId}-email`;

  const { dialogRef, requestClose } = useModalDialog(onClose);

  const [state, formAction, pending] = useActionState(createInvitationAction, INITIAL_STATE);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'MEMBER' | 'ADMIN'>('MEMBER');
  const [clientErrors, setClientErrors] = useState<CreateInvitationFieldErrors>({});
  const [copied, setCopied] = useState(false);

  const errors: CreateInvitationFieldErrors = { ...state.fieldErrors, ...clientErrors };
  const message = state.status === 'error' ? state.message : undefined;
  const createdInvitation = state.status === 'success' ? state.invitation : undefined;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const nextErrors: CreateInvitationFieldErrors = {};
    const trimmedEmail = email.trim().toLowerCase();

    if (trimmedEmail.length === 0) {
      nextErrors.email = 'El correo electrónico es obligatorio';
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      nextErrors.email = 'Ingresa un correo electrónico válido';
    }

    setClientErrors(nextErrors);

    if (nextErrors.email !== undefined) {
      event.preventDefault();
    }
  }

  async function handleCopyToken(token: string) {
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Modal
      dialogRef={dialogRef}
      onRequestClose={requestClose}
      title={createdInvitation !== undefined ? 'Invitación creada' : 'Invitar persona'}
      description={
        createdInvitation !== undefined
          ? `Comparte el código de acceso con ${createdInvitation.email}.`
          : `Suma a alguien a ${organizationName} con un rol inicial definido.`
      }
      icon={<IconMailPlus className="size-5" stroke={1.75} />}
      size="lg"
      initialFocusRef={emailRef}
    >
      {createdInvitation !== undefined ? (
        <>
          <ModalBody>
            <div className="rounded-lg border border-chip-in-review-border bg-chip-in-review/60 px-4 py-3 text-body-sm text-chip-in-review-text">
              Invitación lista para{' '}
              <strong className="font-semibold">{createdInvitation.email}</strong> como{' '}
              <strong className="font-semibold">{ROLE_LABELS[createdInvitation.role]}</strong>.
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-label-md text-primary">Token de invitación</span>
              <div className="flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-2">
                <code className="min-w-0 flex-1 truncate font-mono text-data-sm text-primary">
                  {createdInvitation.token}
                </code>
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => void handleCopyToken(createdInvitation.token)}
                  className="min-h-9 px-3 text-label-sm"
                >
                  {copied ? (
                    <>
                      <IconCheck aria-hidden="true" className="size-4 text-resolved" stroke={2} />
                      Copiado
                    </>
                  ) : (
                    <>
                      <IconCopy aria-hidden="true" className="size-4" stroke={1.75} />
                      Copiar
                    </>
                  )}
                </Button>
              </div>
              <p className="text-body-sm text-muted">
                La persona invitada podrá aceptar la invitación desde su cuenta con este mismo
                correo. Vence en 7 días.
              </p>
            </div>
          </ModalBody>

          <ModalFooter>
            <Button onClick={requestClose}>Listo</Button>
          </ModalFooter>
        </>
      ) : (
        <form action={formAction} onSubmit={handleSubmit} className="flex flex-col">
          <input type="hidden" name="orgSlug" value={organizationSlug} />

          <ModalBody>
            {message !== undefined ? <ModalError>{message}</ModalError> : null}

            <PrimaryInput
              ref={emailRef}
              id={emailId}
              name="email"
              type="email"
              label="Correo electrónico"
              placeholder="persona@empresa.com"
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setClientErrors((current) => ({ ...current, email: undefined }));
              }}
              error={errors.email}
            />

            <fieldset className="flex flex-col gap-2">
              <legend className="text-label-lg text-primary">Rol en la organización</legend>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {INVITABLE_ROLES.map((option) => {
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
              Crear invitación
            </Button>
          </ModalFooter>
        </form>
      )}
    </Modal>
  );
}
