import { formatDisplayDate } from './dates';
import { customerDisplayName } from './document';
import { identityNumberForDocument } from './identity';
import type { IssuedRecord } from './schemas';

export const SALES_REGISTER_HEADERS = [
  'Fecha de emisión',
  'Tipo',
  'Serie',
  'Número',
  'Tipo doc. cliente',
  'N.° doc. cliente',
  'Cliente',
  'Op. gravadas',
  'Op. exoneradas',
  'Op. inafectas',
  'IGV',
  'ICBPER',
  'Importe total',
  'Moneda',
  'Forma de pago',
] as const;

// BOM para que Excel abra el archivo como UTF-8 y respete las tildes.
const BOM = '﻿';
const LINE_BREAK = '\r\n';

function quote(value: string): string {
  const escaped = value.replace(/"/g, '""');
  return /[",\r\n]/.test(value) ? `"${escaped}"` : escaped;
}

/**
 * Texto libre del usuario: si empieza con =, +, @, tabulador o un - seguido de
 * algo, Excel lo interpreta como fórmula. Se antepone un apóstrofo para
 * neutralizarlo. Un guion solo (cliente sin documento) se deja tal cual.
 */
function freeText(value: string): string {
  return quote(/^([=+@\t\r]|-.)/s.test(value) ? `'${value}` : value);
}

function row(record: IssuedRecord): string {
  const { draft, totals } = record;
  const cells = [
    quote(formatDisplayDate(draft.issueDate)),
    quote(draft.type),
    quote(record.series),
    quote(String(record.number).padStart(8, '0')),
    quote(draft.customer.docType),
    freeText(identityNumberForDocument(draft.customer.docType, draft.customer.docNumber)),
    freeText(customerDisplayName(draft.customer)),
    totals.taxed,
    totals.exempt,
    totals.unaffected,
    totals.igv,
    totals.icbper,
    totals.total,
    'PEN',
    draft.payment.method === 'contado' ? 'Contado' : 'Crédito',
  ];
  return cells.join(',');
}

/**
 * Registro de ventas simplificado: una fila por comprobante, ordenado por
 * fecha y número, con importes en punto decimal como los usa el Perú.
 */
export function salesRegisterCsv(records: readonly IssuedRecord[]): string {
  const ordered = [...records].sort(
    (a, b) => a.draft.issueDate.localeCompare(b.draft.issueDate) || a.id.localeCompare(b.id),
  );
  const lines = [SALES_REGISTER_HEADERS.map(quote).join(','), ...ordered.map(row)];
  return `${BOM}${lines.join(LINE_BREAK)}${LINE_BREAK}`;
}

export function salesRegisterFileName(today: string): string {
  return `registro-ventas-${today}.csv`;
}
