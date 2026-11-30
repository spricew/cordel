import type { ComponentProps, ReactNode } from 'react';

/**
 * Select base de Cordel. Mantiene el mismo contrato que PrimaryInput:
 * label, error, hint y atributos ARIA derivados del estado.
 */
export type PrimarySelectProps = ComponentProps<'select'> & {
  error?: string;
  hint?: string;
} & ({ label: ReactNode; id: string } | { label?: undefined; error?: never; hint?: never });

export function PrimarySelect({
  label,
  error,
  hint,
  id,
  className = '',
  'aria-describedby': ariaDescribedBy,
  'aria-invalid': ariaInvalid,
  children,
  ...props
}: PrimarySelectProps) {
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
      <select
        id={id}
        {...props}
        aria-invalid={error !== undefined ? true : ariaInvalid}
        aria-describedby={describedBy}
        className={`w-full rounded-md border border-input-border bg-panel px-3.5 py-2.5 text-body-md text-on-surface outline-none transition-colors focus-visible:border-action/70 aria-invalid:border-error disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
      >
        {children}
      </select>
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
