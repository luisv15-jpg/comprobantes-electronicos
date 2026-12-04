import type { ReactNode } from 'react';
import type { InvoiceDraft } from '../core/schemas';

export interface UndoState {
  readonly draft: InvoiceDraft;
  readonly message: string;
}

/** Aviso tras reemplazar el borrador (ejemplo, vaciar, duplicar) con la opción de volver atrás. */
export function UndoNotice({ undo, onUndo }: { readonly undo: UndoState; readonly onUndo: () => void }): ReactNode {
  return (
    <div className="notice">
      <p>{undo.message}</p>
      <button type="button" className="button button--ghost button--small" onClick={onUndo}>
        Deshacer
      </button>
    </div>
  );
}
