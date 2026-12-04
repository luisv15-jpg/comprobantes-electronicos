import type Big from 'big.js';
import { amountInWords, isWithinWordsLimit } from './amount-in-words';
import { computeLine, computeTotals, type DocumentTotals, type LineAmounts } from './calc';
import type { DocumentType } from './catalogs';
import { parseDecimal, toAmount, ZERO } from './money';
import { documentId } from './numbering';
import type { Customer, InvoiceDraft, Issuer, Item, PaymentMethod, TotalsSnapshot } from './schemas';

export interface ComputedLine {
  readonly item: Item;
  readonly amounts: LineAmounts;
}

export interface ComputedInstallment {
  readonly number: number;
  readonly amount: Big;
  readonly dueDate: string;
}

/** Comprobante con todos los importes calculados: lo consumen el XML y la representación impresa. */
export interface ComputedDocument {
  readonly type: DocumentType;
  readonly series: string;
  readonly number: number;
  readonly id: string;
  readonly issueDate: string;
  readonly issueTime: string;
  readonly issuer: Issuer;
  readonly customer: Customer;
  readonly pricesIncludeIgv: boolean;
  readonly paymentMethod: PaymentMethod;
  readonly installments: readonly ComputedInstallment[];
  readonly lines: readonly ComputedLine[];
  readonly totals: DocumentTotals;
  readonly amountInWords: string;
}

export interface Numbering {
  readonly series: string;
  readonly number: number;
}

/** Nombre que se imprime cuando la boleta no identifica al cliente. */
export const ANONYMOUS_CUSTOMER = 'CLIENTES VARIOS';

export function seriesFor(type: DocumentType, issuer: Issuer): string {
  return type === '01' ? issuer.invoiceSeries : issuer.receiptSeries;
}

/**
 * Mientras el usuario escribe, una cantidad o un precio incompletos cuentan
 * como cero: los totales siguen visibles y el error se muestra junto al campo.
 */
function computeItem(item: Item, pricesIncludeIgv: boolean): ComputedLine {
  const amounts = computeLine(
    {
      quantity: parseDecimal(item.quantity) ?? ZERO,
      unitPrice: parseDecimal(item.unitPrice) ?? ZERO,
      affectation: item.affectation,
      plasticBag: item.plasticBag,
    },
    pricesIncludeIgv,
  );
  return { item, amounts };
}

export function computeDraftLines(draft: InvoiceDraft): ComputedLine[] {
  return draft.items.map((item) => computeItem(item, draft.pricesIncludeIgv));
}

export function computeDraftTotals(draft: InvoiceDraft): DocumentTotals {
  return computeTotals(computeDraftLines(draft).map((line) => line.amounts));
}

export function customerDisplayName(customer: Customer): string {
  const name = customer.name.trim();
  if (name === '' && customer.docType === '0') return ANONYMOUS_CUSTOMER;
  return name;
}

export function computeDocument(
  draft: InvoiceDraft,
  issuer: Issuer,
  numbering: Numbering,
  issueTime: string,
): ComputedDocument {
  const lines = computeDraftLines(draft);
  const totals = computeTotals(lines.map((line) => line.amounts));
  const installments =
    draft.payment.method === 'credito'
      ? draft.payment.installments.map((installment, index) => ({
          number: index + 1,
          amount: parseDecimal(installment.amount) ?? ZERO,
          dueDate: installment.dueDate,
        }))
      : [];

  return {
    type: draft.type,
    series: numbering.series,
    number: numbering.number,
    id: documentId(numbering.series, numbering.number),
    issueDate: draft.issueDate,
    issueTime,
    issuer,
    customer: { ...draft.customer, name: customerDisplayName(draft.customer) },
    pricesIncludeIgv: draft.pricesIncludeIgv,
    paymentMethod: draft.payment.method,
    installments,
    lines,
    totals,
    amountInWords: isWithinWordsLimit(totals.total) ? amountInWords(totals.total) : '',
  };
}

export function totalsSnapshot(totals: DocumentTotals): TotalsSnapshot {
  return {
    taxed: toAmount(totals.taxed),
    exempt: toAmount(totals.exempt),
    unaffected: toAmount(totals.unaffected),
    igv: toAmount(totals.igv),
    icbper: toAmount(totals.icbper),
    total: toAmount(totals.total),
  };
}
