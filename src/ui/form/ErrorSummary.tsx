import { useEffect, useRef, type ReactNode } from 'react';
import type { ValidationIssue } from '../../core/validation';
import type { InvoiceDraft } from '../../core/schemas';
import { fieldId, focusField } from '../field-ids';
import { describeField } from './field-labels';

interface ErrorSummaryProps {
  readonly issues: readonly ValidationIssue[];
  readonly draft: InvoiceDraft;
  /** Distinto de 0 cuando se intentó emitir con errores: el resumen toma el foco una vez. */
  readonly focusToken: number;
  readonly onFocused: () => void;
}

export function ErrorSummary({ issues, draft, focusToken, onFocused }: ErrorSummaryProps): ReactNode {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (focusToken === 0 || !ref.current) return;
    ref.current.focus({ preventScroll: true });
    ref.current.scrollIntoView({ block: 'start' });
    onFocused();
  }, [focusToken, onFocused]);

  if (issues.length === 0) return null;
  const title = issues.length === 1 ? 'Revisa 1 dato antes de emitir' : `Revisa ${issues.length} datos antes de emitir`;

  return (
    <div className="error-summary" ref={ref} tabIndex={-1} role="group" aria-labelledby="error-summary-title">
      <h2 id="error-summary-title" className="error-summary-title">
        {title}
      </h2>
      <ul className="error-summary-list">
        {issues.map((issue) => (
          <li key={`${issue.field}-${issue.message}`}>
            <a
              href={`#${fieldId(issue.field)}`}
              onClick={(event) => {
                // El hash se usa para las rutas: se enfoca el campo sin tocar la URL.
                event.preventDefault();
                focusField(issue.field);
              }}
            >
              <strong>{describeField(issue.field, draft)}:</strong> {issue.message}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
