import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type ReactNode } from 'react';
import { DOCUMENT_TYPES } from '../core/catalogs';
import { timeInLima } from '../core/dates';
import { computeDocument, seriesFor, type ComputedDocument } from '../core/document';
import { formatMoney } from '../core/money';
import { documentId, MAX_CORRELATIVE, nextCorrelative } from '../core/numbering';
import type { IssuedRecord } from '../core/schemas';
import { issuesByField, validateDraft, type ValidationIssue } from '../core/validation';
import { buildInvoiceXml } from '../core/xml/ubl-invoice';
import { browserXmlTools } from './browser';
import { CustomerSection } from './form/CustomerSection';
import { DocumentSection } from './form/DocumentSection';
import { ErrorSummary } from './form/ErrorSummary';
import { FormErrorsContext, type FormErrors } from './form/form-context';
import { ItemsSection } from './form/ItemsSection';
import { PaymentSection } from './form/PaymentSection';
import { TotalsList } from './form/TotalsList';
import type { EditorPanel } from './hooks/route';
import { DocumentPreview } from './preview/DocumentPreview';
import type { PrintFormat } from './preview/PrintedDocument';
import { XmlViewer } from './preview/XmlViewer';
import type { EditorAction, EditorState } from './state/editor-reducer';
import type { AppStore } from './state/use-app-store';
import { panelId, tabId, Tabs, type TabItem } from './Tabs';
import { UndoNotice, type UndoState } from './UndoNotice';

interface EditorViewProps {
  readonly store: AppStore;
  readonly editor: EditorState;
  readonly dispatch: Dispatch<EditorAction>;
  readonly panel: EditorPanel;
  readonly onPanelChange: (panel: EditorPanel) => void;
  readonly isDesktop: boolean;
  readonly format: PrintFormat;
  readonly onFormatChange: (format: PrintFormat) => void;
  readonly today: string;
  readonly undo: UndoState | null;
  readonly onUndo: () => void;
  readonly onLoadSample: () => void;
  readonly onClear: () => void;
  readonly onIssued: (record: IssuedRecord) => void;
  readonly announce: (message: string) => void;
}

const MOBILE_TABS: ReadonlyArray<TabItem<EditorPanel>> = [
  { id: 'datos', label: 'Datos' },
  { id: 'vista', label: 'Vista previa' },
  { id: 'xml', label: 'XML' },
];
const DESKTOP_TABS = MOBILE_TABS.slice(1);

function safeNextNumber(store: AppStore, series: string): number | null {
  try {
    return nextCorrelative(series, store.counters, store.history);
  } catch {
    return null;
  }
}

function DraftXml({ doc, issues, announce }: { doc: ComputedDocument; issues: number; announce: (m: string) => void }): ReactNode {
  const xml = useMemo(() => buildInvoiceXml(doc, browserXmlTools), [doc]);
  const pending = issues > 0 ? ` Hay ${issues} ${issues === 1 ? 'dato' : 'datos'} por corregir; el XML refleja lo escrito hasta ahora.` : '';
  const note = (
    <p>
      Borrador con el próximo número, <span className="tabular">{doc.id}</span>. El número se fija al emitir y el XML no lleva firma.
      {pending}
    </p>
  );
  return <XmlViewer xml={xml} fileName={null} note={note} announce={announce} />;
}

export function EditorView(props: EditorViewProps): ReactNode {
  const { store, editor, dispatch, panel, isDesktop, today } = props;
  const { draft } = editor;
  const [summaryFocus, setSummaryFocus] = useState(0);
  const [issueError, setIssueError] = useState<string | null>(null);
  const issueErrorRef = useRef<HTMLParagraphElement>(null);
  const clearSummaryFocus = useCallback(() => setSummaryFocus(0), []);

  // El error de emisión se refiere al borrador de ese momento: al editar, deja de aplicar.
  useEffect(() => setIssueError(null), [draft]);

  // En móvil el error se ve en la pestaña Datos: se lleva el foco hasta él.
  useEffect(() => {
    if (issueError) issueErrorRef.current?.focus();
  }, [issueError]);

  const series = seriesFor(draft.type, store.issuer);
  const nextNumber = safeNextNumber(store, series);
  const doc = useMemo(
    () => computeDocument(draft, store.issuer, { series, number: nextNumber ?? MAX_CORRELATIVE }, timeInLima(new Date())),
    [draft, store.issuer, series, nextNumber],
  );
  const issues: ValidationIssue[] = useMemo(() => validateDraft(draft, doc.totals, today), [draft, doc.totals, today]);
  const issueMap = useMemo(() => issuesByField(issues), [issues]);

  const formErrors: FormErrors = useMemo(
    () => ({
      errorFor: (path) => (editor.showAllErrors || editor.touched[path] ? issueMap[path] : undefined),
      touch: (path) => {
        dispatch({ type: 'touch', field: path });
        // Tocar una cuota habilita el aviso de que las cuotas no suman el total.
        if (path.startsWith('installments.')) dispatch({ type: 'touch', field: 'payment.installments' });
      },
    }),
    [editor.showAllErrors, editor.touched, issueMap, dispatch],
  );

  const typeLabel = DOCUMENT_TYPES[draft.type];
  const issueLabel = draft.type === '01' ? 'Emitir factura' : 'Emitir boleta';

  const handleIssue = (): void => {
    setIssueError(null);
    if (issues.length > 0) {
      dispatch({ type: 'showAllErrors' });
      setSummaryFocus((token) => token + 1);
      if (!isDesktop && panel !== 'datos') props.onPanelChange('datos');
      return;
    }
    try {
      props.onIssued(store.issue(draft, new Date()));
    } catch (error) {
      if (!isDesktop && panel !== 'datos') props.onPanelChange('datos');
      setIssueError(error instanceof Error ? error.message : 'No se pudo emitir el comprobante. Intenta de nuevo.');
    }
  };

  const seriesError =
    nextNumber === null ? `La serie ${series} llegó a su último correlativo. Configura una serie nueva en Datos del emisor.` : null;

  const form = (
    <div className="form-pane">
      <div className="pane-head">
        <h1 className="page-title">{draft.type === '01' ? 'Nueva factura' : 'Nueva boleta de venta'}</h1>
        <div className="button-row">
          <button type="button" className="button button--ghost" onClick={props.onLoadSample}>
            Cargar ejemplo
          </button>
          <button type="button" className="button button--ghost" onClick={props.onClear}>
            Vaciar formulario
          </button>
        </div>
      </div>
      {props.undo ? <UndoNotice undo={props.undo} onUndo={props.onUndo} /> : null}
      {editor.showAllErrors ? (
        <ErrorSummary issues={issues} draft={draft} focusToken={summaryFocus} onFocused={clearSummaryFocus} />
      ) : null}
      {issueError || seriesError ? (
        <p className="inline-error" role="alert" tabIndex={-1} ref={issueErrorRef}>
          {issueError ?? seriesError}
        </p>
      ) : null}
      <p className="form-legend">Los campos con * son obligatorios.</p>
      <FormErrorsContext.Provider value={formErrors}>
        <DocumentSection draft={draft} dispatch={dispatch} nextId={nextNumber ? documentId(series, nextNumber) : '—'} today={today} />
        <CustomerSection draft={draft} total={doc.totals.total} dispatch={dispatch} />
        <ItemsSection lines={doc.lines} pricesIncludeIgv={draft.pricesIncludeIgv} dispatch={dispatch} />
        <TotalsList totals={doc.totals} />
        <PaymentSection draft={draft} total={doc.totals.total} dispatch={dispatch} />
      </FormErrorsContext.Provider>
    </div>
  );

  const previewPanel = panel === 'xml' ? 'xml' : 'vista';
  const renderPreview = (which: 'vista' | 'xml'): ReactNode =>
    which === 'vista' ? (
      <DocumentPreview
        doc={doc}
        format={props.format}
        onFormatChange={props.onFormatChange}
        printLabel="Imprimir borrador"
        status={<span className="chip">Borrador</span>}
      />
    ) : (
      <DraftXml doc={doc} issues={issues.length} announce={props.announce} />
    );

  const actionBar = (
    <div className="action-bar no-print">
      <p className="action-total">
        <span>Importe total</span>
        <strong className="tabular">{formatMoney(doc.totals.total)}</strong>
      </p>
      <button type="button" className="button button--primary" onClick={handleIssue} aria-describedby="issue-hint">
        {issueLabel}
      </button>
      <span id="issue-hint" className="visually-hidden">
        Guarda la {typeLabel.toLowerCase()} en el historial de este navegador. No se envía a SUNAT.
      </span>
    </div>
  );

  if (isDesktop) {
    return (
      <div className="workspace">
        <div className="workspace-form">
          {form}
          {actionBar}
        </div>
        <div className="workspace-preview">
          <Tabs label="Vista del comprobante" idPrefix="ed" tabs={DESKTOP_TABS} selected={previewPanel} onSelect={props.onPanelChange} />
          <div role="tabpanel" id={panelId('ed', previewPanel)} aria-labelledby={tabId('ed', previewPanel)} className="tabpanel">
            {renderPreview(previewPanel)}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="workspace workspace--mobile">
      <Tabs label="Secciones" idPrefix="ed" tabs={MOBILE_TABS} selected={panel} onSelect={props.onPanelChange} className="tabs--sticky" />
      <div role="tabpanel" id={panelId('ed', panel)} aria-labelledby={tabId('ed', panel)} className="tabpanel">
        {panel === 'datos' ? form : renderPreview(panel)}
      </div>
      {actionBar}
    </div>
  );
}
