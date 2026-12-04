import type { InvoiceDraft, Item } from '../schemas';
import { sampleDraft } from '../sample';

export const TODAY = '2026-12-04';

export function item(overrides: Partial<Item> = {}): Item {
  return {
    key: 'k1',
    code: 'P-001',
    description: 'Producto de prueba',
    unit: 'NIU',
    quantity: '1',
    unitPrice: '10.00',
    affectation: '10',
    plasticBag: false,
    ...overrides,
  };
}

/** Boleta a cliente sin documento con un solo ítem del importe indicado (precio con IGV). */
export function receipt(total: string, overrides: Partial<InvoiceDraft> = {}): InvoiceDraft {
  return {
    type: '03',
    issueDate: TODAY,
    customer: { docType: '0', docNumber: '', name: '', address: '' },
    items: [item({ unitPrice: total })],
    pricesIncludeIgv: true,
    payment: { method: 'contado', installments: [] },
    ...overrides,
  };
}

export function invoice(overrides: Partial<InvoiceDraft> = {}): InvoiceDraft {
  return { ...sampleDraft(TODAY), ...overrides };
}
