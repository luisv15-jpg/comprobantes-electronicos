import type { InvoiceDraft } from '../../core/schemas';

const FIXED_LABELS: Readonly<Record<string, string>> = {
  issueDate: 'Fecha de emisión',
  'customer.docType': 'Tipo de documento',
  'customer.docNumber': 'Número de documento',
  'customer.name': 'Nombre o razón social',
  'customer.address': 'Dirección',
  items: 'Detalle',
  'payment.installments': 'Cuotas',
};

const ITEM_FIELDS: Readonly<Record<string, string>> = {
  code: 'Código',
  unit: 'Unidad',
  description: 'Descripción',
  quantity: 'Cantidad',
  unitPrice: 'Precio unitario',
};

const INSTALLMENT_FIELDS: Readonly<Record<string, string>> = {
  amount: 'Monto',
  dueDate: 'Vencimiento',
};

/** Nombre legible del campo para el resumen de errores: "Ítem 2 · Cantidad". */
export function describeField(path: string, draft: InvoiceDraft): string {
  const fixed = FIXED_LABELS[path];
  if (fixed) return fixed;

  const [group, key, field = ''] = path.split('.');
  if (group === 'items') {
    const index = draft.items.findIndex((item) => item.key === key);
    return `Ítem ${index + 1} · ${ITEM_FIELDS[field] ?? field}`;
  }
  if (group === 'installments') {
    const index = draft.payment.installments.findIndex((installment) => installment.key === key);
    return `Cuota ${index + 1} · ${INSTALLMENT_FIELDS[field] ?? field}`;
  }
  return path;
}
