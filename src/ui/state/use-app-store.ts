import { useEffect, useState } from 'react';
import { mergeCounters, mergeHistories } from '../../core/history';
import { issueDocument } from '../../core/issue';
import type { InvoiceDraft, IssuedRecord, Issuer } from '../../core/schemas';
import { normalizeIssuer } from '../../core/validation';
import { loadStoredData, STORAGE_PREFIX, writeJson, type StoredData } from '../../storage/local-store';

export interface AppStore extends StoredData {
  /** Emite el borrador (ya validado). Lanza RangeError si la serie no tiene correlativos. */
  readonly issue: (draft: InvoiceDraft, now: Date) => IssuedRecord;
  readonly saveIssuer: (issuer: Issuer) => void;
  readonly dismissDiscarded: () => void;
}

function firstError(...errors: ReadonlyArray<string | null>): string | null {
  return errors.find((error) => error !== null) ?? null;
}

/**
 * Historial, correlativos y emisor. El estado en memoria manda: si guardar
 * falla, la sesión sigue funcionando y se muestra el motivo.
 */
export function useAppStore(): AppStore {
  const [data, setData] = useState<StoredData>(loadStoredData);

  // Otra pestaña emitió o cambió el emisor: se recarga para no repetir correlativos.
  // Se conservan los avisos de esta pestaña (error de guardado, aviso ya cerrado).
  useEffect(() => {
    const onStorage = (event: StorageEvent): void => {
      if (event.key !== null && !event.key.startsWith(STORAGE_PREFIX)) return;
      const latest = loadStoredData();
      setData((current) => ({
        ...latest,
        discarded: Math.min(current.discarded, latest.discarded),
        storageError: current.storageError ?? latest.storageError,
      }));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const issue = (draft: InvoiceDraft, now: Date): IssuedRecord => {
    // Se relee localStorage justo antes de numerar, por si otra pestaña emitió.
    const latest = loadStoredData();
    const history = mergeHistories(data.history, latest.history);
    const counters = mergeCounters(data.counters, latest.counters);
    const result = issueDocument({ draft, issuer: data.issuer, counters, history, now });

    const nextHistory = [...history, result.record];
    const error = firstError(writeJson('history', nextHistory), writeJson('counters', result.counters));
    setData((current) => ({
      ...current,
      history: nextHistory,
      counters: result.counters,
      storageError: error ?? current.storageError,
    }));
    return result.record;
  };

  const saveIssuer = (issuer: Issuer): void => {
    const normalized = normalizeIssuer(issuer);
    const error = writeJson('issuer', normalized);
    setData((current) => ({ ...current, issuer: normalized, storageError: error ?? current.storageError }));
  };

  const dismissDiscarded = (): void => setData((current) => ({ ...current, discarded: 0 }));

  return { ...data, issue, saveIssuer, dismissDiscarded };
}
