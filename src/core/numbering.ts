import type { DocumentType } from './catalogs';
import type { Counters } from './schemas';

/** El correlativo admite hasta 8 dígitos. */
export const MAX_CORRELATIVE = 99_999_999;

const SERIES_PREFIX: Readonly<Record<DocumentType, string>> = { '01': 'F', '03': 'B' };

export function formatCorrelative(number: number): string {
  if (!Number.isInteger(number) || number < 1 || number > MAX_CORRELATIVE) {
    throw new RangeError(`Correlativo fuera de rango: ${number}`);
  }
  return String(number).padStart(8, '0');
}

/** F001-00000123 */
export function documentId(series: string, number: number): string {
  return `${series}-${formatCorrelative(number)}`;
}

/** 20000000001-01-F001-00000123.xml */
export function xmlFileName(ruc: string, type: DocumentType, series: string, number: number): string {
  return `${ruc}-${type}-${series}-${formatCorrelative(number)}.xml`;
}

/** La serie de factura empieza con F y la de boleta con B, más 3 letras o números. */
export function validateSeries(type: DocumentType, series: string): string | null {
  const prefix = SERIES_PREFIX[type];
  if (!new RegExp(`^${prefix}[A-Z0-9]{3}$`).test(series)) {
    return `La serie lleva 4 caracteres y empieza con ${prefix} (por ejemplo, ${prefix}001).`;
  }
  return null;
}

export interface NumberedDocument {
  readonly series: string;
  readonly number: number;
}

/**
 * Siguiente correlativo de la serie. Toma el mayor entre el contador guardado
 * y lo que haya en el historial: si alguien borra el contador, no se repiten
 * números ya emitidos.
 */
export function nextCorrelative(series: string, counters: Counters, issued: readonly NumberedDocument[]): number {
  const lastInHistory = issued
    .filter((doc) => doc.series === series)
    .reduce((max, doc) => Math.max(max, doc.number), 0);
  const last = Math.max(counters[series] ?? 0, lastInHistory);
  if (last >= MAX_CORRELATIVE) {
    throw new RangeError(`La serie ${series} llegó a su último correlativo; configura una serie nueva.`);
  }
  return last + 1;
}

/** Contadores con el correlativo recién usado, sin modificar el objeto original. */
export function withUsedCorrelative(counters: Counters, series: string, number: number): Counters {
  return { ...counters, [series]: Math.max(counters[series] ?? 0, number) };
}
