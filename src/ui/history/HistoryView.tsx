import Big from 'big.js';
import { CopyPlus, FileDown, FileText } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { DOCUMENT_TYPES } from '../../core/catalogs';
import { salesRegisterCsv, salesRegisterFileName } from '../../core/csv';
import { formatDisplayDate } from '../../core/dates';
import { customerDisplayName } from '../../core/document';
import { EMPTY_FILTER, filterRecords, isFilterActive, sortNewestFirst, type HistoryFilter, type TypeFilter } from '../../core/history';
import { formatMoney } from '../../core/money';
import type { IssuedRecord } from '../../core/schemas';
import { downloadText } from '../browser';

interface HistoryViewProps {
  readonly records: readonly IssuedRecord[];
  readonly today: string;
  readonly onDuplicate: (record: IssuedRecord) => void;
  readonly announce: (message: string) => void;
}

const TYPE_OPTIONS: ReadonlyArray<{ value: TypeFilter; label: string }> = [
  { value: 'todos', label: 'Todos' },
  { value: '01', label: 'Facturas' },
  { value: '03', label: 'Boletas de venta' },
];

function countLabel(count: number): string {
  return count === 1 ? '1 comprobante' : `${count} comprobantes`;
}

function EmptyHistory(): ReactNode {
  return (
    <div className="empty-state">
      <FileText aria-hidden="true" size={32} strokeWidth={1.5} />
      <h2>Todavía no hay comprobantes emitidos</h2>
      <p>Cada factura o boleta que emitas se guarda aquí, en este navegador, con su XML y su representación impresa.</p>
      <a className="button button--primary" href="#/">
        Ir al formulario
      </a>
    </div>
  );
}

function HistoryRow({ record, onDuplicate }: { readonly record: IssuedRecord; readonly onDuplicate: () => void }): ReactNode {
  const { draft } = record;
  return (
    <tr role="row">
      <td role="cell" data-label="Fecha" className="tabular">
        {formatDisplayDate(draft.issueDate)}
      </td>
      <td role="cell" data-label="Comprobante">
        <a className="record-link tabular" href={`#/comprobante/${record.id}`}>
          {record.id}
        </a>
        <span className="record-type">{DOCUMENT_TYPES[draft.type]}</span>
      </td>
      <td role="cell" data-label="Cliente" className="record-customer">
        {customerDisplayName(draft.customer)}
      </td>
      <td role="cell" data-label="Pago">{draft.payment.method === 'contado' ? 'Contado' : 'Crédito'}</td>
      <td role="cell" data-label="Total" className="num tabular">
        {formatMoney(new Big(record.totals.total))}
      </td>
      <td role="cell" className="record-actions">
        <button
          type="button"
          className="button button--ghost button--small"
          onClick={onDuplicate}
          aria-label={`Duplicar ${record.id} como nuevo comprobante`}
        >
          <CopyPlus aria-hidden="true" size={16} strokeWidth={1.75} />
          Duplicar
        </button>
      </td>
    </tr>
  );
}

export function HistoryView({ records, today, onDuplicate, announce }: HistoryViewProps): ReactNode {
  const [filter, setFilter] = useState<HistoryFilter>(EMPTY_FILTER);
  const rangeError = filter.from !== '' && filter.to !== '' && filter.from > filter.to;
  const visible = useMemo(
    () => (rangeError ? [] : sortNewestFirst(filterRecords(records, filter))),
    [records, filter, rangeError],
  );

  if (records.length === 0) {
    return (
      <section className="page" aria-labelledby="history-title">
        <h1 id="history-title" className="page-title">
          Historial de comprobantes
        </h1>
        <EmptyHistory />
      </section>
    );
  }

  const exportCsv = (): void => {
    const fileName = salesRegisterFileName(today);
    downloadText(salesRegisterCsv(visible), fileName, 'text/csv;charset=utf-8');
    announce(`Descargando ${fileName} con ${countLabel(visible.length)}.`);
  };

  return (
    <section className="page" aria-labelledby="history-title">
      <div className="pane-head">
        <h1 id="history-title" className="page-title">
          Historial de comprobantes
        </h1>
        <button type="button" className="button button--secondary" onClick={exportCsv} disabled={visible.length === 0}>
          <FileDown aria-hidden="true" size={18} strokeWidth={1.75} />
          Exportar registro de ventas (CSV)
        </button>
      </div>

      <form className="filters" aria-label="Filtros" onSubmit={(event) => event.preventDefault()}>
        <div className="field">
          <label className="field-label" htmlFor="filter-type">
            Tipo
          </label>
          <select
            id="filter-type"
            className="input select"
            value={filter.type}
            onChange={(event) => {
              const option = TYPE_OPTIONS.find((item) => item.value === event.target.value);
              if (option) setFilter({ ...filter, type: option.value });
            }}
          >
            {TYPE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="filter-from">
            Desde
          </label>
          <input
            id="filter-from"
            className="input"
            type="date"
            value={filter.from}
            onChange={(event) => setFilter({ ...filter, from: event.target.value })}
          />
        </div>
        <div className={rangeError ? 'field field--invalid' : 'field'}>
          <label className="field-label" htmlFor="filter-to">
            Hasta
          </label>
          <input
            id="filter-to"
            className="input"
            type="date"
            value={filter.to}
            aria-invalid={rangeError || undefined}
            aria-describedby={rangeError ? 'filter-to-error' : undefined}
            onChange={(event) => setFilter({ ...filter, to: event.target.value })}
          />
          {rangeError ? (
            <p className="field-error" id="filter-to-error">
              La fecha final es anterior a la inicial.
            </p>
          ) : null}
        </div>
        <button
          type="button"
          className="button button--ghost filters-clear"
          disabled={!isFilterActive(filter)}
          onClick={() => setFilter(EMPTY_FILTER)}
        >
          Limpiar filtros
        </button>
      </form>

      <p className="results-count" role="status">
        {countLabel(visible.length)}
        {isFilterActive(filter) ? ` de ${records.length}` : ''}
      </p>

      {visible.length === 0 ? (
        <div className="empty-state empty-state--compact">
          <h2>Ningún comprobante coincide con los filtros</h2>
          <button type="button" className="button button--secondary" onClick={() => setFilter(EMPTY_FILTER)}>
            Limpiar filtros
          </button>
        </div>
      ) : (
        <table className="records" role="table">
          <caption className="visually-hidden">Comprobantes emitidos, del más reciente al más antiguo</caption>
          <thead>
            <tr role="row">
              <th role="columnheader" scope="col">Fecha</th>
              <th role="columnheader" scope="col">Comprobante</th>
              <th role="columnheader" scope="col">Cliente</th>
              <th role="columnheader" scope="col">Pago</th>
              <th role="columnheader" scope="col" className="num">
                Total
              </th>
              <th role="columnheader" scope="col">
                <span className="visually-hidden">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((record) => (
              <HistoryRow key={record.id} record={record} onDuplicate={() => onDuplicate(record)} />
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
