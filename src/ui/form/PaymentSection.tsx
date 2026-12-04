import Big from 'big.js';
import { CircleCheck, Plus, Trash2 } from 'lucide-react';
import { useRef, type Dispatch, type ReactNode } from 'react';
import { addDays, isValidIsoDate } from '../../core/dates';
import { formatMoney, parseDecimal, sum, toAmount } from '../../core/money';
import { INSTALLMENTS_FIELD, installmentField, splitEvenly } from '../../core/payment';
import type { Installment, InvoiceDraft, PaymentMethod } from '../../core/schemas';
import { fieldId } from '../field-ids';
import { makeKey } from '../keys';
import type { EditorAction } from '../state/editor-reducer';
import { FieldError, TextField } from './Field';
import { useFormErrors } from './form-context';
import { SegmentedRadio } from './SegmentedRadio';

interface PaymentSectionProps {
  readonly draft: InvoiceDraft;
  readonly total: Big;
  readonly dispatch: Dispatch<EditorAction>;
}

const METHOD_OPTIONS: ReadonlyArray<{ value: PaymentMethod; label: string }> = [
  { value: 'contado', label: 'Contado' },
  { value: 'credito', label: 'Crédito' },
];

/** Días entre cuotas que se proponen al agregar una nueva. */
const DEFAULT_TERM_DAYS = 30;

function installmentsTotal(installments: readonly Installment[]): Big {
  return sum(installments.map((installment) => parseDecimal(installment.amount) ?? new Big(0)));
}

function nextDueDate(draft: InvoiceDraft): string {
  const dates = draft.payment.installments.map((installment) => installment.dueDate).filter(isValidIsoDate);
  const base = dates.length > 0 ? (dates.sort().at(-1) ?? draft.issueDate) : draft.issueDate;
  return isValidIsoDate(base) ? addDays(base, DEFAULT_TERM_DAYS) : '';
}

function newInstallment(draft: InvoiceDraft, total: Big): Installment {
  const pending = total.minus(installmentsTotal(draft.payment.installments));
  return { key: makeKey('cuota'), amount: pending.gt(0) ? toAmount(pending) : '', dueDate: nextDueDate(draft) };
}

function InstallmentsStatus({ installments, total }: { readonly installments: readonly Installment[]; readonly total: Big }): ReactNode {
  const assigned = installmentsTotal(installments);
  const matches = assigned.eq(total);
  const gap = total.minus(assigned);
  const gapText = gap.gt(0) ? ` · faltan ${formatMoney(gap)}` : ` · sobran ${formatMoney(gap.abs())}`;
  return (
    <p className={matches ? 'installments-status installments-status--ok' : 'installments-status'}>
      {matches ? <CircleCheck aria-hidden="true" size={16} strokeWidth={2} /> : null}
      <span className="tabular">
        Cuotas: {formatMoney(assigned)} de {formatMoney(total)}
        {matches ? '' : gapText}
      </span>
    </p>
  );
}

export function PaymentSection({ draft, total, dispatch }: PaymentSectionProps): ReactNode {
  const { errorFor } = useFormErrors();
  const { payment } = draft;
  const listError = errorFor(INSTALLMENTS_FIELD);
  const addInstallmentRef = useRef<HTMLButtonElement>(null);

  const splitTotal = (): void => {
    if (payment.installments.length === 0) return;
    const amounts = splitEvenly(total, payment.installments.length).map(toAmount);
    dispatch({ type: 'setInstallmentAmounts', amounts });
  };

  return (
    <section className="form-section" aria-labelledby="sec-pago">
      <h2 id="sec-pago" className="section-title">
        Forma de pago
      </h2>
      <SegmentedRadio
        name="payment-method"
        legend="Forma de pago"
        legendHidden
        value={payment.method}
        options={METHOD_OPTIONS}
        onChange={(value) => dispatch({ type: 'setPaymentMethod', value, firstInstallment: newInstallment(draft, total) })}
      />
      {payment.method === 'credito' ? (
        <div className="installments" id={fieldId(INSTALLMENTS_FIELD)} tabIndex={-1}>
          <div className="installment-list">
            {payment.installments.map((installment, index) => (
              <div key={installment.key} className="installment" role="group" aria-labelledby={`cuota-${installment.key}`}>
                <span className="installment-number" id={`cuota-${installment.key}`}>
                  Cuota {index + 1}
                </span>
                <TextField
                  path={installmentField(installment.key, 'amount')}
                  label="Monto (S/)"
                  required
                  numeric
                  inputMode="decimal"
                  maxLength={15}
                  value={installment.amount}
                  onChange={(amount) => dispatch({ type: 'updateInstallment', key: installment.key, patch: { amount } })}
                />
                <TextField
                  path={installmentField(installment.key, 'dueDate')}
                  label="Vence"
                  type="date"
                  required
                  value={installment.dueDate}
                  onChange={(dueDate) => dispatch({ type: 'updateInstallment', key: installment.key, patch: { dueDate } })}
                />
                <button
                  type="button"
                  className="icon-button installment-remove"
                  aria-label={`Quitar cuota ${index + 1}`}
                  title="Quitar cuota"
                  onClick={() => {
                    dispatch({ type: 'removeInstallment', key: installment.key });
                    // El botón desaparece con la cuota: el foco pasa a "Agregar cuota".
                    addInstallmentRef.current?.focus();
                  }}
                >
                  <Trash2 aria-hidden="true" size={18} strokeWidth={1.75} />
                </button>
              </div>
            ))}
          </div>
          <InstallmentsStatus installments={payment.installments} total={total} />
          {listError ? <FieldError path={INSTALLMENTS_FIELD} message={listError} /> : null}
          <div className="button-row">
            <button
              type="button"
              className="button button--secondary"
              ref={addInstallmentRef}
              onClick={() => dispatch({ type: 'addInstallment', installment: newInstallment(draft, total) })}
            >
              <Plus aria-hidden="true" size={18} strokeWidth={1.75} />
              Agregar cuota
            </button>
            <button
              type="button"
              className="button button--ghost"
              disabled={payment.installments.length === 0}
              onClick={splitTotal}
            >
              Repartir el total en partes iguales
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
