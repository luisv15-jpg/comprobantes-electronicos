import Big from 'big.js';

// Modo de redondeo de big.js: 1 = half-up (0.005 -> 0.01). Se pasa en cada llamada
// para no depender del valor global Big.RM.
export const HALF_UP = 1;

/** Decimales que SUNAT admite en cantidades y valores unitarios. */
export const MAX_UNIT_DECIMALS = 10;

const DECIMAL_PATTERN = /^\d+(\.\d+)?$/;

/**
 * Convierte el texto de un campo numérico en Big. Acepta coma decimal porque
 * es lo que muchos escriben, pero no separadores de miles.
 * Devuelve null si el texto no es un número no negativo válido.
 */
export function parseDecimal(raw: string): Big | null {
  const normalized = raw.trim().replace(',', '.');
  if (!DECIMAL_PATTERN.test(normalized)) return null;
  return new Big(normalized);
}

/** Cantidad de decimales escritos (sin contar ceros a la derecha). */
export function decimalPlaces(value: Big): number {
  const [, fraction = ''] = value.toFixed().split('.');
  return fraction.length;
}

/** Redondeo half-up a 2 decimales, el que se usa en todos los importes. */
export function round2(value: Big): Big {
  return value.round(2, HALF_UP);
}

/** Importe con exactamente 2 decimales, como va en el XML. */
export function toAmount(value: Big): string {
  return value.toFixed(2, HALF_UP);
}

/**
 * Valor unitario para el XML: hasta 10 decimales, sin ceros sobrantes y con
 * al menos 2 decimales (24.5 -> 24.50, 21.949152542372... -> 21.9491525424).
 */
export function toUnitAmount(value: Big, maxDecimals: number = MAX_UNIT_DECIMALS): string {
  const rounded = value.round(maxDecimals, HALF_UP);
  return decimalPlaces(rounded) <= 2 ? rounded.toFixed(2) : rounded.toFixed();
}

/** Cantidad para el XML: sin ceros sobrantes (3, 2.5, 0.125). */
export function toQuantity(value: Big): string {
  return value.round(MAX_UNIT_DECIMALS, HALF_UP).toFixed();
}

/** Importe con separador de miles para mostrar: 1234.5 -> "1,234.50". */
export function formatAmount(value: Big): string {
  const [integer = '0', fraction = '00'] = toAmount(value).split('.');
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${grouped}.${fraction}`;
}

/** Importe con símbolo de moneda: "S/ 1,234.50". */
export function formatMoney(value: Big): string {
  return `S/ ${formatAmount(value)}`;
}

/** Valor unitario para mostrar: entre 2 y 4 decimales. */
export function formatUnitValue(value: Big): string {
  const rounded = value.round(4, HALF_UP);
  const shown = decimalPlaces(rounded) <= 2 ? rounded.toFixed(2) : rounded.toFixed();
  const [integer = '0', fraction = ''] = shown.split('.');
  return `${integer.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${fraction}`;
}

export function sum(values: readonly Big[]): Big {
  return values.reduce((acc, value) => acc.plus(value), new Big(0));
}

export const ZERO = new Big(0);
