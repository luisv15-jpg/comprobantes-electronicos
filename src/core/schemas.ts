import * as z from 'zod/mini';
import { DOCUMENT_TYPE_CODES, IDENTITY_DOC_TYPE_CODES, IGV_AFFECTATION_CODES, UNIT_CODE_LIST } from './catalogs';
import { isValidIsoDate } from './dates';

// Los esquemas describen los datos tal como los escribe el usuario (texto) y
// como se guardan en localStorage. Al leer el historial se validan con ellos,
// porque cualquiera puede editar localStorage desde las herramientas del navegador.
// Se usa zod/mini: la API funcional deja fuera del bundle lo que no se usa.

const text = (max: number) => z.string().check(z.maxLength(max));
const pattern = (regex: RegExp) => z.string().check(z.regex(regex));

export const isoDateSchema = pattern(/^\d{4}-\d{2}-\d{2}$/);
export const isoTimeSchema = pattern(/^\d{2}:\d{2}:\d{2}$/);
export const amountSchema = pattern(/^\d+\.\d{2}$/);
const seriesSchema = pattern(/^[FB][A-Z0-9]{3}$/);
const correlativeSchema = z.int().check(z.minimum(0), z.maximum(99_999_999));

export const documentTypeSchema = z.enum(DOCUMENT_TYPE_CODES);
export const identityDocTypeSchema = z.enum(IDENTITY_DOC_TYPE_CODES);
export const unitCodeSchema = z.enum(UNIT_CODE_LIST);
export const affectationSchema = z.enum(IGV_AFFECTATION_CODES);

export const issuerSchema = z.object({
  ruc: text(11),
  legalName: text(200),
  tradeName: text(200),
  address: text(200),
  district: text(60),
  province: text(60),
  department: text(60),
  ubigeo: text(6),
  invoiceSeries: text(4),
  receiptSeries: text(4),
});
export type Issuer = z.infer<typeof issuerSchema>;

export const customerSchema = z.object({
  docType: identityDocTypeSchema,
  docNumber: text(15),
  name: text(200),
  address: text(200),
});
export type Customer = z.infer<typeof customerSchema>;

export const itemSchema = z.object({
  key: z.string().check(z.minLength(1)),
  code: text(30),
  description: text(500),
  unit: unitCodeSchema,
  quantity: text(30),
  unitPrice: text(30),
  affectation: affectationSchema,
  plasticBag: z.boolean(),
});
export type Item = z.infer<typeof itemSchema>;

export const installmentSchema = z.object({
  key: z.string().check(z.minLength(1)),
  amount: text(30),
  dueDate: text(10),
});
export type Installment = z.infer<typeof installmentSchema>;

export const paymentMethodSchema = z.enum(['contado', 'credito']);
export type PaymentMethod = z.infer<typeof paymentMethodSchema>;

export const paymentSchema = z.object({
  method: paymentMethodSchema,
  installments: z.array(installmentSchema).check(z.maxLength(60)),
});
export type Payment = z.infer<typeof paymentSchema>;

export const draftSchema = z.object({
  type: documentTypeSchema,
  issueDate: isoDateSchema,
  customer: customerSchema,
  items: z.array(itemSchema).check(z.maxLength(200)),
  pricesIncludeIgv: z.boolean(),
  payment: paymentSchema,
});
export type InvoiceDraft = z.infer<typeof draftSchema>;

export const totalsSnapshotSchema = z.object({
  taxed: amountSchema,
  exempt: amountSchema,
  unaffected: amountSchema,
  igv: amountSchema,
  icbper: amountSchema,
  total: amountSchema,
});
export type TotalsSnapshot = z.infer<typeof totalsSnapshotSchema>;

const issuedRecordShape = z.object({
  version: z.literal(1),
  id: pattern(/^[FB][A-Z0-9]{3}-\d{8}$/),
  series: seriesSchema,
  number: correlativeSchema.check(z.minimum(1)),
  issueTime: isoTimeSchema,
  issuedAt: z.string(),
  issuer: issuerSchema,
  draft: draftSchema,
  totals: totalsSnapshotSchema,
});

/**
 * Coherencia que el formato solo no garantiza: el ID corresponde a serie y
 * número, la serie al tipo, y las fechas existen en el calendario.
 */
function isConsistentRecord(record: z.infer<typeof issuedRecordShape>): boolean {
  const { draft } = record;
  const expectedId = `${record.series}-${String(record.number).padStart(8, '0')}`;
  const expectedPrefix = draft.type === '01' ? 'F' : 'B';
  const datesOk =
    isValidIsoDate(draft.issueDate) &&
    (draft.payment.method === 'contado' || draft.payment.installments.every((installment) => isValidIsoDate(installment.dueDate)));
  return record.id === expectedId && record.series.startsWith(expectedPrefix) && datesOk;
}

export const issuedRecordSchema = issuedRecordShape.check(z.refine(isConsistentRecord, 'Registro incoherente'));
export type IssuedRecord = z.infer<typeof issuedRecordSchema>;

/** Último correlativo usado por serie. */
export const countersSchema = z.record(seriesSchema, correlativeSchema);
export type Counters = z.infer<typeof countersSchema>;
