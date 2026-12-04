import { ArrowLeft, CircleCheck, CopyPlus } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { DOCUMENT_TYPES } from '../../core/catalogs';
import { formatDisplayDate } from '../../core/dates';
import type { ComputedDocument } from '../../core/document';
import { computeIssued } from '../../core/issue';
import { formatMoney } from '../../core/money';
import { xmlFileName } from '../../core/numbering';
import type { IssuedRecord } from '../../core/schemas';
import { buildInvoiceXml } from '../../core/xml/ubl-invoice';
import { browserXmlTools } from '../browser';
import type { DocumentPanel } from '../hooks/route';
import { DocumentPreview } from '../preview/DocumentPreview';
import type { PrintFormat } from '../preview/PrintedDocument';
import { XmlViewer } from '../preview/XmlViewer';
import { panelId, tabId, Tabs, type TabItem } from '../Tabs';

interface IssuedViewProps {
  readonly id: string;
  readonly record: IssuedRecord | undefined;
  readonly panel: DocumentPanel;
  readonly onPanelChange: (panel: DocumentPanel) => void;
  readonly format: PrintFormat;
  readonly onFormatChange: (format: PrintFormat) => void;
  readonly justIssued: boolean;
  readonly onDuplicate: (record: IssuedRecord) => void;
  readonly announce: (message: string) => void;
}

const TABS: ReadonlyArray<TabItem<DocumentPanel>> = [
  { id: 'vista', label: 'Representación impresa' },
  { id: 'xml', label: 'XML' },
];

function IssuedXml({ doc, record, announce }: { doc: ComputedDocument; record: IssuedRecord; announce: (m: string) => void }): ReactNode {
  const xml = useMemo(() => buildInvoiceXml(doc, browserXmlTools), [doc]);
  const fileName = xmlFileName(record.issuer.ruc, record.draft.type, record.series, record.number);
  const note = <p>XML UBL 2.1 con la estructura de SUNAT. El nodo ext:ExtensionContent queda vacío: ahí iría la firma digital.</p>;
  return <XmlViewer xml={xml} fileName={fileName} note={note} announce={announce} />;
}

function NotFound({ id }: { readonly id: string }): ReactNode {
  return (
    <section className="page" aria-labelledby="issued-title">
      <h1 id="issued-title" className="page-title">
        Comprobante no encontrado
      </h1>
      <div className="empty-state">
        <p>
          No hay un comprobante <span className="tabular">{id}</span> en el historial de este navegador. El historial se guarda
          por navegador y no se comparte entre equipos.
        </p>
        <a className="button button--secondary" href="#/historial">
          Ver historial
        </a>
      </div>
    </section>
  );
}

export function IssuedView(props: IssuedViewProps): ReactNode {
  const { record, panel } = props;
  const doc = useMemo(() => (record ? computeIssued(record) : null), [record]);
  if (!record || !doc) return <NotFound id={props.id} />;

  const typeLabel = DOCUMENT_TYPES[record.draft.type];
  return (
    <section className="page page--document" aria-labelledby="issued-title">
      <a className="back-link no-print" href="#/historial">
        <ArrowLeft aria-hidden="true" size={16} strokeWidth={1.75} />
        Historial
      </a>
      <div className="pane-head no-print">
        <div>
          <h1 id="issued-title" className="page-title">
            {typeLabel} <span className="tabular">{record.id}</span>
          </h1>
          <p className="page-meta tabular">
            Emitida el {formatDisplayDate(record.draft.issueDate)} a las {record.issueTime.slice(0, 5)} · {doc.customer.name} ·{' '}
            {formatMoney(doc.totals.total)}
          </p>
        </div>
        <button type="button" className="button button--secondary" onClick={() => props.onDuplicate(record)}>
          <CopyPlus aria-hidden="true" size={18} strokeWidth={1.75} />
          Duplicar como nuevo
        </button>
      </div>
      {props.justIssued ? (
        <div className="notice notice--success no-print">
          <CircleCheck aria-hidden="true" size={18} strokeWidth={2} />
          <p>
            {typeLabel} emitida y guardada en el historial de este navegador. Es una demo: no se envió a SUNAT.
          </p>
        </div>
      ) : null}
      <Tabs label="Vista del comprobante emitido" idPrefix="doc" tabs={TABS} selected={panel} onSelect={props.onPanelChange} />
      <div role="tabpanel" id={panelId('doc', panel)} aria-labelledby={tabId('doc', panel)} className="tabpanel">
        {panel === 'vista' ? (
          <DocumentPreview
            doc={doc}
            format={props.format}
            onFormatChange={props.onFormatChange}
            printLabel="Imprimir comprobante"
            status={
              <span className="chip chip--issued">
                <CircleCheck aria-hidden="true" size={14} strokeWidth={2} />
                Emitida
              </span>
            }
          />
        ) : (
          <IssuedXml doc={doc} record={record} announce={props.announce} />
        )}
      </div>
    </section>
  );
}
