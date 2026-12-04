import Big from 'big.js';
import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, formatDisplayDate, isValidIsoDate, timeInLima, todayInLima } from '../dates';
import { decimalPlaces, formatAmount, formatMoney, formatUnitValue, parseDecimal, toQuantity, toUnitAmount } from '../money';

describe('fechas en hora de Lima', () => {
  it('usa la fecha del Perú aunque en UTC ya sea el día siguiente', () => {
    const now = new Date('2026-12-05T03:00:00Z');
    expect(todayInLima(now)).toBe('2026-12-04');
    expect(timeInLima(now)).toBe('22:00:00');
  });

  it('valida fechas de calendario reales', () => {
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('04/12/2026')).toBe(false);
  });

  it('suma días cruzando meses y años', () => {
    expect(addDays('2026-12-25', 15)).toBe('2027-01-09');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(() => addDays('2026-02-30', 1)).toThrow(RangeError);
  });

  it('muestra las fechas como dd/mm/aaaa', () => {
    expect(formatDisplayDate('2026-12-04')).toBe('04/12/2026');
    expect(formatDisplayDate('')).toBe('');
  });
});

describe('importes', () => {
  it('lee números con punto o coma decimal', () => {
    expect(parseDecimal('12.5')?.toFixed()).toBe('12.5');
    expect(parseDecimal(' 12,5 ')?.toFixed()).toBe('12.5');
  });

  it.each(['', '-1', '1,234.50', '1e3', '.5', 'abc'])('rechaza %j', (raw) => {
    expect(parseDecimal(raw)).toBeNull();
  });

  it('cuenta decimales significativos', () => {
    expect(decimalPlaces(new Big('2.500'))).toBe(1);
    expect(decimalPlaces(new Big('3'))).toBe(0);
  });

  it('formatea importes con separador de miles', () => {
    expect(formatAmount(new Big('1234567.5'))).toBe('1,234,567.50');
    expect(formatAmount(new Big('0.005'))).toBe('0.01');
    expect(formatMoney(new Big('799.9'))).toBe('S/ 799.90');
  });

  it('escribe valores unitarios con 2 a 10 decimales para el XML', () => {
    expect(toUnitAmount(new Big('24.5'))).toBe('24.50');
    expect(toUnitAmount(new Big('29.9').div(1.18))).toBe('25.3389830508');
    expect(toQuantity(new Big('2.500'))).toBe('2.5');
  });

  it('muestra valores unitarios con 2 a 4 decimales, sin ceros sobrantes', () => {
    expect(formatUnitValue(new Big('25.3389830508'))).toBe('25.339');
    expect(formatUnitValue(new Big('21.9491525424'))).toBe('21.9492');
    expect(formatUnitValue(new Big('1500'))).toBe('1,500.00');
  });
});

describe('daysBetween', () => {
  it('cuenta días de calendario en ambos sentidos', () => {
    expect(daysBetween('2026-11-20', '2026-12-04')).toBe(14);
    expect(daysBetween('2026-12-04', '2026-11-20')).toBe(-14);
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
  });

  it('rechaza fechas inválidas', () => {
    expect(() => daysBetween('2026-02-30', '2026-03-01')).toThrow(RangeError);
  });
});
