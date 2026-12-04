import { computeDocument, seriesFor, totalsSnapshot, type ComputedDocument } from './document';
import { addDays, daysBetween, isValidIsoDate, timeInLima } from './dates';
import { documentId, nextCorrelative, withUsedCorrelative } from './numbering';
import type { Counters, InvoiceDraft, IssuedRecord, Issuer } from './schemas';

export interface IssueInput {
  readonly draft: InvoiceDraft;
  readonly issuer: Issuer;
  readonly counters: Counters;
  readonly history: readonly IssuedRecord[];
  readonly now: Date;
}

export interface IssueResult {
  readonly record: IssuedRecord;
  readonly counters: Counters;
}

/**
 * Asigna el correlativo y congela el comprobante. El borrador debe llegar ya
 * validado; aquí solo puede fallar si la serie se quedó sin correlativos.
 */
export function issueDocument({ draft, issuer, counters, history, now }: IssueInput): IssueResult {
  const series = seriesFor(draft.type, issuer);
  const number = nextCorrelative(series, counters, history);
  const issueTime = timeInLima(now);
  const computed = computeDocument(draft, issuer, { series, number }, issueTime);

  const record: IssuedRecord = {
    version: 1,
    id: documentId(series, number),
    series,
    number,
    issueTime,
    issuedAt: now.toISOString(),
    issuer: { ...issuer },
    draft: structuredClone(draft),
    totals: totalsSnapshot(computed.totals),
  };
  return { record, counters: withUsedCorrelative(counters, series, number) };
}

/** Recalcula un comprobante emitido a partir de lo guardado, para verlo o regenerar su XML. */
export function computeIssued(record: IssuedRecord): ComputedDocument {
  return computeDocument(record.draft, record.issuer, { series: record.series, number: record.number }, record.issueTime);
}

/**
 * Borrador nuevo a partir de un emitido: mismo cliente, ítems y forma de pago,
 * con fecha de hoy. Los vencimientos se corren los mismos días para conservar
 * los plazos (15 y 30 días siguen siendo 15 y 30 días).
 */
export function duplicateAsDraft(record: IssuedRecord, today: string, makeKey: (prefix: string) => string): InvoiceDraft {
  const { draft } = record;
  const shift = isValidIsoDate(draft.issueDate) && isValidIsoDate(today) ? daysBetween(draft.issueDate, today) : 0;
  return {
    ...draft,
    issueDate: today,
    items: draft.items.map((item) => ({ ...item, key: makeKey('item') })),
    payment: {
      ...draft.payment,
      installments: draft.payment.installments.map((installment) => ({
        ...installment,
        key: makeKey('cuota'),
        dueDate: isValidIsoDate(installment.dueDate) ? addDays(installment.dueDate, shift) : installment.dueDate,
      })),
    },
  };
}
