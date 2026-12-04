import { useCallback, useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import { DOCUMENT_TYPES } from '../core/catalogs';
import { todayInLima } from '../core/dates';
import { duplicateAsDraft } from '../core/issue';
import { blankDraft, sampleDraft } from '../core/sample';
import type { InvoiceDraft, IssuedRecord } from '../core/schemas';
import { AppHeader } from './AppHeader';
import { EditorView } from './EditorView';
import { HistoryView } from './history/HistoryView';
import { IssuedView } from './history/IssuedView';
import { hashRequestsTicket, type Route } from './hooks/route';
import { useHashRoute } from './hooks/useHashRoute';
import { useMediaQuery } from './hooks/useMediaQuery';
import { IssuerDialog } from './IssuerDialog';
import { makeKey } from './keys';
import type { PrintFormat } from './preview/PrintedDocument';
import { editorReducer, initialEditorState } from './state/editor-reducer';
import { useAppStore } from './state/use-app-store';
import type { UndoState } from './UndoNotice';
import { HISTORY_BACKUP_KEY } from '../storage/local-store';
import type { EditorAction } from './state/editor-reducer';

/** Desde este ancho, formulario y vista previa van lado a lado. */
const DESKTOP_QUERY = '(min-width: 1000px)';

function initialFormat(): PrintFormat {
  if (hashRequestsTicket(window.location.hash)) return 'ticket';
  // En el celular el ticket se lee a tamaño real; el A4 aparecería muy reducido.
  return window.matchMedia(DESKTOP_QUERY).matches ? 'a4' : 'ticket';
}

function Notices({ discarded, storageError, onDismiss }: { discarded: number; storageError: string | null; onDismiss: () => void }): ReactNode {
  if (discarded === 0 && !storageError) return null;
  return (
    <div className="app-notices no-print">
      {storageError ? (
        <p className="notice notice--warning" role="alert">
          {storageError}
        </p>
      ) : null}
      {discarded > 0 ? (
        <div className="notice notice--warning" role="status">
          <p>
            Se omitieron {discarded} {discarded === 1 ? 'registro' : 'registros'} del historial guardado porque no tienen el formato
            esperado. El valor original quedó copiado en localStorage, en la clave {HISTORY_BACKUP_KEY}.
          </p>
          <button type="button" className="button button--ghost button--small" onClick={onDismiss}>
            Entendido
          </button>
        </div>
      ) : null}
    </div>
  );
}

function focusMain(): void {
  document.getElementById('contenido')?.focus({ preventScroll: true });
}

const APP_TITLE = 'Emisor de comprobantes (demo)';

function routeTitle(route: Route, history: readonly IssuedRecord[]): string {
  if (route.view === 'historial') return `Historial · ${APP_TITLE}`;
  if (route.view === 'comprobante') {
    const record = history.find((item) => item.id === route.id);
    const label = record ? DOCUMENT_TYPES[record.draft.type] : 'Comprobante';
    return `${label} ${route.id} · ${APP_TITLE}`;
  }
  return APP_TITLE;
}

/**
 * Al cambiar de pantalla (no de pestaña dentro de la misma), se vuelve arriba,
 * se actualiza el título y el foco pasa al contenido principal. En la carga
 * inicial no se mueve el foco.
 */
function useRouteFocus(route: Route, history: readonly IssuedRecord[]): void {
  const screen = route.view === 'comprobante' ? `comprobante/${route.id}` : route.view;
  const firstRender = useRef(true);
  const title = routeTitle(route, history);

  useEffect(() => {
    document.title = title;
  }, [title]);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo(0, 0);
    focusMain();
  }, [screen]);
}

export function App(): ReactNode {
  const store = useAppStore();
  const [route, navigate] = useHashRoute();
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const today = todayInLima(new Date());
  const [editor, dispatch] = useReducer(editorReducer, today, (date: string) => initialEditorState(sampleDraft(date)));
  const [format, setFormat] = useState<PrintFormat>(initialFormat);
  const [undo, setUndo] = useState<UndoState | null>(null);
  const [justIssued, setJustIssued] = useState<string | null>(null);
  const [issuerOpen, setIssuerOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  const announce = useCallback((message: string) => {
    // Vaciar primero hace que el lector de pantalla repita un mensaje igual al anterior.
    setAnnouncement('');
    window.requestAnimationFrame(() => setAnnouncement(message));
  }, []);

  // El aviso de "emitida" solo acompaña a la vista que se abre justo después de emitir.
  useEffect(() => {
    if (route.view !== 'comprobante') setJustIssued(null);
  }, [route.view]);

  useRouteFocus(route, store.history);

  const go = (next: Route): void => navigate(next);

  // Cualquier edición confirma el reemplazo: "Deshacer" ya no aplica.
  const editDispatch = useCallback((action: EditorAction) => {
    if (action.type !== 'touch' && action.type !== 'showAllErrors') setUndo(null);
    dispatch(action);
  }, []);

  const replaceDraft = (draft: InvoiceDraft, message: string): void => {
    // Si no hubo ediciones desde el último reemplazo, se conserva el borrador original para deshacer.
    setUndo({ draft: undo ? undo.draft : editor.draft, message });
    dispatch({ type: 'load', draft });
    announce(message);
    go({ view: 'editor', panel: 'datos' });
  };

  const handleIssued = (record: IssuedRecord): void => {
    const label = DOCUMENT_TYPES[record.draft.type];
    dispatch({ type: 'load', draft: { ...blankDraft(today, makeKey('item')), type: record.draft.type } });
    setUndo(null);
    setJustIssued(record.id);
    navigate({ view: 'comprobante', id: record.id, panel: 'vista' });
    announce(`${label} ${record.id} emitida.`);
  };

  const undoReplace = (): void => {
    if (!undo) return;
    dispatch({ type: 'load', draft: undo.draft });
    setUndo(null);
    announce('Se recuperó el formulario anterior.');
    focusMain();
  };

  return (
    <>
      <a
        className="skip-link"
        href="#contenido"
        onClick={(event) => {
          event.preventDefault();
          focusMain();
        }}
      >
        Saltar al contenido
      </a>
      <AppHeader route={route} historyCount={store.history.length} onOpenIssuer={() => setIssuerOpen(true)} />
      <Notices
        discarded={store.discarded}
        storageError={store.storageError}
        onDismiss={() => {
          store.dismissDiscarded();
          focusMain();
        }}
      />
      <main id="contenido" tabIndex={-1} className={`main main--${route.view}`}>
        {route.view === 'editor' ? (
          <EditorView
            store={store}
            editor={editor}
            dispatch={editDispatch}
            panel={route.panel}
            onPanelChange={(panel) => go({ view: 'editor', panel })}
            isDesktop={isDesktop}
            format={format}
            onFormatChange={setFormat}
            today={today}
            undo={undo}
            onUndo={undoReplace}
            onLoadSample={() => replaceDraft(sampleDraft(today), 'Se cargó la factura de ejemplo.')}
            onClear={() => replaceDraft({ ...blankDraft(today, makeKey('item')), type: editor.draft.type }, 'Formulario vacío.')}
            onIssued={handleIssued}
            announce={announce}
          />
        ) : null}
        {route.view === 'historial' ? (
          <HistoryView
            records={store.history}
            today={today}
            onDuplicate={(record) => replaceDraft(duplicateAsDraft(record, today, makeKey), `Copia de ${record.id} lista para revisar y emitir.`)}
            announce={announce}
          />
        ) : null}
        {route.view === 'comprobante' ? (
          <IssuedView
            id={route.id}
            record={store.history.find((record) => record.id === route.id)}
            panel={route.panel}
            onPanelChange={(panel) => go({ view: 'comprobante', id: route.id, panel })}
            format={format}
            onFormatChange={setFormat}
            justIssued={justIssued === route.id}
            onDuplicate={(record) => replaceDraft(duplicateAsDraft(record, today, makeKey), `Copia de ${record.id} lista para revisar y emitir.`)}
            announce={announce}
          />
        ) : null}
      </main>
      {issuerOpen ? (
        <IssuerDialog
          issuer={store.issuer}
          onSave={(issuer) => {
            store.saveIssuer(issuer);
            announce('Datos del emisor guardados.');
          }}
          onClose={() => setIssuerOpen(false)}
        />
      ) : null}
      <p className="visually-hidden" role="status" aria-live="polite">
        {announcement}
      </p>
    </>
  );
}

