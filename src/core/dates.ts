// Fechas como texto AAAA-MM-DD, igual que en el XML. Se evita Date para
// comparar y sumar días porque Date mezcla la zona horaria del navegador.

const LIMA_TIME_ZONE = 'America/Lima';

function limaParts(now: Date): Record<string, string> {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: LIMA_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  return Object.fromEntries(parts.map((part) => [part.type, part.value]));
}

/**
 * Fecha de hoy en Lima. La fecha de emisión es la del Perú aunque el navegador
 * esté configurado en otra zona horaria.
 */
export function todayInLima(now: Date): string {
  const { year, month, day } = limaParts(now);
  return `${year}-${month}-${day}`;
}

export function timeInLima(now: Date): string {
  const { hour, minute, second } = limaParts(now);
  return `${hour}:${minute}:${second}`;
}

/** true si el texto es una fecha de calendario real (rechaza 2026-02-30). */
export function isValidIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [, year, month, day] = match.map(Number);
  if (year === undefined || month === undefined || day === undefined) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** Suma días a una fecha AAAA-MM-DD (puede ser negativo). */
export function addDays(isoDate: string, days: number): string {
  if (!isValidIsoDate(isoDate)) throw new RangeError(`Fecha inválida: ${isoDate}`);
  const [year = 0, month = 1, day = 1] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

/** Días de `from` a `to` (negativo si `to` es anterior). */
export function daysBetween(from: string, to: string): number {
  if (!isValidIsoDate(from) || !isValidIsoDate(to)) throw new RangeError(`Fechas inválidas: ${from}, ${to}`);
  const MS_PER_DAY = 86_400_000;
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / MS_PER_DAY);
}

/** 2026-12-04 -> 04/12/2026, como se imprime en el Perú. */
export function formatDisplayDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-');
  if (!year || !month || !day) return isoDate;
  return `${day}/${month}/${year}`;
}
