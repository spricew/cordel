'use client';

import { IconMailCheck } from '@tabler/icons-react';
import { useRef } from 'react';

import { Modal, useModalDialog } from '@components/ui/Modal';

import { AcceptInvitationForm } from './AcceptInvitationForm';

type AcceptInvitationModalProps = {
  onClose: () => void;
};

export function AcceptInvitationModal({ onClose }: AcceptInvitationModalProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { dialogRef, requestClose } = useModalDialog(onClose);

  return (
    <Modal
      dialogRef={dialogRef}
      onRequestClose={requestClose}
      title="Aceptar invitación"
      description="Ingresa el código que recibiste para sumarte a una organización."
      icon={<IconMailCheck className="size-5" stroke={1.75} />}
      initialFocusRef={inputRef}
    >
      <AcceptInvitationForm inputRef={inputRef} onCancel={requestClose} layout="modal" />
    </Modal>
  );
}
