import { parseCounters, parseHistory, parseIssuer } from '../core/history';
import { DEFAULT_COUNTERS, DEFAULT_ISSUER } from '../core/sample';
import type { Counters, IssuedRecord, Issuer } from '../core/schemas';

export const STORAGE_PREFIX = 'comprobantes-demo.';

const KEYS = {
  history: `${STORAGE_PREFIX}historial.v1`,
  counters: `${STORAGE_PREFIX}correlativos.v1`,
  issuer: `${STORAGE_PREFIX}emisor.v1`,
} as const;

/** Copia del historial tal como estaba cuando se encontraron registros dañados. */
export const HISTORY_BACKUP_KEY = `${STORAGE_PREFIX}historial.v1.respaldo`;

export interface StoredData {
  readonly history: readonly IssuedRecord[];
  readonly counters: Counters;
  readonly issuer: Issuer;
  /** Registros del historial que no se pudieron leer. */
  readonly discarded: number;
  /** Mensaje si el navegador no deja usar localStorage. */
  readonly storageError: string | null;
}

const UNAVAILABLE =
  'Este navegador no permite guardar datos locales (modo privado o permisos). El historial se perderá al cerrar la pestaña.';
const QUOTA_EXCEEDED =
  'No hay espacio para guardar más comprobantes en este navegador. Exporta el registro de ventas y libera espacio borrando los datos del sitio en la configuración del navegador.';

type ReadResult =
  | { readonly ok: true; readonly raw: string | null; readonly value: unknown }
  | { readonly ok: false; readonly raw: string | null; readonly reason: 'storage' | 'json' };

function readJson(key: string): ReadResult {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    return { ok: false, raw: null, reason: 'storage' };
  }
  if (raw === null) return { ok: true, raw, value: null };
  try {
    return { ok: true, raw, value: JSON.parse(raw) as unknown };
  } catch {
    return { ok: false, raw, reason: 'json' };
  }
}

function isQuotaError(error: unknown): boolean {
  // Chrome y Safari usan el nombre estándar; Firefox antiguo, NS_ERROR_DOM_QUOTA_REACHED (1014).
  return error instanceof DOMException && (error.name === 'QuotaExceededError' || error.code === 22 || error.code === 1014);
}

/** Devuelve un mensaje de error o null si se guardó. */
export function writeJson(key: keyof typeof KEYS, value: unknown): string | null {
  try {
    window.localStorage.setItem(KEYS[key], JSON.stringify(value));
    return null;
  } catch (error) {
    return isQuotaError(error) ? QUOTA_EXCEEDED : UNAVAILABLE;
  }
}

/**
 * Antes de que la próxima emisión reescriba el historial sin los registros
 * dañados, se guarda el valor original una sola vez para poder revisarlo.
 */
function backupDamagedHistory(raw: string | null): void {
  if (raw === null) return;
  try {
    if (window.localStorage.getItem(HISTORY_BACKUP_KEY) === null) window.localStorage.setItem(HISTORY_BACKUP_KEY, raw);
  } catch {
    // Si tampoco se puede escribir el respaldo, el aviso de registros omitidos sigue visible.
  }
}

export function loadStoredData(): StoredData {
  const historyRead = readJson(KEYS.history);
  const countersRead = readJson(KEYS.counters);
  const issuerRead = readJson(KEYS.issuer);

  const storageBlocked = [historyRead, countersRead, issuerRead].some((read) => !read.ok && read.reason === 'storage');
  const history = historyRead.ok ? parseHistory(historyRead.value) : { records: [], discarded: storageBlocked ? 0 : 1 };
  if (history.discarded > 0) backupDamagedHistory(historyRead.raw);
  const counters = (countersRead.ok ? parseCounters(countersRead.value) : null) ?? DEFAULT_COUNTERS;
  const issuer = (issuerRead.ok ? parseIssuer(issuerRead.value) : null) ?? DEFAULT_ISSUER;

  return {
    history: history.records,
    counters,
    issuer,
    discarded: history.discarded,
    storageError: storageBlocked ? UNAVAILABLE : null,
  };
}
