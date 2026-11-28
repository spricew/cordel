'use client';

import { IconX } from '@tabler/icons-react';
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from 'react';

export type ModalSize = 'md' | 'lg';

const SIZE_CLASSES: Record<ModalSize, string> = {
  md: 'w-[min(30rem,calc(100vw-2rem))]',
  lg: 'w-[min(31rem,calc(100vw-2rem))]',
};

export type ModalDialogControls = {
  dialogRef: RefObject<HTMLDialogElement | null>;
  requestClose: () => void;
};

/**
 * Controla el ciclo de vida del <dialog>: cierra el elemento antes de avisar
 * al padre para que el navegador restaure el foco al control que lo abrio.
 */
export function useModalDialog(onClose: () => void): ModalDialogControls {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const requestClose = useCallback(() => {
    if (dialogRef.current?.open === true) {
      dialogRef.current.close();
    }
    onClose();
  }, [onClose]);

  return { dialogRef, requestClose };
}

type ModalProps = {
  dialogRef: RefObject<HTMLDialogElement | null>;
  onRequestClose: () => void;
  title: string;
  description: string;
  icon: ReactNode;
  size?: ModalSize;
  initialFocusRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
};

/**
 * Shell de dialogo modal compartido. El header queda fuera del <form> para que
 * el cierre por boton, Escape o backdrop funcione igual en cualquier flujo.
 */
export function Modal({
  dialogRef,
  onRequestClose,
  title,
  description,
  icon,
  size = 'md',
  initialFocusRef,
  children,
}: ModalProps) {
  const headingId = useId();
  const titleId = `${headingId}-title`;
  const descriptionId = `${headingId}-description`;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null || dialog.open) return;

    dialog.showModal();
    initialFocusRef?.current?.focus();
  }, [dialogRef, initialFocusRef]);

  function handleBackdropClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) {
      onRequestClose();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        onRequestClose();
      }}
      onClick={handleBackdropClick}
      className={[
        'm-auto max-h-[calc(100dvh-2rem)] overflow-y-auto',
        SIZE_CLASSES[size],
        'rounded-xl border border-border bg-panel p-0 text-on-surface shadow-level-3',
        'backdrop:bg-primary/35 backdrop:backdrop-blur-[2px]',
      ].join(' ')}
    >
      <header className="flex items-start gap-3 border-b border-border-subtle px-6 py-5">
        <span
          aria-hidden="true"
          className="grid size-10 shrink-0 place-items-center rounded-md bg-secondary-container/60 text-secondary"
        >
          {icon}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 id={titleId} className="text-headline-sm text-primary">
            {title}
          </h2>
          <p id={descriptionId} className="text-body-sm text-muted">
            {description}
          </p>
        </div>
        <button
          type="button"
          onClick={onRequestClose}
          aria-label="Cerrar"
          className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-muted transition-colors hover:bg-hover-muted hover:text-action focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
        >
          <IconX aria-hidden="true" className="size-4.5" stroke={2} />
        </button>
      </header>
      {children}
    </dialog>
  );
}

type ModalBodyProps = {
  children: ReactNode;
  className?: string;
};

export function ModalBody({ children, className }: ModalBodyProps) {
  return (
    <div className={['flex flex-col gap-4 px-6 py-5', className].filter(Boolean).join(' ')}>
      {children}
    </div>
  );
}

type ModalFooterProps = {
  children: ReactNode;
};

export function ModalFooter({ children }: ModalFooterProps) {
  return (
    <footer className="flex flex-col-reverse gap-2 border-t border-border-subtle bg-surface-container-low/40 px-6 py-4 sm:flex-row sm:justify-end">
      {children}
    </footer>
  );
}

type ModalErrorProps = {
  children: ReactNode;
};

export function ModalError({ children }: ModalErrorProps) {
  return (
    <p
      role="alert"
      className="rounded-md border border-error/20 bg-error-container/60 px-3 py-2 text-body-sm text-on-error-container"
    >
      {children}
    </p>
  );
}
