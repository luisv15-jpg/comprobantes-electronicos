import type Big from 'big.js';
import { HALF_UP } from './money';

const UNITS = ['', 'UNO', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE'];
const TEENS = ['DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISÉIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE'];
const TWENTIES = ['VEINTE', 'VEINTIUNO', 'VEINTIDÓS', 'VEINTITRÉS', 'VEINTICUATRO', 'VEINTICINCO', 'VEINTISÉIS', 'VEINTISIETE', 'VEINTIOCHO', 'VEINTINUEVE'];
const TENS = ['', '', '', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
const HUNDREDS = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'];

/** Límite práctico: hasta 999 999 999 999.99 (novecientos noventa y nueve mil millones...). */
const MAX_INTEGER = 999_999_999_999;

/**
 * "Uno" se apocopa delante de MIL y MILLONES: veintiún mil, treinta y un
 * millones, ciento un mil. Al final de la cifra se mantiene: mil uno.
 */
function apocopate(words: string): string {
  if (words.endsWith('VEINTIUNO')) return `${words.slice(0, -'VEINTIUNO'.length)}VEINTIÚN`;
  if (words.endsWith('UNO')) return words.slice(0, -1);
  return words;
}

function tensToWords(n: number): string {
  if (n < 10) return UNITS[n] ?? '';
  if (n < 20) return TEENS[n - 10] ?? '';
  if (n < 30) return TWENTIES[n - 20] ?? '';
  const unit = n % 10;
  const tens = TENS[Math.floor(n / 10)] ?? '';
  return unit === 0 ? tens : `${tens} Y ${UNITS[unit] ?? ''}`;
}

function hundredsToWords(n: number): string {
  if (n === 100) return 'CIEN';
  const hundreds = HUNDREDS[Math.floor(n / 100)] ?? '';
  const rest = tensToWords(n % 100);
  return [hundreds, rest].filter(Boolean).join(' ');
}

/** 0 a 999 999. */
function thousandsToWords(n: number): string {
  const thousands = Math.floor(n / 1000);
  const rest = n % 1000;
  const restWords = rest === 0 ? '' : hundredsToWords(rest);
  if (thousands === 0) return restWords;
  const thousandsWords = thousands === 1 ? 'MIL' : `${apocopate(hundredsToWords(thousands))} MIL`;
  return [thousandsWords, restWords].filter(Boolean).join(' ');
}

/** Entero no negativo en letras, en mayúsculas y con tildes. */
export function integerToWords(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > MAX_INTEGER) {
    throw new RangeError(`No se puede escribir en letras: ${n}`);
  }
  if (n === 0) return 'CERO';
  const millions = Math.floor(n / 1_000_000);
  const rest = n % 1_000_000;
  const restWords = thousandsToWords(rest);
  if (millions === 0) return restWords;
  const millionsWords = millions === 1 ? 'UN MILLÓN' : `${apocopate(thousandsToWords(millions))} MILLONES`;
  return [millionsWords, restWords].filter(Boolean).join(' ');
}

/**
 * Leyenda 1000 del comprobante: "CIENTO VEINTITRÉS CON 45/100 SOLES".
 * El importe se redondea half-up a 2 decimales antes de convertirlo.
 */
export function amountInWords(amount: Big, currencyName = 'SOLES'): string {
  if (amount.lt(0)) throw new RangeError('El importe no puede ser negativo');
  const [integerPart = '0', cents = '00'] = amount.toFixed(2, HALF_UP).split('.');
  return `${integerToWords(Number(integerPart))} CON ${cents}/100 ${currencyName}`;
}


/** true si el importe se puede escribir en letras (hasta 999 999 999 999.99). */
export function isWithinWordsLimit(amount: Big): boolean {
  return amount.gte(0) && amount.round(2, HALF_UP).lt(MAX_INTEGER + 1);
}
