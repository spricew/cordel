import type { ComponentProps, ReactNode } from 'react';

/**
 * Hereda todas las props nativas de <input> (type, name, value, onChange,
 * required, autoComplete, ref, aria-*, ...) para no redeclarar nada a mano.
 *
 * Si se pasa `label`, `id` es obligatorio: el <label> se asocia mediante htmlFor.
 * `labelAction` se renderiza al final de la fila del label (por ejemplo, un
 * enlace de "¿Olvidaste tu contraseña?"); requiere `label`.
 *
 * `error` y `hint` se renderizan debajo del input. El error tiene prioridad
 * sobre el hint y el input recibe `aria-invalid` y `aria-describedby`
 * automaticamente cuando hay un mensaje.
 */
export type PrimaryInputProps = ComponentProps<'input'> & {
  error?: string;
  hint?: string;
} & (
    | { label: ReactNode; labelAction?: ReactNode; id: string }
    | { label?: undefined; labelAction?: never; error?: never; hint?: never }
  );

/**
 * Input de texto base de Cordel, con label y mensaje opcionales.
 *
 * Agrupa label, input y mensaje en una columna, así que el contenedor solo
 * controla la separación entre campos.
 *
 * Nota sobre estilos: `className` se concatena al final, pero en Tailwind el
 * orden del atributo no resuelve conflictos; gana la regla que aparezca después
 * en el CSS compilado. Úsalo para estilos adicionales, no para sobrescribir los base.
 */
export function PrimaryInput({
  label,
  labelAction,
  error,
  hint,
  id,
  className = '',
  'aria-describedby': ariaDescribedBy,
  'aria-invalid': ariaInvalid,
  ...props
}: PrimaryInputProps) {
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
        <div className="flex items-baseline justify-between gap-x-space-sm">
          <label htmlFor={id} className="text-label-lg">
            {label}
          </label>
          {labelAction}
        </div>
      )}
      <input
        id={id}
        {...props}
        aria-invalid={error !== undefined ? true : ariaInvalid}
        aria-describedby={describedBy}
        className={`w-full px-3.5 py-2.5 mb-space-xs rounded-full border border-input-border bg-panel text-on-surface 
          transition-colors focus-visible:border-action/70 aria-invalid:border-error 
          disabled:cursor-not-allowed disabled:opacity-60 outline-none ${className}`}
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
