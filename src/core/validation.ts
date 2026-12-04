import Big from 'big.js';
import { isWithinWordsLimit } from './amount-in-words';
import { computeLine, type DocumentTotals } from './calc';
import { RECEIPT_IDENTIFICATION_THRESHOLD } from './catalogs';
import { isValidIsoDate } from './dates';
import { validateIdentityNumber, validateRuc } from './identity';
import { decimalPlaces, formatMoney, MAX_UNIT_DECIMALS, parseDecimal } from './money';
import { validateSeries } from './numbering';
import { validateInstallments } from './payment';
import type { InvoiceDraft, Issuer, Item } from './schemas';
import type { ValidationIssue } from './validation-types';

export type { ValidationIssue } from './validation-types';

export const ITEMS_FIELD = 'items';
export const itemField = (key: string, field: 'code' | 'description' | 'quantity' | 'unitPrice' | 'unit'): string =>
  `items.${key}.${field}`;

const RECEIPT_THRESHOLD = new Big(RECEIPT_IDENTIFICATION_THRESHOLD);

function issue(field: string, message: string): ValidationIssue {
  return { field, message };
}

/** La boleta de más de S/ 700 debe identificar al cliente (nombre y documento). */
export function receiptNeedsIdentification(total: Big): boolean {
  return total.gt(RECEIPT_THRESHOLD);
}

/** Reglas del tipo de documento del cliente según el comprobante. */
function docTypeError(draft: InvoiceDraft, total: Big): string | null {
  const { docType } = draft.customer;
  if (draft.type === '01' && docType !== '6') return 'La factura se emite a un RUC. Elige RUC o cambia a boleta.';
  if (draft.type === '03' && docType === '0' && receiptNeedsIdentification(total)) {
    return `La boleta supera ${formatMoney(RECEIPT_THRESHOLD)}: identifica al cliente con DNI, carné de extranjería o RUC.`;
  }
  return null;
}

function nameError(draft: InvoiceDraft): string | null {
  const { customer } = draft;
  if (customer.docType === '0' || customer.name.trim() !== '') return null;
  return draft.type === '01' ? 'Escribe la razón social del cliente.' : 'Escribe el nombre del cliente.';
}

/** Errores del cliente en el orden de los campos: tipo, número, nombre y dirección. */
export function validateCustomer(draft: InvoiceDraft, total: Big): ValidationIssue[] {
  const { customer } = draft;
  const addressMissing = draft.type === '01' && customer.address.trim() === '';
  const checks: Array<[string, string | null]> = [
    ['customer.docType', docTypeError(draft, total)],
    ['customer.docNumber', validateIdentityNumber(customer.docType, customer.docNumber)],
    ['customer.name', nameError(draft)],
    ['customer.address', addressMissing ? 'La factura exige la dirección fiscal del cliente.' : null],
  ];
  return checks.flatMap(([field, message]) => (message ? [issue(field, message)] : []));
}

function quantityError(item: Item): string | null {
  const quantity = parseDecimal(item.quantity);
  if (item.quantity.trim() === '') return 'Escribe la cantidad.';
  if (quantity === null) return 'Escribe una cantidad válida, por ejemplo 2 o 2.5.';
  if (quantity.lte(0)) return 'La cantidad debe ser mayor que cero.';
  if (decimalPlaces(quantity) > MAX_UNIT_DECIMALS) return 'Usa hasta 10 decimales.';
  if (item.plasticBag && decimalPlaces(quantity) > 0) return 'Las bolsas se cuentan por unidad: usa un número entero.';
  return null;
}

function unitPriceError(item: Item): string | null {
  const price = parseDecimal(item.unitPrice);
  if (item.unitPrice.trim() === '') return 'Escribe el precio unitario.';
  if (price === null) return 'Escribe un precio válido, por ejemplo 25.90.';
  if (price.lte(0)) return 'El precio debe ser mayor que cero; la demo no emite operaciones gratuitas.';
  if (decimalPlaces(price) > MAX_UNIT_DECIMALS) return 'Usa hasta 10 decimales.';
  return null;
}

/**
 * Con cantidad y precio válidos, la línea aún puede redondear a S/ 0.00
 * (0.0001 x 0.01). Una operación onerosa con valor cero no es válida.
 */
function zeroLineError(item: Item, pricesIncludeIgv: boolean): string | null {
  const quantity = parseDecimal(item.quantity);
  const unitPrice = parseDecimal(item.unitPrice);
  if (!quantity || !unitPrice) return null;
  const { value } = computeLine({ quantity, unitPrice, affectation: item.affectation, plasticBag: false }, pricesIncludeIgv);
  return value.lte(0) ? 'Con esta cantidad y precio la línea suma S/ 0.00; revisa los valores.' : null;
}

function itemIssues(item: Item, pricesIncludeIgv: boolean): ValidationIssue[] {
  const priceError = unitPriceError(item);
  const checks: Array<[string, string | null]> = [
    [itemField(item.key, 'description'), item.description.trim() === '' ? 'Describe el producto o servicio.' : null],
    [itemField(item.key, 'unit'), item.plasticBag && item.unit !== 'NIU' ? 'Las bolsas se cuentan por unidad: elige NIU.' : null],
    [itemField(item.key, 'quantity'), quantityError(item)],
    [itemField(item.key, 'unitPrice'), priceError ?? zeroLineError(item, pricesIncludeIgv)],
  ];
  return checks.flatMap(([field, message]) => (message ? [issue(field, message)] : []));
}

export function validateItems(draft: InvoiceDraft, total: Big): ValidationIssue[] {
  if (draft.items.length === 0) return [issue(ITEMS_FIELD, 'Agrega al menos un ítem.')];
  const issues = draft.items.flatMap((item) => itemIssues(item, draft.pricesIncludeIgv));
  if (!isWithinWordsLimit(total)) {
    issues.push(issue(ITEMS_FIELD, 'El importe total supera el máximo que admite el comprobante.'));
  }
  return issues;
}

export function validateIssueDate(issueDate: string, today: string): ValidationIssue[] {
  if (!isValidIsoDate(issueDate)) return [issue('issueDate', 'Elige una fecha de emisión válida.')];
  if (issueDate > today) return [issue('issueDate', 'La fecha de emisión no puede ser posterior a hoy.')];
  return [];
}

/**
 * Todas las reglas del comprobante, en el orden en que aparecen los campos en
 * el formulario: así el resumen de errores sigue el mismo recorrido.
 */
export function validateDraft(draft: InvoiceDraft, totals: DocumentTotals, today: string): ValidationIssue[] {
  const paymentIssues =
    draft.payment.method === 'credito'
      ? validateInstallments(draft.payment.installments, totals.total, draft.issueDate)
      : [];
  return [
    ...validateIssueDate(draft.issueDate, today),
    ...validateCustomer(draft, totals.total),
    ...validateItems(draft, totals.total),
    ...paymentIssues,
  ];
}

function requiredText(field: keyof Issuer, value: string, message: string): ValidationIssue[] {
  return value.trim() === '' ? [issue(`issuer.${field}`, message)] : [];
}

/** Datos del emisor que se configuran una vez. */
export function validateIssuer(issuer: Issuer): ValidationIssue[] {
  const rucError = validateRuc(issuer.ruc);
  const invoiceSeriesError = validateSeries('01', issuer.invoiceSeries);
  const receiptSeriesError = validateSeries('03', issuer.receiptSeries);
  return [
    ...(rucError ? [issue('issuer.ruc', rucError)] : []),
    ...requiredText('legalName', issuer.legalName, 'Escribe la razón social del emisor.'),
    ...requiredText('address', issuer.address, 'Escribe la dirección fiscal.'),
    ...requiredText('district', issuer.district, 'Escribe el distrito.'),
    ...requiredText('province', issuer.province, 'Escribe la provincia.'),
    ...requiredText('department', issuer.department, 'Escribe el departamento.'),
    ...(/^\d{6}$/.test(issuer.ubigeo) ? [] : [issue('issuer.ubigeo', 'El ubigeo tiene 6 dígitos (Independencia, Lima: 150112).')]),
    ...(invoiceSeriesError ? [issue('issuer.invoiceSeries', invoiceSeriesError)] : []),
    ...(receiptSeriesError ? [issue('issuer.receiptSeries', receiptSeriesError)] : []),
  ];
}

/** Emisor tal como se guarda: sin espacios sobrantes y series en mayúsculas. */
export function normalizeIssuer(issuer: Issuer): Issuer {
  const trimmed = Object.fromEntries(Object.entries(issuer).map(([key, value]) => [key, value.trim()])) as Issuer;
  return {
    ...trimmed,
    invoiceSeries: trimmed.invoiceSeries.toUpperCase(),
    receiptSeries: trimmed.receiptSeries.toUpperCase(),
  };
}

/** Agrupa los errores por campo; si un campo tiene varios, se muestra el primero. */
export function issuesByField(issues: readonly ValidationIssue[]): Readonly<Record<string, string>> {
  const map: Record<string, string> = {};
  for (const { field, message } of issues) {
    if (!(field in map)) map[field] = message;
  }
  return map;
}
