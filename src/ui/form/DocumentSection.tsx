import type { Dispatch, ReactNode } from 'react';
import { DOCUMENT_TYPES, DOCUMENT_TYPE_CODES } from '../../core/catalogs';
import type { InvoiceDraft } from '../../core/schemas';
import type { EditorAction } from '../state/editor-reducer';
import { TextField } from './Field';
import { SegmentedRadio } from './SegmentedRadio';

interface DocumentSectionProps {
  readonly draft: InvoiceDraft;
  readonly dispatch: Dispatch<EditorAction>;
  readonly nextId: string;
  readonly today: string;
}

const TYPE_OPTIONS = DOCUMENT_TYPE_CODES.map((code) => ({ value: code, label: DOCUMENT_TYPES[code] }));

export function DocumentSection({ draft, dispatch, nextId, today }: DocumentSectionProps): ReactNode {
  return (
    <section className="form-section" aria-labelledby="sec-documento">
      <h2 id="sec-documento" className="section-title">
        Comprobante
      </h2>
      <div className="grid grid--document">
        <SegmentedRadio
          name="document-type"
          legend="Tipo"
          value={draft.type}
          options={TYPE_OPTIONS}
          onChange={(value) => dispatch({ type: 'setDocumentType', value })}
        />
        <div className="field">
          <span className="field-label" id="next-number-label">
            Serie y número
          </span>
          <p className="readonly-value tabular" aria-labelledby="next-number-label" aria-describedby="next-number-hint">
            {nextId}
          </p>
          <p className="field-hint" id="next-number-hint">
            Se asigna al emitir
          </p>
        </div>
        <TextField
          path="issueDate"
          label="Fecha de emisión"
          type="date"
          required
          max={today}
          value={draft.issueDate}
          onChange={(value) => dispatch({ type: 'setIssueDate', value })}
        />
        <div className="field">
          <span className="field-label">Moneda</span>
          <p className="readonly-value">Soles (PEN)</p>
        </div>
      </div>
    </section>
  );
}
