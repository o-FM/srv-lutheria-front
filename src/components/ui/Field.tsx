import React, { useId } from 'react';

/**
 * Classes do controle: 16px (sem zoom no iOS), 48px de altura, borda ≥ 3:1
 * (`line-strong`) e placeholder legível (`ink-muted`).
 */
export const FIELD_CONTROL_CLASS =
  'w-full min-h-target px-3 py-2 text-base bg-canvas text-ink border border-line-strong rounded-xl ' +
  'placeholder:text-ink-muted focus:outline-none focus:border-accent ' +
  'aria-[invalid=true]:border-rose-600 disabled:opacity-60';

export interface FieldControlProps {
  id: string;
  'aria-invalid': boolean | undefined;
  'aria-describedby': string | undefined;
  className: string;
}

export interface FieldProps {
  label: React.ReactNode;
  /** Mensagem de erro do campo (anunciada com `role="alert"`). */
  error?: string | null;
  hint?: React.ReactNode;
  /** Ação ao lado do label (ex.: botão de ditado por voz). */
  labelAction?: React.ReactNode;
  /** Mostra o asterisco; o `required` do controle continua sendo do chamador. */
  required?: boolean;
  className?: string;
  /** Recebe id, aria-* e classes para ligar ao `<label>` e às mensagens. */
  children: (control: FieldControlProps) => React.ReactNode;
}

/** Label + controle + dica/erro, ligados por `useId`. */
export const Field: React.FC<FieldProps> = ({
  label,
  error,
  hint,
  labelAction,
  required = false,
  className = '',
  children,
}) => {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  const labelEl = (
    <label htmlFor={id} className="block text-xs font-bold uppercase tracking-wide text-ink-muted">
      {label}
      {required && (
        <span aria-hidden="true" className="text-rose-700 dark:text-rose-400">
          {' '}
          *
        </span>
      )}
    </label>
  );

  return (
    <div className={className}>
      {labelAction ? (
        <div className="mb-1 flex items-center justify-between gap-2">
          {labelEl}
          {labelAction}
        </div>
      ) : (
        <div className="mb-1">{labelEl}</div>
      )}
      {children({
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': describedBy,
        className: FIELD_CONTROL_CLASS,
      })}
      {hint && (
        <p id={hintId} className="mt-1 text-xs text-ink-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="mt-1 text-xs font-semibold text-rose-700 dark:text-rose-400">
          {error}
        </p>
      )}
    </div>
  );
};

type FieldShellProps = Omit<FieldProps, 'children'>;

export type TextFieldProps = FieldShellProps &
  Omit<React.InputHTMLAttributes<HTMLInputElement>, 'className' | 'id'> & {
    inputClassName?: string;
  };

/** Atalho para `<input>` dentro de `Field`. */
export const TextField: React.FC<TextFieldProps> = ({
  label,
  error,
  hint,
  labelAction,
  className,
  inputClassName = '',
  required,
  ...inputProps
}) => (
  <Field
    label={label}
    error={error}
    hint={hint}
    labelAction={labelAction}
    required={required}
    className={className}
  >
    {(control) => (
      <input
        {...inputProps}
        {...control}
        required={required}
        className={`${control.className} ${inputClassName}`}
      />
    )}
  </Field>
);

export type SelectFieldProps = FieldShellProps &
  Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'className' | 'id'>;

/** Atalho para `<select>` dentro de `Field`. */
export const SelectField: React.FC<SelectFieldProps> = ({
  label,
  error,
  hint,
  labelAction,
  className,
  required,
  children,
  ...selectProps
}) => (
  <Field
    label={label}
    error={error}
    hint={hint}
    labelAction={labelAction}
    required={required}
    className={className}
  >
    {(control) => (
      <select {...selectProps} {...control} required={required}>
        {children}
      </select>
    )}
  </Field>
);

export type TextAreaFieldProps = FieldShellProps &
  Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'className' | 'id'>;

/** Atalho para `<textarea>` dentro de `Field`. */
export const TextAreaField: React.FC<TextAreaFieldProps> = ({
  label,
  error,
  hint,
  labelAction,
  className,
  required,
  ...areaProps
}) => (
  <Field
    label={label}
    error={error}
    hint={hint}
    labelAction={labelAction}
    required={required}
    className={className}
  >
    {(control) => <textarea {...areaProps} {...control} required={required} />}
  </Field>
);
