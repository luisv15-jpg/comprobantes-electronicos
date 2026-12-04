import { describe, expect, it } from 'vitest';
import {
  documentId,
  formatCorrelative,
  MAX_CORRELATIVE,
  nextCorrelative,
  validateSeries,
  withUsedCorrelative,
  xmlFileName,
} from '../numbering';

describe('formatCorrelative', () => {
  it('rellena con ceros hasta 8 dígitos', () => {
    expect(formatCorrelative(123)).toBe('00000123');
    expect(formatCorrelative(MAX_CORRELATIVE)).toBe('99999999');
  });

  it.each([0, -1, 1.5, 100_000_000])('rechaza %d', (value) => {
    expect(() => formatCorrelative(value)).toThrow(RangeError);
  });
});

describe('identificadores', () => {
  it('arma el ID serie-correlativo', () => {
    expect(documentId('F001', 123)).toBe('F001-00000123');
  });

  it('arma el nombre de archivo RUC-TIPO-SERIE-CORRELATIVO.xml', () => {
    expect(xmlFileName('20000000001', '01', 'F001', 123)).toBe('20000000001-01-F001-00000123.xml');
    expect(xmlFileName('20000000001', '03', 'B001', 458)).toBe('20000000001-03-B001-00000458.xml');
  });
});

describe('nextCorrelative', () => {
  it('continúa desde el contador de la serie', () => {
    expect(nextCorrelative('F001', { F001: 122 }, [])).toBe(123);
  });

  it('usa el historial si tiene un número mayor que el contador', () => {
    const issued = [{ series: 'F001', number: 130 }, { series: 'B001', number: 900 }];
    expect(nextCorrelative('F001', { F001: 122 }, issued)).toBe(131);
  });

  it('empieza en 1 en una serie nueva', () => {
    expect(nextCorrelative('F002', { F001: 122 }, [])).toBe(1);
  });

  it('falla cuando la serie llegó al último correlativo', () => {
    expect(() => nextCorrelative('F001', { F001: MAX_CORRELATIVE }, [])).toThrow(/serie nueva/);
  });
});

describe('withUsedCorrelative', () => {
  it('devuelve un objeto nuevo sin tocar el original', () => {
    const counters = { F001: 122 };
    const updated = withUsedCorrelative(counters, 'F001', 123);
    expect(updated).toEqual({ F001: 123 });
    expect(counters).toEqual({ F001: 122 });
  });

  it('nunca retrocede el contador', () => {
    expect(withUsedCorrelative({ F001: 200 }, 'F001', 150)).toEqual({ F001: 200 });
  });
});

describe('validateSeries', () => {
  it('acepta F### para factura y B### para boleta', () => {
    expect(validateSeries('01', 'F001')).toBeNull();
    expect(validateSeries('03', 'B0A1')).toBeNull();
  });

  it('rechaza el prefijo cruzado o un largo distinto de 4', () => {
    expect(validateSeries('01', 'B001')).toMatch(/empieza con F/);
    expect(validateSeries('03', 'B01')).toMatch(/empieza con B/);
    expect(validateSeries('03', 'b001')).toMatch(/empieza con B/);
  });
});
