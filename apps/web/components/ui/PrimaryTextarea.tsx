import type { ComponentProps, ReactNode } from 'react';

/**
 * Textarea base de Cordel. Comparte el contrato visual de PrimaryInput:
 * label asociado por id, mensaje de error o ayuda y estado inválido.
 */
export type PrimaryTextareaProps = ComponentProps<'textarea'> & {
  error?: string;
  hint?: string;
} & ({ label: ReactNode; id: string } | { label?: undefined; error?: never; hint?: never });

export function PrimaryTextarea({
  label,
  error,
  hint,
  id,
  className = '',
  'aria-describedby': ariaDescribedBy,
  'aria-invalid': ariaInvalid,
  ...props
}: PrimaryTextareaProps) {
  const message = error ?? hint;
  const messageId =
    message !== undefined && id !== undefined
      ? `${id}-${error !== undefined ? 'error' : 'hint'}`
      : undefined;
  const describedBy =
    [ariaDescribedBy, messageId].filter((value) => value !== undefined && value !== '').join(' ') ||
    undefined;

  return (
    <div className="flex flex-col gap-1.5">
      {label != null && (
        <label htmlFor={id} className="text-label-lg">
          {label}
        </label>
      )}
      <textarea
        id={id}
        {...props}
        aria-invalid={error !== undefined ? true : ariaInvalid}
        aria-describedby={describedBy}
        className={`min-h-24 w-full resize-y rounded-md border border-input-border bg-panel px-3.5 py-2.5 text-body-md text-on-surface outline-none transition-colors focus-visible:border-action/70 aria-invalid:border-error disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
      />
      {message !== undefined ? (
        <p
          id={messageId}
          className={error !== undefined ? 'text-body-sm text-error' : 'text-body-sm text-muted'}
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}
