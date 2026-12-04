import { CircleAlert } from 'lucide-react';
import type { ChangeEvent, ReactNode } from 'react';
import { errorId, fieldId, hintId } from '../field-ids';
import { useFormErrors } from './form-context';

interface FieldFrameProps {
  readonly path: string;
  readonly label: string;
  readonly hint?: string | undefined;
  readonly required?: boolean | undefined;
  readonly className?: string | undefined;
  readonly children: (describedBy: string | undefined, invalid: boolean) => ReactNode;
}

export function FieldError({ path, message }: { readonly path: string; readonly message: string }): ReactNode {
  return (
    <p className="field-error" id={errorId(path)}>
      <CircleAlert aria-hidden="true" size={14} strokeWidth={2} />
      <span>{message}</span>
    </p>
  );
}

/** Etiqueta visible, ayuda y error junto al control, enlazados con aria-describedby. */
function FieldFrame({ path, label, hint, required, className, children }: FieldFrameProps): ReactNode {
  const { errorFor } = useFormErrors();
  const error = errorFor(path);
  const describedBy = [hint ? hintId(path) : null, error ? errorId(path) : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className={['field', error ? 'field--invalid' : '', className ?? ''].filter(Boolean).join(' ')}>
      <label className="field-label" htmlFor={fieldId(path)}>
        {label}
        {required ? (
          <span className="field-required" aria-hidden="true">
            {' '}*
          </span>
        ) : null}
      </label>
      {children(describedBy, Boolean(error))}
      {hint ? (
        <p className="field-hint" id={hintId(path)}>
          {hint}
        </p>
      ) : null}
      {error ? <FieldError path={path} message={error} /> : null}
    </div>
  );
}

interface TextFieldProps {
  readonly path: string;
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly hint?: string;
  readonly required?: boolean;
  readonly className?: string;
  readonly type?: 'text' | 'date';
  readonly inputMode?: 'text' | 'numeric' | 'decimal';
  readonly maxLength?: number;
  readonly autoComplete?: string;
  readonly numeric?: boolean;
  readonly disabled?: boolean;
  readonly max?: string;
}

export function TextField(props: TextFieldProps): ReactNode {
  const { touch } = useFormErrors();
  const { path, value, onChange, type = 'text', inputMode, maxLength, autoComplete, numeric, disabled, max } = props;
  return (
    <FieldFrame path={path} label={props.label} hint={props.hint} required={props.required} className={props.className}>
      {(describedBy, invalid) => (
        <input
          id={fieldId(path)}
          className={numeric ? 'input input--numeric' : 'input'}
          type={type}
          value={value}
          inputMode={inputMode}
          maxLength={maxLength}
          autoComplete={autoComplete ?? 'off'}
          spellCheck={false}
          disabled={disabled}
          max={max}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          aria-required={props.required || undefined}
          onChange={(event: ChangeEvent<HTMLInputElement>) => onChange(event.target.value)}
          onBlur={() => touch(path)}
        />
      )}
    </FieldFrame>
  );
}

interface SelectFieldProps<T extends string> {
  readonly path: string;
  readonly label: string;
  readonly value: T;
  readonly options: ReadonlyArray<{ readonly value: T; readonly label: string }>;
  readonly onChange: (value: T) => void;
  readonly hint?: string;
  readonly className?: string;
}

export function SelectField<T extends string>(props: SelectFieldProps<T>): ReactNode {
  const { touch } = useFormErrors();
  const { path, value, options, onChange } = props;
  return (
    <FieldFrame path={path} label={props.label} hint={props.hint} className={props.className}>
      {(describedBy, invalid) => (
        <select
          id={fieldId(path)}
          className="input select"
          value={value}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          onChange={(event) => {
            const selected = options.find((option) => option.value === event.target.value);
            if (selected) onChange(selected.value);
          }}
          onBlur={() => touch(path)}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </FieldFrame>
  );
}
