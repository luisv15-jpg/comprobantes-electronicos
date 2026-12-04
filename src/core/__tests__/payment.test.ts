import Big from 'big.js';
import { describe, expect, it } from 'vitest';
import { splitEvenly, validateInstallments } from '../payment';
import type { Installment } from '../schemas';

const ISSUE_DATE = '2026-12-04';
const total = new Big('799.90');

function cuota(key: string, amount: string, dueDate: string): Installment {
  return { key, amount, dueDate };
}

describe('validateInstallments', () => {
  it('acepta cuotas que suman el total con vencimientos posteriores', () => {
    const installments = [cuota('a', '399.95', '2026-12-19'), cuota('b', '399.95', '2027-01-03')];
    expect(validateInstallments(installments, total, ISSUE_DATE)).toEqual([]);
  });

  it('pide al menos una cuota', () => {
    expect(validateInstallments([], total, ISSUE_DATE)).toEqual([
      { field: 'payment.installments', message: 'Agrega al menos una cuota para la venta al crédito.' },
    ]);
  });

  it('indica cuánto falta cuando las cuotas no suman el total', () => {
    const [issue] = validateInstallments([cuota('a', '400.00', '2026-12-19'), cuota('b', '399.00', '2027-01-03')], total, ISSUE_DATE);
    expect(issue?.field).toBe('payment.installments');
    expect(issue?.message).toBe('Las cuotas suman S/ 799.00 y el total es S/ 799.90; ajusta S/ 0.90.');
  });

  it('también avisa cuando las cuotas se pasan del total', () => {
    const [issue] = validateInstallments([cuota('a', '800.00', '2026-12-19')], total, ISSUE_DATE);
    expect(issue?.message).toMatch(/ajusta S\/ 0.10/);
  });

  it('rechaza un vencimiento igual o anterior a la emisión', () => {
    const issues = validateInstallments(
      [cuota('a', '400.00', ISSUE_DATE), cuota('b', '399.90', '2026-12-01')],
      total,
      ISSUE_DATE,
    );
    expect(issues.map((issue) => issue.field)).toEqual(['installments.a.dueDate', 'installments.b.dueDate']);
    expect(issues[0]?.message).toMatch(/posterior a la emisión \(04\/12\/2026\)/);
  });

  it('valida cada monto antes de comparar la suma', () => {
    const issues = validateInstallments(
      [cuota('a', '', '2026-12-19'), cuota('b', 'abc', '2026-12-19'), cuota('c', '0', '2026-12-19'), cuota('d', '10.005', '2026-12-19')],
      total,
      ISSUE_DATE,
    );
    expect(issues.map((issue) => issue.message)).toEqual([
      'Escribe el monto de la cuota.',
      'Escribe un monto válido, por ejemplo 350.00.',
      'El monto debe ser mayor que cero.',
      'Usa hasta 2 decimales.',
    ]);
  });

  it('pide la fecha cuando falta', () => {
    const [issue] = validateInstallments([cuota('a', '799.90', '')], total, ISSUE_DATE);
    expect(issue).toEqual({ field: 'installments.a.dueDate', message: 'Elige la fecha de vencimiento.' });
  });
});

describe('splitEvenly', () => {
  const asText = (values: Big[]): string[] => values.map((value) => value.toFixed(2));

  it('deja los céntimos sobrantes en la última cuota', () => {
    expect(asText(splitEvenly(new Big(100), 3))).toEqual(['33.33', '33.33', '33.34']);
  });

  it('reparte exacto cuando se puede', () => {
    expect(asText(splitEvenly(total, 2))).toEqual(['399.95', '399.95']);
  });

  it('con una cuota devuelve el total', () => {
    expect(asText(splitEvenly(total, 1))).toEqual(['799.90']);
  });

  it('la suma siempre es el total', () => {
    const parts = splitEvenly(new Big('1000.01'), 7);
    expect(parts.reduce((acc, part) => acc.plus(part), new Big(0)).toFixed(2)).toBe('1000.01');
  });

  it('rechaza cero cuotas', () => {
    expect(() => splitEvenly(total, 0)).toThrow(RangeError);
  });
});
