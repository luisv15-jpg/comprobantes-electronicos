import Big from 'big.js';
import { formatDisplayDate, isValidIsoDate } from './dates';
import { decimalPlaces, formatMoney, parseDecimal, round2, sum } from './money';
import type { Installment } from './schemas';
import type { ValidationIssue } from './validation-types';

export const installmentField = (key: string, field: 'amount' | 'dueDate'): string => `installments.${key}.${field}`;
export const INSTALLMENTS_FIELD = 'payment.installments';

function amountError(raw: string): string | null {
  const amount = parseDecimal(raw);
  if (raw.trim() === '') return 'Escribe el monto de la cuota.';
  if (amount === null) return 'Escribe un monto válido, por ejemplo 350.00.';
  if (amount.lte(0)) return 'El monto debe ser mayor que cero.';
  if (decimalPlaces(amount) > 2) return 'Usa hasta 2 decimales.';
  return null;
}

function dueDateError(dueDate: string, issueDate: string): string | null {
  if (!isValidIsoDate(dueDate)) return 'Elige la fecha de vencimiento.';
  // Las fechas AAAA-MM-DD se comparan bien como texto.
  if (dueDate <= issueDate) {
    return `El vencimiento debe ser posterior a la emisión (${formatDisplayDate(issueDate)}).`;
  }
  return null;
}

/**
 * Reglas de la venta al crédito: al menos una cuota, montos positivos con
 * 2 decimales, vencimientos posteriores a la emisión y suma igual al total.
 */
export function validateInstallments(
  installments: readonly Installment[],
  total: Big,
  issueDate: string,
): ValidationIssue[] {
  if (installments.length === 0) {
    return [{ field: INSTALLMENTS_FIELD, message: 'Agrega al menos una cuota para la venta al crédito.' }];
  }

  const issues: ValidationIssue[] = [];
  for (const installment of installments) {
    const amount = amountError(installment.amount);
    if (amount) issues.push({ field: installmentField(installment.key, 'amount'), message: amount });
    const due = dueDateError(installment.dueDate, issueDate);
    if (due) issues.push({ field: installmentField(installment.key, 'dueDate'), message: due });
  }
  if (issues.length > 0) return issues;

  const amounts = installments.map((installment) => parseDecimal(installment.amount) ?? new Big(0));
  const installmentsTotal = sum(amounts);
  if (!installmentsTotal.eq(total)) {
    const difference = total.minus(installmentsTotal).abs();
    return [
      {
        field: INSTALLMENTS_FIELD,
        message: `Las cuotas suman ${formatMoney(installmentsTotal)} y el total es ${formatMoney(total)}; ajusta ${formatMoney(difference)}.`,
      },
    ];
  }
  return [];
}

/**
 * Reparte el total en cuotas iguales a 2 decimales. Los céntimos que sobran
 * van a la última cuota para que la suma cuadre exacto: 100 / 3 = 33.33,
 * 33.33 y 33.34.
 */
export function splitEvenly(total: Big, count: number): Big[] {
  if (!Number.isInteger(count) || count < 1) throw new RangeError('Se necesita al menos una cuota');
  // Redondeo hacia abajo (modo 0) para que el residuo nunca sea negativo.
  const share = total.div(count).round(2, 0);
  const shares = Array.from({ length: count - 1 }, () => share);
  const last = round2(total.minus(share.times(count - 1)));
  return [...shares, last];
}
