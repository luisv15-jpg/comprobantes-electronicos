import type { DocumentType } from './catalogs';
import { countersSchema, issuedRecordSchema, issuerSchema, type Counters, type IssuedRecord, type Issuer } from './schemas';

export interface ParsedHistory {
  readonly records: readonly IssuedRecord[];
  /** Registros que no pasaron la validación y se dejaron fuera. */
  readonly discarded: number;
}

/**
 * Valida lo que se leyó de localStorage. Un registro dañado no tumba todo el
 * historial: se descarta ese registro y se informa cuántos se omitieron.
 */
export function parseHistory(raw: unknown): ParsedHistory {
  if (raw === null || raw === undefined) return { records: [], discarded: 0 };
  if (!Array.isArray(raw)) return { records: [], discarded: 1 };

  const seen = new Set<string>();
  const records: IssuedRecord[] = [];
  let discarded = 0;
  for (const entry of raw) {
    const parsed = issuedRecordSchema.safeParse(entry);
    if (!parsed.success || seen.has(parsed.data.id)) {
      discarded += 1;
      continue;
    }
    seen.add(parsed.data.id);
    records.push(parsed.data);
  }
  return { records, discarded };
}

/** Contadores guardados; si no son válidos se parte de cero y el historial manda. */
export function parseCounters(raw: unknown): Counters | null {
  const parsed = countersSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export function parseIssuer(raw: unknown): Issuer | null {
  const parsed = issuerSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

export type TypeFilter = 'todos' | DocumentType;

export interface HistoryFilter {
  readonly type: TypeFilter;
  /** AAAA-MM-DD o vacío. */
  readonly from: string;
  readonly to: string;
}

export const EMPTY_FILTER: HistoryFilter = { type: 'todos', from: '', to: '' };

export function isFilterActive(filter: HistoryFilter): boolean {
  return filter.type !== 'todos' || filter.from !== '' || filter.to !== '';
}

/** Filtra por tipo y rango de fechas de emisión (ambos extremos incluidos). */
export function filterRecords(records: readonly IssuedRecord[], filter: HistoryFilter): IssuedRecord[] {
  return records.filter((record) => {
    const date = record.draft.issueDate;
    if (filter.type !== 'todos' && record.draft.type !== filter.type) return false;
    if (filter.from !== '' && date < filter.from) return false;
    if (filter.to !== '' && date > filter.to) return false;
    return true;
  });
}

/** Más recientes primero: por fecha de emisión y, a igual fecha, por momento de emisión. */
export function sortNewestFirst(records: readonly IssuedRecord[]): IssuedRecord[] {
  return [...records].sort((a, b) => {
    const byDate = b.draft.issueDate.localeCompare(a.draft.issueDate);
    return byDate !== 0 ? byDate : b.issuedAt.localeCompare(a.issuedAt);
  });
}

/**
 * Une el historial en memoria con el que hay en localStorage (otra pestaña
 * pudo emitir mientras tanto). Si un ID aparece en ambos, gana el guardado.
 */
export function mergeHistories(current: readonly IssuedRecord[], stored: readonly IssuedRecord[]): IssuedRecord[] {
  const storedIds = new Set(stored.map((record) => record.id));
  return [...stored, ...current.filter((record) => !storedIds.has(record.id))];
}

/** El correlativo más alto por serie entre ambas fuentes. */
export function mergeCounters(current: Counters, stored: Counters): Counters {
  const merged: Counters = { ...current };
  for (const [series, last] of Object.entries(stored)) {
    merged[series] = Math.max(merged[series] ?? 0, last);
  }
  return merged;
}
