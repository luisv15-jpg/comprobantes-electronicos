import Big from 'big.js';
import { describe, expect, it } from 'vitest';
import { computeLine, computeTotals, icbperFor, type LineInput } from '../calc';
import type { IgvAffectation } from '../catalogs';
import { computeDraftTotals } from '../document';
import { sampleDraft } from '../sample';

function line(quantity: string, unitPrice: string, affectation: IgvAffectation = '10', plasticBag = false): LineInput {
  return { quantity: new Big(quantity), unitPrice: new Big(unitPrice), affectation, plasticBag };
}

const fixed = (value: Big): string => value.toFixed(2);

describe('computeLine con precios sin IGV', () => {
  it('redondea half-up el valor de venta y calcula el IGV sobre el valor ya redondeado', () => {
    const result = computeLine(line('3', '33.333'), false);
    expect(fixed(result.value)).toBe('100.00');
    expect(fixed(result.igv)).toBe('18.00');
    expect(fixed(result.total)).toBe('118.00');
  });

  it('conserva el valor unitario y deriva el precio con IGV a 10 decimales', () => {
    const result = computeLine(line('3', '33.333'), false);
    expect(result.unitValue.toFixed()).toBe('33.333');
    expect(result.unitPrice.toFixed()).toBe('39.33294');
  });

  it('lleva 0.005 a 0.01 y no a 0.00 como haría el redondeo binario', () => {
    const result = computeLine(line('1', '0.005'), false);
    expect(fixed(result.value)).toBe('0.01');
    expect(fixed(result.igv)).toBe('0.00');
    expect(fixed(result.total)).toBe('0.01');
  });
});

describe('computeLine con precios que incluyen IGV', () => {
  it('parte del importe cobrado y le extrae el IGV', () => {
    const result = computeLine(line('3', '29.90'), true);
    expect(fixed(result.total)).toBe('89.70');
    expect(fixed(result.value)).toBe('76.02');
    expect(fixed(result.igv)).toBe('13.68');
  });

  it('mantiene el importe cobrado aun cuando la cantidad por precio tiene más de 2 decimales', () => {
    const result = computeLine(line('3', '33.333'), true);
    expect(fixed(result.total)).toBe('100.00');
    expect(fixed(result.value)).toBe('84.75');
    expect(fixed(result.igv)).toBe('15.25');
  });

  it('calcula el valor unitario sin IGV con 10 decimales', () => {
    const result = computeLine(line('10', '29.90'), true);
    expect(result.unitValue.toFixed()).toBe('25.3389830508');
    expect(result.unitPrice.toFixed(2)).toBe('29.90');
  });
});

describe('computeLine para exonerado e inafecto', () => {
  it.each<IgvAffectation>(['20', '30'])('no calcula IGV en %s aunque los precios incluyan IGV', (affectation) => {
    const result = computeLine(line('2', '50'), true);
    const untaxed = computeLine(line('2', '50', affectation), true);
    expect(fixed(result.igv)).not.toBe('0.00');
    expect(fixed(untaxed.value)).toBe('100.00');
    expect(fixed(untaxed.igv)).toBe('0.00');
    expect(untaxed.unitValue.eq(untaxed.unitPrice)).toBe(true);
  });

  it('redondea 1.005 a 1.01, el caso clásico donde toFixed de JavaScript da 1.00', () => {
    expect((1.005).toFixed(2)).toBe('1.00');
    expect(fixed(computeLine(line('1', '1.005', '20'), false).value)).toBe('1.01');
  });
});

describe('ICBPER', () => {
  it('cobra S/ 0.50 por bolsa fuera de la base del IGV', () => {
    const result = computeLine(line('2', '0.20', '10', true), true);
    expect(fixed(result.value)).toBe('0.34');
    expect(fixed(result.igv)).toBe('0.06');
    expect(fixed(result.icbper)).toBe('1.00');
    expect(fixed(result.total)).toBe('1.40');
  });

  it('multiplica la cantidad de bolsas por el monto fijo', () => {
    expect(fixed(icbperFor(new Big(7)))).toBe('3.50');
    expect(fixed(icbperFor(new Big(0)))).toBe('0.00');
  });

  it('no cobra ICBPER en líneas que no son bolsa', () => {
    expect(fixed(computeLine(line('2', '0.20'), true).icbper)).toBe('0.00');
  });
});

describe('computeTotals', () => {
  it('separa operaciones gravadas, exoneradas e inafectas y suma tributos', () => {
    const lines = [
      computeLine(line('1', '100'), false),
      computeLine(line('2', '50', '20'), false),
      computeLine(line('1', '25.5', '30'), false),
      computeLine(line('3', '0.10', '10', true), false),
    ];
    const totals = computeTotals(lines);
    expect(fixed(totals.taxed)).toBe('100.30');
    expect(fixed(totals.exempt)).toBe('100.00');
    expect(fixed(totals.unaffected)).toBe('25.50');
    expect(fixed(totals.igv)).toBe('18.05');
    expect(fixed(totals.icbper)).toBe('1.50');
    expect(fixed(totals.valueTotal)).toBe('225.80');
    expect(fixed(totals.taxTotal)).toBe('19.55');
    expect(fixed(totals.total)).toBe('245.35');
  });

  it('suma el IGV ya redondeado de cada línea en vez de recalcularlo sobre el total', () => {
    const lines = [0, 1, 2].map(() => computeLine(line('1', '0.10'), false));
    const totals = computeTotals(lines);
    // 3 x round(0.018) = 0.06; sobre el total sería round(0.054) = 0.05.
    expect(fixed(totals.igv)).toBe('0.06');
    expect(fixed(totals.total)).toBe('0.36');
  });

  it('devuelve ceros sin líneas', () => {
    const totals = computeTotals([]);
    expect(fixed(totals.total)).toBe('0.00');
    expect(fixed(totals.igv)).toBe('0.00');
  });

  it('cuadra la factura de ejemplo en S/ 799.90', () => {
    const totals = computeDraftTotals(sampleDraft('2026-12-04'));
    expect(fixed(totals.taxed)).toBe('677.04');
    expect(fixed(totals.igv)).toBe('121.86');
    expect(fixed(totals.icbper)).toBe('1.00');
    expect(fixed(totals.total)).toBe('799.90');
  });
});
