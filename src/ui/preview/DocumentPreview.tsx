import { Printer } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import type { ComputedDocument } from '../../core/document';
import { SegmentedRadio } from '../form/SegmentedRadio';
import { useElementWidth } from '../hooks/useElementWidth';
import { PrintedDocument, type PrintFormat } from './PrintedDocument';

// Ancho real de la hoja en px CSS (96 ppp): 210 mm y 80 mm.
const NATURAL_WIDTH: Readonly<Record<PrintFormat, number>> = { a4: 794, ticket: 302 };

const FORMAT_OPTIONS: ReadonlyArray<{ value: PrintFormat; label: string }> = [
  { value: 'a4', label: 'A4' },
  { value: 'ticket', label: 'Ticket 80 mm' },
];

interface DocumentPreviewProps {
  readonly doc: ComputedDocument;
  readonly format: PrintFormat;
  readonly onFormatChange: (format: PrintFormat) => void;
  readonly printLabel: string;
  readonly status: ReactNode;
}

/**
 * Hoja a tamaño real reducida para entrar en el panel. Se usa `zoom` y no
 * `transform: scale` porque zoom también reduce el alto que ocupa la hoja.
 */
export function DocumentPreview({ doc, format, onFormatChange, printLabel, status }: DocumentPreviewProps): ReactNode {
  const viewportRef = useRef<HTMLDivElement>(null);
  const width = useElementWidth(viewportRef);
  const scale = width > 0 ? Math.min(1, width / NATURAL_WIDTH[format]) : 1;

  return (
    <div className="preview">
      <div className="preview-toolbar no-print">
        {status}
        <SegmentedRadio
          name="print-format"
          legend="Formato"
          legendHidden
          value={format}
          options={FORMAT_OPTIONS}
          onChange={onFormatChange}
        />
        <button type="button" className="button button--secondary" onClick={() => window.print()}>
          <Printer aria-hidden="true" size={18} strokeWidth={1.75} />
          {printLabel}
        </button>
      </div>
      <div className="sheet-viewport">
        <div className="sheet-fit" ref={viewportRef}>
          <div className={`sheet-scaler sheet-scaler--${format}`} style={{ zoom: scale }}>
            <PrintedDocument doc={doc} format={format} />
          </div>
        </div>
      </div>
    </div>
  );
}
