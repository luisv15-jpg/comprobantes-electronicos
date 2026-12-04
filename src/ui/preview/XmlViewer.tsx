import { Check, Copy, Download } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { tokenizeXml } from '../../core/xml/highlight';
import { copyText, downloadText } from '../browser';

interface XmlViewerProps {
  readonly xml: string;
  /** Sin nombre de archivo (borrador) no se ofrece la descarga. */
  readonly fileName: string | null;
  readonly note: ReactNode;
  readonly announce: (message: string) => void;
}

type CopyState = 'idle' | 'copied' | 'failed';

/** Tiempo que el botón muestra "XML copiado" antes de volver a su texto. */
const COPY_FEEDBACK_MS = 2000;

export function XmlViewer({ xml, fileName, note, announce }: XmlViewerProps): ReactNode {
  const tokens = useMemo(() => tokenizeXml(xml), [xml]);
  const [copyState, setCopyState] = useState<CopyState>('idle');
  const codeRef = useRef<HTMLPreElement>(null);

  useEffect(() => {
    if (copyState !== 'copied') return undefined;
    const timer = window.setTimeout(() => setCopyState('idle'), COPY_FEEDBACK_MS);
    return () => window.clearTimeout(timer);
  }, [copyState]);

  const copy = async (): Promise<void> => {
    const ok = await copyText(xml);
    setCopyState(ok ? 'copied' : 'failed');
    if (!ok && codeRef.current) {
      // Sin portapapeles, se deja el XML seleccionado para copiarlo con Ctrl+C.
      codeRef.current.focus();
      window.getSelection()?.selectAllChildren(codeRef.current);
    }
    announce(ok ? 'XML copiado al portapapeles.' : 'No se pudo copiar el XML; quedó seleccionado para copiarlo con Ctrl+C.');
  };

  return (
    <div className="xml-viewer">
      <div className="xml-toolbar no-print">
        <div className="xml-note">{note}</div>
        <div className="button-row">
          <button type="button" className="button button--secondary" onClick={() => void copy()}>
            {copyState === 'copied' ? (
              <Check aria-hidden="true" size={18} strokeWidth={2} />
            ) : (
              <Copy aria-hidden="true" size={18} strokeWidth={1.75} />
            )}
            {copyState === 'copied' ? 'XML copiado' : 'Copiar XML'}
          </button>
          {fileName ? (
            <button
              type="button"
              className="button button--secondary"
              onClick={() => {
                downloadText(xml, fileName, 'application/xml');
                announce(`Descargando ${fileName}.`);
              }}
            >
              <Download aria-hidden="true" size={18} strokeWidth={1.75} />
              Descargar XML
            </button>
          ) : null}
        </div>
      </div>
      {copyState === 'failed' ? (
        <p className="inline-error" role="alert">
          El navegador no permitió copiar. El XML quedó seleccionado: usa Ctrl+C.
        </p>
      ) : null}
      {fileName ? <p className="xml-file tabular">{fileName}</p> : null}
      <pre className="xml-code" ref={codeRef} tabIndex={0} role="region" aria-label="XML UBL 2.1 del comprobante">
        <code>
          {tokens.map((token, index) =>
            token.kind === 'text' ? (
              token.text
            ) : (
              <span key={index} className={`xml-${token.kind}`}>
                {token.text}
              </span>
            ),
          )}
        </code>
      </pre>
    </div>
  );
}
