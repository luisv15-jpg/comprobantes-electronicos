import type { ReactNode } from 'react';
import type { DocumentTotals } from '../../core/calc';
import { formatMoney } from '../../core/money';

interface Row {
  readonly label: string;
  readonly value: DocumentTotals[keyof DocumentTotals];
}

export function totalsRows(totals: DocumentTotals): Row[] {
  return [
    { label: 'Op. gravadas', value: totals.taxed },
    { label: 'Op. exoneradas', value: totals.exempt },
    { label: 'Op. inafectas', value: totals.unaffected },
    { label: 'IGV 18 %', value: totals.igv },
    { label: 'ICBPER', value: totals.icbper },
  ];
}

export function TotalsList({ totals }: { readonly totals: DocumentTotals }): ReactNode {
  return (
    <section className="form-section" aria-labelledby="sec-totales">
      <h2 id="sec-totales" className="section-title">
        Totales
      </h2>
      <dl className="totals">
        {totalsRows(totals).map((row) => (
          <div key={row.label} className="totals-row">
            <dt>{row.label}</dt>
            <dd className="tabular">{formatMoney(row.value)}</dd>
          </div>
        ))}
        <div className="totals-row totals-row--grand">
          <dt>Importe total</dt>
          <dd className="tabular">{formatMoney(totals.total)}</dd>
        </div>
      </dl>
    </section>
  );
}
