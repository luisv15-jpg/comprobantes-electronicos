import Big from 'big.js';
import { describe, expect, it } from 'vitest';
import { amountInWords, integerToWords, isWithinWordsLimit } from '../amount-in-words';

describe('amountInWords', () => {
  it.each([
    ['0.50', 'CERO CON 50/100 SOLES'],
    ['1', 'UNO CON 00/100 SOLES'],
    ['15', 'QUINCE CON 00/100 SOLES'],
    ['21', 'VEINTIUNO CON 00/100 SOLES'],
    ['100', 'CIEN CON 00/100 SOLES'],
    ['101', 'CIENTO UNO CON 00/100 SOLES'],
    ['1000', 'MIL CON 00/100 SOLES'],
    ['1001', 'MIL UNO CON 00/100 SOLES'],
    ['21000', 'VEINTIÚN MIL CON 00/100 SOLES'],
    ['1000000', 'UN MILLÓN CON 00/100 SOLES'],
    ['2500000.99', 'DOS MILLONES QUINIENTOS MIL CON 99/100 SOLES'],
    ['123.45', 'CIENTO VEINTITRÉS CON 45/100 SOLES'],
    ['799.90', 'SETECIENTOS NOVENTA Y NUEVE CON 90/100 SOLES'],
  ])('%s -> %s', (amount, words) => {
    expect(amountInWords(new Big(amount))).toBe(words);
  });

  it('redondea half-up los céntimos antes de escribir', () => {
    expect(amountInWords(new Big('0.005'))).toBe('CERO CON 01/100 SOLES');
    expect(amountInWords(new Big('999.995'))).toBe('MIL CON 00/100 SOLES');
  });

  it('acepta otro nombre de moneda', () => {
    expect(amountInWords(new Big('2'), 'DÓLARES AMERICANOS')).toBe('DOS CON 00/100 DÓLARES AMERICANOS');
  });

  it('rechaza importes negativos', () => {
    expect(() => amountInWords(new Big('-1'))).toThrow(RangeError);
  });
});

describe('integerToWords', () => {
  it.each([
    [16, 'DIECISÉIS'],
    [22, 'VEINTIDÓS'],
    [26, 'VEINTISÉIS'],
    [30, 'TREINTA'],
    [31, 'TREINTA Y UNO'],
    [115, 'CIENTO QUINCE'],
    [500, 'QUINIENTOS'],
    [999, 'NOVECIENTOS NOVENTA Y NUEVE'],
    [31000, 'TREINTA Y UN MIL'],
    [101000, 'CIENTO UN MIL'],
    [200001, 'DOSCIENTOS MIL UNO'],
    [21000000, 'VEINTIÚN MILLONES'],
    [1000000000, 'MIL MILLONES'],
    [1001000000, 'MIL UN MILLONES'],
    [2000001, 'DOS MILLONES UNO'],
  ])('%i -> %s', (value, words) => {
    expect(integerToWords(value)).toBe(words);
  });

  it('rechaza decimales, negativos y cifras fuera del límite', () => {
    expect(() => integerToWords(1.5)).toThrow(RangeError);
    expect(() => integerToWords(-3)).toThrow(RangeError);
    expect(() => integerToWords(1_000_000_000_000)).toThrow(RangeError);
  });
});

describe('isWithinWordsLimit', () => {
  it('marca el límite de 999 999 999 999.99 considerando el redondeo', () => {
    expect(isWithinWordsLimit(new Big('999999999999.99'))).toBe(true);
    expect(isWithinWordsLimit(new Big('999999999999.995'))).toBe(false);
    expect(isWithinWordsLimit(new Big('-0.01'))).toBe(false);
  });
});
