import type { ReactNode } from 'react';
import { IDENTITY_DOC_TYPES, IGV_AFFECTATIONS } from '../../core/catalogs';
import { formatDisplayDate } from '../../core/dates';
import type { ComputedDocument, ComputedLine } from '../../core/document';
import { identityNumberForDocument } from '../../core/identity';
import { formatAmount, formatUnitValue } from '../../core/money';
import { sunatQrText } from '../../core/qr';
import { totalsRows } from '../form/TotalsList';
import { QrCode } from './QrCode';

export type PrintFormat = 'a4' | 'ticket';

const TITLES = { '01': 'FACTURA ELECTRÓNICA', '03': 'BOLETA DE VENTA ELECTRÓNICA' } as const;
const WATERMARK = 'DEMO · SIN VALOR TRIBUTARIO';

function issuerAddress(doc: ComputedDocument): string {
  const { address, district, province } = doc.issuer;
  return [address, district, province].filter((part) => part.trim() !== '').join(', ');
}

function customerDocument(doc: ComputedDocument): string {
  const { docType, docNumber } = doc.customer;
  if (docType === '0') return 'Sin documento';
  return `${IDENTITY_DOC_TYPES[docType]} ${identityNumberForDocument(docType, docNumber)}`;
}

/** Nota bajo la descripción: afectación distinta de gravado y bolsas con ICBPER. */
function lineNote(line: ComputedLine): string {
  const notes = [
    line.item.affectation !== '10' ? IGV_AFFECTATIONS[line.item.affectation] : '',
    line.item.plasticBag ? `ICBPER ${formatAmount(line.amounts.icbper)}` : '',
  ];
  return notes.filter(Boolean).join(' · ');
}

function paymentLabel(doc: ComputedDocument): string {
  return doc.paymentMethod === 'contado' ? 'Contado' : `Crédito (${doc.installments.length} cuotas)`;
}

function Watermark(): ReactNode {
  return (
    <div className="watermark" aria-hidden="true">
      <span>{WATERMARK}</span>
    </div>
  );
}

function LegalNote({ doc }: { readonly doc: ComputedDocument }): ReactNode {
  return (
    <p className="doc-legal">
      Representación impresa de la {TITLES[doc.type].toLowerCase()}. Demostración: no se envió a SUNAT ni tiene firma digital.
    </p>
  );
}

function Installments({ doc }: { readonly doc: ComputedDocument }): ReactNode {
  if (doc.installments.length === 0) return null;
  return (
    <table className="doc-installments">
      <caption>Cuotas del crédito</caption>
      <thead>
        <tr>
          <th scope="col">Cuota</th>
          <th scope="col">Vence</th>
          <th scope="col" className="num">
            Monto S/
          </th>
        </tr>
      </thead>
      <tbody>
        {doc.installments.map((installment) => (
          <tr key={installment.number}>
            <td>{installment.number}</td>
            <td>{formatDisplayDate(installment.dueDate)}</td>
            <td className="num">{formatAmount(installment.amount)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Totals({ doc }: { readonly doc: ComputedDocument }): ReactNode {
  return (
    <dl className="doc-totals">
      {totalsRows(doc.totals).map((row) => (
        <div key={row.label} className="doc-totals-row">
          <dt>{row.label}</dt>
          <dd>{formatAmount(row.value)}</dd>
        </div>
      ))}
      <div className="doc-totals-row doc-totals-row--grand">
        <dt>Importe total S/</dt>
        <dd>{formatAmount(doc.totals.total)}</dd>
      </div>
    </dl>
  );
}

function A4Lines({ doc }: { readonly doc: ComputedDocument }): ReactNode {
  const isInvoice = doc.type === '01';
  return (
    <table className="doc-lines">
      <thead>
        <tr>
          <th scope="col" className="num">Cant.</th>
          <th scope="col">Unid.</th>
          <th scope="col">Código</th>
          <th scope="col">Descripción</th>
          <th scope="col" className="num">{isInvoice ? 'V. unit.' : 'P. unit.'}</th>
          <th scope="col" className="num">{isInvoice ? 'Valor venta' : 'Importe'}</th>
        </tr>
      </thead>
      <tbody>
        {doc.lines.map((line) => {
          const note = lineNote(line);
          const unit = isInvoice ? line.amounts.unitValue : line.amounts.unitPrice;
          const amount = isInvoice ? line.amounts.value : line.amounts.value.plus(line.amounts.igv);
          return (
            <tr key={line.item.key}>
              <td className="num">{line.amounts.quantity.toFixed()}</td>
              <td>{line.item.unit}</td>
              <td>{line.item.code}</td>
              <td>
                {line.item.description}
                {note ? <span className="doc-line-note">{note}</span> : null}
              </td>
              <td className="num">{formatUnitValue(unit)}</td>
              <td className="num">{formatAmount(amount)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function A4Document({ doc }: { readonly doc: ComputedDocument }): ReactNode {
  return (
    <article className="sheet sheet--a4" aria-label={`Representación impresa ${doc.id}, formato A4`}>
      <Watermark />
      <header className="doc-header">
        <div className="doc-issuer">
          <p className="doc-issuer-name">{doc.issuer.tradeName || doc.issuer.legalName}</p>
          <p>{doc.issuer.legalName}</p>
          <p>{issuerAddress(doc)}</p>
        </div>
        <div className="doc-box">
          <p>RUC {doc.issuer.ruc}</p>
          <p className="doc-box-title">{TITLES[doc.type]}</p>
          <p className="doc-box-id">{doc.id}</p>
        </div>
      </header>
      <div className="doc-parties">
        <dl className="doc-fields">
          <dt>{doc.type === '01' ? 'Señor(es)' : 'Cliente'}</dt>
          <dd>{doc.customer.name}</dd>
          <dt>Documento</dt>
          <dd>{customerDocument(doc)}</dd>
          {doc.customer.address.trim() ? (
            <>
              <dt>Dirección</dt>
              <dd>{doc.customer.address}</dd>
            </>
          ) : null}
        </dl>
        <dl className="doc-fields">
          <dt>Fecha de emisión</dt>
          <dd>
            {formatDisplayDate(doc.issueDate)} {doc.issueTime.slice(0, 5)}
          </dd>
          <dt>Moneda</dt>
          <dd>Soles</dd>
          <dt>Forma de pago</dt>
          <dd>{paymentLabel(doc)}</dd>
        </dl>
      </div>
      <A4Lines doc={doc} />
      <div className="doc-summary">
        <div className="doc-summary-main">
          <p className="doc-words">SON: {doc.amountInWords}</p>
          <Installments doc={doc} />
          <div className="doc-qr">
            <QrCode text={sunatQrText(doc)} size={112} />
            <LegalNote doc={doc} />
          </div>
        </div>
        <Totals doc={doc} />
      </div>
    </article>
  );
}

function TicketDocument({ doc }: { readonly doc: ComputedDocument }): ReactNode {
  return (
    <article className="sheet sheet--ticket" aria-label={`Representación impresa ${doc.id}, ticket de 80 mm`}>
      <Watermark />
      <header className="ticket-center">
        <p className="doc-issuer-name">{doc.issuer.tradeName || doc.issuer.legalName}</p>
        <p>{doc.issuer.legalName}</p>
        <p>RUC {doc.issuer.ruc}</p>
        <p>{issuerAddress(doc)}</p>
      </header>
      <div className="ticket-block ticket-center">
        <p className="doc-box-title">{TITLES[doc.type]}</p>
        <p className="doc-box-id">{doc.id}</p>
      </div>
      <dl className="ticket-block doc-fields">
        <dt>Fecha</dt>
        <dd>
          {formatDisplayDate(doc.issueDate)} {doc.issueTime.slice(0, 5)}
        </dd>
        <dt>Cliente</dt>
        <dd>{doc.customer.name}</dd>
        <dt>Doc.</dt>
        <dd>{customerDocument(doc)}</dd>
        {doc.customer.address.trim() ? (
          <>
            <dt>Dirección</dt>
            <dd>{doc.customer.address}</dd>
          </>
        ) : null}
        <dt>Pago</dt>
        <dd>{paymentLabel(doc)}</dd>
      </dl>
      <ul className="ticket-block ticket-lines">
        {doc.lines.map((line) => {
          const note = lineNote(line);
          return (
            <li key={line.item.key}>
              <p>{line.item.description}</p>
              <p className="ticket-line-math">
                <span>
                  {line.amounts.quantity.toFixed()} {line.item.unit} x {formatUnitValue(line.amounts.unitPrice)}
                </span>
                <span>{formatAmount(line.amounts.value.plus(line.amounts.igv))}</span>
              </p>
              {note ? <p className="doc-line-note">{note}</p> : null}
            </li>
          );
        })}
      </ul>
      <div className="ticket-block">
        <Totals doc={doc} />
      </div>
      <p className="ticket-block doc-words">SON: {doc.amountInWords}</p>
      <Installments doc={doc} />
      <div className="ticket-block ticket-center">
        <QrCode text={sunatQrText(doc)} size={128} />
        <LegalNote doc={doc} />
      </div>
    </article>
  );
}

export function PrintedDocument({ doc, format }: { readonly doc: ComputedDocument; readonly format: PrintFormat }): ReactNode {
  return format === 'a4' ? <A4Document doc={doc} /> : <TicketDocument doc={doc} />;
}
