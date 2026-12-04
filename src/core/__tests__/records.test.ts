import { describe, expect, it } from 'vitest';
import { salesRegisterCsv, salesRegisterFileName } from '../csv';
import {
  EMPTY_FILTER,
  filterRecords,
  isFilterActive,
  mergeCounters,
  mergeHistories,
  parseCounters,
  parseHistory,
  parseIssuer,
  sortNewestFirst,
} from '../history';
import { computeIssued, duplicateAsDraft, issueDocument } from '../issue';
import { DEFAULT_COUNTERS, DEFAULT_ISSUER, sampleDraft } from '../sample';
import { issuedRecordSchema, type InvoiceDraft, type IssuedRecord } from '../schemas';
import { receipt, TODAY } from './fixtures';

// 15:30 UTC son las 10:30 en Lima.
const NOW = new Date('2026-12-04T15:30:00Z');

function issue(draft: InvoiceDraft, history: readonly IssuedRecord[] = [], now = NOW): IssuedRecord {
  return issueDocument({ draft, issuer: DEFAULT_ISSUER, counters: DEFAULT_COUNTERS, history, now }).record;
}

describe('issueDocument', () => {
  it('asigna el siguiente correlativo de la serie y la hora de Lima', () => {
    const result = issueDocument({ draft: sampleDraft(TODAY), issuer: DEFAULT_ISSUER, counters: DEFAULT_COUNTERS, history: [], now: NOW });
    expect(result.record.id).toBe('F001-00000123');
    expect(result.record.issueTime).toBe('10:30:00');
    expect(result.record.totals.total).toBe('799.90');
    expect(result.counters).toEqual({ F001: 123, B001: 457 });
    expect(DEFAULT_COUNTERS).toEqual({ F001: 122, B001: 457 });
  });

  it('usa la serie de boleta para el tipo 03', () => {
    expect(issue(receipt('10')).id).toBe('B001-00000458');
  });

  it('produce un registro que pasa la validación del historial', () => {
    expect(issuedRecordSchema.safeParse(issue(sampleDraft(TODAY))).success).toBe(true);
  });

  it('copia el borrador para que editarlo después no cambie lo emitido', () => {
    const draft = sampleDraft(TODAY);
    const record = issue(draft);
    draft.items[0]!.description = 'cambiado';
    expect(record.draft.items[0]?.description).toBe('Cemento Portland tipo I x 42.5 kg');
  });

  it('recalcula el comprobante emitido con los mismos importes', () => {
    const record = issue(sampleDraft(TODAY));
    const computed = computeIssued(record);
    expect(computed.id).toBe('F001-00000123');
    expect(computed.totals.total.toFixed(2)).toBe(record.totals.total);
  });
});

describe('parseHistory', () => {
  const valid = issue(sampleDraft(TODAY));

  it('acepta un historial vacío o inexistente', () => {
    expect(parseHistory(null)).toEqual({ records: [], discarded: 0 });
    expect(parseHistory([])).toEqual({ records: [], discarded: 0 });
  });

  it('descarta registros con forma inválida y cuenta cuántos', () => {
    const broken = { ...valid, id: 'X999-1' };
    const result = parseHistory([valid, broken, 'texto', { version: 2 }]);
    expect(result.records).toHaveLength(1);
    expect(result.discarded).toBe(3);
  });

  it('descarta duplicados del mismo comprobante', () => {
    expect(parseHistory([valid, valid]).discarded).toBe(1);
  });

  it('trata un valor que no es lista como historial dañado', () => {
    expect(parseHistory({ algo: 1 })).toEqual({ records: [], discarded: 1 });
  });
});

describe('parseCounters y parseIssuer', () => {
  it('validan lo leído de localStorage', () => {
    expect(parseCounters({ F001: 5 })).toEqual({ F001: 5 });
    expect(parseCounters({ F001: -1 })).toBeNull();
    expect(parseCounters({ X001: 3 })).toBeNull();
    expect(parseIssuer(DEFAULT_ISSUER)).toEqual(DEFAULT_ISSUER);
    expect(parseIssuer({ ruc: 1 })).toBeNull();
  });
});

describe('filtros del historial', () => {
  const factura = issue(sampleDraft('2026-12-01'));
  const boleta = issue(receipt('10', { issueDate: '2026-12-03' }));
  const otraBoleta = issueDocument({
    draft: receipt('20', { issueDate: '2026-12-03' }),
    issuer: DEFAULT_ISSUER,
    counters: { B001: 458 },
    history: [],
    now: new Date('2026-12-04T16:00:00Z'),
  }).record;
  const records = [factura, boleta, otraBoleta];

  it('filtra por tipo', () => {
    expect(filterRecords(records, { ...EMPTY_FILTER, type: '01' }).map((r) => r.id)).toEqual(['F001-00000123']);
    expect(filterRecords(records, { ...EMPTY_FILTER, type: '03' })).toHaveLength(2);
  });

  it('filtra por rango de fechas con ambos extremos incluidos', () => {
    expect(filterRecords(records, { type: 'todos', from: '2026-12-03', to: '2026-12-03' })).toHaveLength(2);
    expect(filterRecords(records, { type: 'todos', from: '', to: '2026-12-02' }).map((r) => r.id)).toEqual(['F001-00000123']);
  });

  it('sabe si hay filtros activos', () => {
    expect(isFilterActive(EMPTY_FILTER)).toBe(false);
    expect(isFilterActive({ ...EMPTY_FILTER, from: '2026-12-01' })).toBe(true);
  });

  it('ordena del más reciente al más antiguo', () => {
    expect(sortNewestFirst(records).map((r) => r.id)).toEqual(['B001-00000459', 'B001-00000458', 'F001-00000123']);
  });
});

describe('salesRegisterCsv', () => {
  const factura = issue(sampleDraft('2026-12-01'));
  const boleta = issue(receipt('25.00', { issueDate: '2026-12-03' }));

  it('empieza con BOM y separa filas con CRLF', () => {
    const csv = salesRegisterCsv([boleta, factura]);
    expect(csv.startsWith('\uFEFFFecha de emisión,Tipo,Serie,Número')).toBe(true);
    expect(csv.split('\r\n')).toHaveLength(4);
  });

  it('ordena por fecha y escribe los importes con punto decimal', () => {
    const [, first, second] = salesRegisterCsv([boleta, factura]).split('\r\n');
    expect(first).toBe(
      '01/12/2026,01,F001,00000123,6,20948173566,Constructora de Prueba Los Olivos S.A.C.,677.04,0.00,0.00,121.86,1.00,799.90,PEN,Crédito',
    );
    expect(second).toBe('03/12/2026,03,B001,00000458,0,-,CLIENTES VARIOS,21.19,0.00,0.00,3.81,0.00,25.00,PEN,Contado');
  });

  it('entrecomilla comas y comillas y neutraliza fórmulas', () => {
    const draft = sampleDraft(TODAY);
    const record = issue({ ...draft, customer: { ...draft.customer, name: '=HYPERLINK("x"), S.A.C.' } });
    const row = salesRegisterCsv([record]).split('\r\n')[1];
    expect(row).toContain(`"'=HYPERLINK(""x""), S.A.C."`);
  });

  it('sin registros deja solo la cabecera', () => {
    expect(salesRegisterCsv([]).split('\r\n')).toEqual([expect.stringContaining('Fecha de emisión'), '']);
  });

  it('nombra el archivo con la fecha', () => {
    expect(salesRegisterFileName(TODAY)).toBe('registro-ventas-2026-12-04.csv');
  });
});

describe('mergeHistories y mergeCounters', () => {
  const a = issue(sampleDraft(TODAY));
  const b = issue(receipt('10'));

  it('une los historiales sin duplicar comprobantes', () => {
    expect(mergeHistories([a], [a, b]).map((r) => r.id)).toEqual([a.id, b.id]);
    expect(mergeHistories([a, b], [])).toHaveLength(2);
  });

  it('toma el correlativo más alto de cada serie', () => {
    expect(mergeCounters({ F001: 130, B001: 2 }, { F001: 125, B002: 9 })).toEqual({ F001: 130, B001: 2, B002: 9 });
  });
});

describe('duplicateAsDraft', () => {
  let counter = 0;
  const makeKey = (prefix: string): string => `${prefix}-${(counter += 1)}`;

  it('copia cliente e ítems con fecha de hoy y claves nuevas', () => {
    const record = issue(sampleDraft('2026-11-20'));
    const copy = duplicateAsDraft(record, TODAY, makeKey);
    expect(copy.issueDate).toBe(TODAY);
    expect(copy.customer).toEqual(record.draft.customer);
    expect(copy.items.map((i) => i.description)).toEqual(record.draft.items.map((i) => i.description));
    expect(copy.items.map((i) => i.key)).not.toEqual(record.draft.items.map((i) => i.key));
  });

  it('corre los vencimientos para conservar los plazos', () => {
    const record = issue(sampleDraft('2026-11-20'));
    const copy = duplicateAsDraft(record, TODAY, makeKey);
    expect(record.draft.payment.installments.map((i) => i.dueDate)).toEqual(['2026-12-05', '2026-12-20']);
    expect(copy.payment.installments.map((i) => i.dueDate)).toEqual(['2026-12-19', '2027-01-03']);
  });
});

describe('coherencia de registros guardados', () => {
  const valid = issue(sampleDraft(TODAY));

  it('descarta un registro cuyo ID no corresponde a serie y número', () => {
    expect(parseHistory([{ ...valid, number: 124 }]).discarded).toBe(1);
  });

  it('descarta una factura guardada con serie de boleta', () => {
    expect(parseHistory([{ ...valid, id: 'B001-00000123', series: 'B001' }]).discarded).toBe(1);
  });

  it('descarta fechas que no existen en el calendario', () => {
    const badDate = { ...valid, draft: { ...valid.draft, issueDate: '2026-02-30' } };
    const badDue = {
      ...valid,
      draft: { ...valid.draft, payment: { method: 'credito', installments: [{ key: 'x', amount: '799.90', dueDate: 'mañana' }] } },
    };
    expect(parseHistory([badDate, badDue]).discarded).toBe(2);
  });

  it('neutraliza un número de documento manipulado en el CSV', () => {
    const draft = sampleDraft(TODAY);
    const record = issue({ ...draft, customer: { ...draft.customer, docNumber: '=1+1' } });
    expect(salesRegisterCsv([record]).split('\r\n')[1]).toContain(",'=1+1,");
  });
});
