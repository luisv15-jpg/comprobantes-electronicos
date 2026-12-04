import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { Issuer } from '../core/schemas';
import { issuesByField, validateIssuer } from '../core/validation';
import { DEFAULT_ISSUER } from '../core/sample';
import { focusField } from './field-ids';
import { TextField } from './form/Field';
import { FormErrorsContext, type FormErrors } from './form/form-context';

interface IssuerDialogProps {
  readonly issuer: Issuer;
  readonly onSave: (issuer: Issuer) => void;
  readonly onClose: () => void;
}

type IssuerField = keyof Issuer;

interface FieldSpec {
  readonly field: IssuerField;
  readonly label: string;
  readonly maxLength: number;
  readonly className?: string;
  readonly hint?: string;
  readonly numeric?: boolean;
  readonly upper?: boolean;
}

const FIELDS: readonly FieldSpec[] = [
  { field: 'ruc', label: 'RUC', maxLength: 11, numeric: true, hint: '20000000001 es el RUC de pruebas.' },
  { field: 'legalName', label: 'Razón social', maxLength: 200, className: 'span-2' },
  { field: 'tradeName', label: 'Nombre comercial', maxLength: 200, className: 'span-2' },
  { field: 'address', label: 'Dirección fiscal', maxLength: 200, className: 'span-2' },
  { field: 'district', label: 'Distrito', maxLength: 60 },
  { field: 'province', label: 'Provincia', maxLength: 60 },
  { field: 'department', label: 'Departamento', maxLength: 60 },
  { field: 'ubigeo', label: 'Ubigeo', maxLength: 6, numeric: true },
  { field: 'invoiceSeries', label: 'Serie de facturas', maxLength: 4, upper: true },
  { field: 'receiptSeries', label: 'Serie de boletas', maxLength: 4, upper: true },
];

const OPTIONAL: ReadonlySet<IssuerField> = new Set<IssuerField>(['tradeName']);

/** Diálogo modal nativo: el navegador maneja el foco atrapado y la tecla Escape. */
export function IssuerDialog({ issuer, onSave, onClose }: IssuerDialogProps): ReactNode {
  const ref = useRef<HTMLDialogElement>(null);
  const [form, setForm] = useState<Issuer>(issuer);
  const [touched, setTouched] = useState<Readonly<Record<string, true>>>({});
  const [showAll, setShowAll] = useState(false);
  const issues = useMemo(() => validateIssuer(form), [form]);
  const issueMap = useMemo(() => issuesByField(issues), [issues]);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const errors: FormErrors = useMemo(
    () => ({
      errorFor: (path) => (showAll || touched[path] ? issueMap[path] : undefined),
      touch: (path) => setTouched((current) => ({ ...current, [path]: true })),
    }),
    [showAll, touched, issueMap],
  );

  const submit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const [first] = issues;
    if (first) {
      setShowAll(true);
      // Pocos campos: sin resumen, el foco va directo al primero con error.
      window.requestAnimationFrame(() => focusField(first.field));
      return;
    }
    onSave(form);
    ref.current?.close();
  };

  return (
    <dialog ref={ref} className="dialog" aria-labelledby="issuer-title" onClose={onClose}>
      <form className="dialog-body" onSubmit={submit} noValidate>
        <h2 id="issuer-title" className="dialog-title">
          Datos del emisor
        </h2>
        <p className="dialog-text">
          Se usan en los próximos comprobantes. Los ya emitidos conservan los datos con que se emitieron.
        </p>
        <FormErrorsContext.Provider value={errors}>
          <div className="grid grid--issuer">
            {FIELDS.map((spec) => (
              <TextField
                key={spec.field}
                path={`issuer.${spec.field}`}
                label={spec.label}
                required={!OPTIONAL.has(spec.field)}
                maxLength={spec.maxLength}
                inputMode={spec.numeric ? 'numeric' : 'text'}
                className={spec.className ?? ''}
                hint={spec.hint ?? ''}
                value={form[spec.field]}
                onChange={(value) => setForm({ ...form, [spec.field]: spec.upper ? value.toUpperCase() : value })}
              />
            ))}
          </div>
        </FormErrorsContext.Provider>
        <div className="dialog-actions">
          <button type="button" className="button button--ghost" onClick={() => setForm(DEFAULT_ISSUER)}>
            Restablecer emisor de ejemplo
          </button>
          <span className="dialog-actions-spacer" />
          <button type="button" className="button button--secondary" onClick={() => ref.current?.close()}>
            Cancelar
          </button>
          <button type="submit" className="button button--primary">
            Guardar datos del emisor
          </button>
        </div>
      </form>
    </dialog>
  );
}
