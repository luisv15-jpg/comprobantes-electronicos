import { addDays } from './dates';
import type { Counters, InvoiceDraft, Issuer, Item } from './schemas';

/** Emisor ficticio. 20000000001 es el RUC de pruebas que se usa en el entorno beta de SUNAT. */
export const DEFAULT_ISSUER: Issuer = {
  ruc: '20000000001',
  legalName: 'Ferretería El Tornillo S.A.C.',
  tradeName: 'Ferretería El Tornillo',
  address: 'Av. Túpac Amaru',
  district: 'Independencia',
  province: 'Lima',
  department: 'Lima',
  ubigeo: '150112',
  invoiceSeries: 'F001',
  receiptSeries: 'B001',
};

/** Correlativos ya usados antes de esta demo, para que la numeración no empiece en 1. */
export const DEFAULT_COUNTERS: Counters = { F001: 122, B001: 457 };

export function blankItem(key: string): Item {
  return {
    key,
    code: '',
    description: '',
    unit: 'NIU',
    quantity: '1',
    unitPrice: '',
    affectation: '10',
    plasticBag: false,
  };
}

export function blankDraft(today: string, itemKey: string): InvoiceDraft {
  return {
    type: '01',
    issueDate: today,
    customer: { docType: '6', docNumber: '', name: '', address: '' },
    items: [blankItem(itemKey)],
    pricesIncludeIgv: true,
    payment: { method: 'contado', installments: [] },
  };
}

/**
 * Factura de ejemplo que se abre al entrar: cliente ficticio con RUC de dígito
 * verificador válido, precios de mostrador con IGV y una bolsa con ICBPER.
 * Total: S/ 799.90, al crédito en dos cuotas.
 */
export function sampleDraft(today: string): InvoiceDraft {
  return {
    type: '01',
    issueDate: today,
    customer: {
      docType: '6',
      docNumber: '20948173566',
      name: 'Constructora de Prueba Los Olivos S.A.C.',
      address: 'Av. Carlos Izaguirre, Los Olivos, Lima',
    },
    items: [
      { key: 'ej-1', code: 'CEM-042', description: 'Cemento Portland tipo I x 42.5 kg', unit: 'NIU', quantity: '10', unitPrice: '29.90', affectation: '10', plasticBag: false },
      { key: 'ej-2', code: 'FIE-012', description: 'Fierro corrugado de 1/2" x 9 m', unit: 'NIU', quantity: '12', unitPrice: '38.50', affectation: '10', plasticBag: false },
      { key: 'ej-3', code: 'CLA-030', description: 'Clavos para madera de 3"', unit: 'KGM', quantity: '2.5', unitPrice: '7.80', affectation: '10', plasticBag: false },
      { key: 'ej-4', code: 'SER-CRT', description: 'Servicio de corte de fierro a medida', unit: 'ZZ', quantity: '12', unitPrice: '1.50', affectation: '10', plasticBag: false },
      { key: 'ej-5', code: 'BOL-001', description: 'Bolsa plástica mediana', unit: 'NIU', quantity: '2', unitPrice: '0.20', affectation: '10', plasticBag: true },
    ],
    pricesIncludeIgv: true,
    payment: {
      method: 'credito',
      installments: [
        { key: 'cu-1', amount: '399.95', dueDate: addDays(today, 15) },
        { key: 'cu-2', amount: '399.95', dueDate: addDays(today, 30) },
      ],
    },
  };
}
