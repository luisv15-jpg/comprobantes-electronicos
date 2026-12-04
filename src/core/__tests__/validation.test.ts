import { describe, expect, it } from 'vitest';
import { computeDraftTotals, customerDisplayName } from '../document';
import { blankDraft, blankItem, DEFAULT_ISSUER } from '../sample';
import type { InvoiceDraft } from '../schemas';
import { issuesByField, normalizeIssuer, receiptNeedsIdentification, validateDraft, validateIssuer } from '../validation';
import { invoice, item, receipt, TODAY } from './fixtures';
import Big from 'big.js';

function fieldsWithErrors(draft: InvoiceDraft, today = TODAY): Record<string, string> {
  return { ...issuesByField(validateDraft(draft, computeDraftTotals(draft), today)) };
}

describe('factura', () => {
  it('la factura de ejemplo está lista para emitir', () => {
    expect(fieldsWithErrors(invoice())).toEqual({});
  });

  it('exige que el cliente tenga RUC', () => {
    const draft = invoice({ customer: { docType: '1', docNumber: '45678912', name: 'Rosa Quispe', address: 'Jr. Ica, Lima' } });
    expect(fieldsWithErrors(draft)['customer.docType']).toMatch(/se emite a un RUC/);
  });

  it('exige la dirección del cliente', () => {
    const draft = invoice({ customer: { ...invoice().customer, address: '  ' } });
    expect(fieldsWithErrors(draft)['customer.address']).toMatch(/dirección fiscal/);
  });

  it('valida el RUC del cliente y pide la razón social', () => {
    const draft = invoice({ customer: { docType: '6', docNumber: '20948173567', name: '', address: 'Lima' } });
    const errors = fieldsWithErrors(draft);
    expect(errors['customer.docNumber']).toMatch(/verificador/);
    expect(errors['customer.name']).toMatch(/razón social/);
  });
});

describe('boleta', () => {
  it('de S/ 700.00 exactos se emite sin identificar al cliente', () => {
    expect(fieldsWithErrors(receipt('700.00'))).toEqual({});
  });

  it('de más de S/ 700 exige identificar al cliente', () => {
    expect(fieldsWithErrors(receipt('700.01'))['customer.docType']).toMatch(/supera S\/ 700.00/);
  });

  it('de más de S/ 700 se emite si el cliente tiene DNI y nombre', () => {
    const draft = receipt('1250.00', { customer: { docType: '1', docNumber: '45678912', name: 'Rosa Quispe', address: '' } });
    expect(fieldsWithErrors(draft)).toEqual({});
  });

  it('con documento exige el nombre del cliente', () => {
    const draft = receipt('20.00', { customer: { docType: '1', docNumber: '45678912', name: '', address: '' } });
    expect(fieldsWithErrors(draft)['customer.name']).toBe('Escribe el nombre del cliente.');
  });

  it('sin documento se imprime a nombre de clientes varios', () => {
    expect(customerDisplayName(receipt('10').customer)).toBe('CLIENTES VARIOS');
  });

  it('compara el umbral con el total, incluido el ICBPER', () => {
    expect(receiptNeedsIdentification(new Big('700'))).toBe(false);
    const draft = receipt('699.90', { items: [item({ unitPrice: '699.90' }), item({ key: 'b', unitPrice: '0.10', plasticBag: true })] });
    expect(fieldsWithErrors(draft)['customer.docType']).toBeDefined();
  });
});

describe('ítems', () => {
  it('pide al menos un ítem', () => {
    expect(fieldsWithErrors(receipt('1', { items: [] }))['items']).toMatch(/al menos un ítem/);
  });

  it.each([
    [{ description: ' ' }, 'items.k1.description', /Describe/],
    [{ quantity: '' }, 'items.k1.quantity', /Escribe la cantidad/],
    [{ quantity: 'dos' }, 'items.k1.quantity', /cantidad válida/],
    [{ quantity: '0' }, 'items.k1.quantity', /mayor que cero/],
    [{ quantity: '1.12345678901' }, 'items.k1.quantity', /10 decimales/],
    [{ quantity: '1.5', plasticBag: true }, 'items.k1.quantity', /número entero/],
    [{ unitPrice: '' }, 'items.k1.unitPrice', /precio unitario/],
    [{ unitPrice: '1.234,50' }, 'items.k1.unitPrice', /precio válido/],
    [{ unitPrice: '0.00' }, 'items.k1.unitPrice', /mayor que cero/],
    [{ unitPrice: '0.12345678901' }, 'items.k1.unitPrice', /10 decimales/],
  ])('marca %o en %s', (overrides, field, message) => {
    const draft = receipt('10', { items: [item(overrides)] });
    expect(fieldsWithErrors(draft)[field]).toMatch(message);
  });

  it('acepta coma decimal en la cantidad', () => {
    expect(fieldsWithErrors(receipt('10', { items: [item({ quantity: '2,5', unit: 'KGM' })] }))).toEqual({});
  });

  it('rechaza un total que no se puede escribir en letras', () => {
    const draft = receipt('1', { items: [item({ quantity: '9999999', unitPrice: '999999999' })] });
    expect(fieldsWithErrors(draft)['items']).toMatch(/supera el máximo/);
  });
});

describe('fecha de emisión', () => {
  it('no puede ser posterior a hoy', () => {
    expect(fieldsWithErrors(receipt('10', { issueDate: '2026-12-05' }))['issueDate']).toMatch(/posterior a hoy/);
  });

  it('debe ser una fecha real', () => {
    expect(fieldsWithErrors(receipt('10', { issueDate: '2026-02-30' }))['issueDate']).toMatch(/válida/);
  });
});

describe('crédito', () => {
  it('valida las cuotas solo cuando la forma de pago es crédito', () => {
    const draft = receipt('10', { payment: { method: 'contado', installments: [{ key: 'c', amount: 'x', dueDate: '' }] } });
    expect(fieldsWithErrors(draft)).toEqual({});
  });

  it('reporta las cuotas que no suman el total', () => {
    const draft = invoice({
      payment: { method: 'credito', installments: [{ key: 'c1', amount: '500.00', dueDate: '2027-01-04' }] },
    });
    expect(fieldsWithErrors(draft)['payment.installments']).toMatch(/suman S\/ 500.00 y el total es S\/ 799.90/);
  });
});

describe('issuesByField', () => {
  it('se queda con el primer mensaje de cada campo', () => {
    const map = issuesByField([
      { field: 'a', message: 'primero' },
      { field: 'a', message: 'segundo' },
      { field: 'b', message: 'otro' },
    ]);
    expect(map).toEqual({ a: 'primero', b: 'otro' });
  });
});

describe('validateIssuer', () => {
  it('acepta el emisor por defecto', () => {
    expect(validateIssuer(DEFAULT_ISSUER)).toEqual([]);
  });

  it('marca RUC, ubigeo, series y campos vacíos', () => {
    const issues = validateIssuer({
      ...DEFAULT_ISSUER,
      ruc: '20000000002',
      legalName: '',
      ubigeo: '15011',
      invoiceSeries: 'B001',
      receiptSeries: 'b001',
    });
    const fields = issues.map((issue) => issue.field);
    expect(fields).toEqual(['issuer.ruc', 'issuer.legalName', 'issuer.ubigeo', 'issuer.invoiceSeries', 'issuer.receiptSeries']);
  });
});

describe('orden de los errores', () => {
  it('sigue el recorrido del formulario para el resumen', () => {
    const draft = invoice({ customer: { docType: '1', docNumber: '123', name: '', address: '' } });
    const fields = validateDraft(draft, computeDraftTotals(draft), TODAY).map((issue) => issue.field);
    expect(fields).toEqual(['customer.docType', 'customer.docNumber', 'customer.name', 'customer.address']);
  });
});

describe('líneas que redondean a cero y bolsas', () => {
  it('rechaza una línea cuyo valor redondea a S/ 0.00', () => {
    const draft = receipt('10', { items: [item({ quantity: '0.0001', unitPrice: '0.01' })] });
    expect(fieldsWithErrors(draft)['items.k1.unitPrice']).toMatch(/suma S\/ 0.00/);
  });

  it('exige la unidad NIU en una línea de bolsas', () => {
    const draft = receipt('10', { items: [item({ unit: 'KGM', plasticBag: true })] });
    expect(fieldsWithErrors(draft)['items.k1.unit']).toMatch(/elige NIU/);
  });
});

describe('normalizeIssuer', () => {
  it('recorta espacios y pasa las series a mayúsculas', () => {
    const normalized = normalizeIssuer({ ...DEFAULT_ISSUER, ruc: ' 20000000001 ', invoiceSeries: 'f002 ', legalName: ' Ferretería ' });
    expect(normalized.ruc).toBe('20000000001');
    expect(normalized.invoiceSeries).toBe('F002');
    expect(normalized.legalName).toBe('Ferretería');
  });
});

describe('borrador en blanco', () => {
  it('abre como factura al contado con un ítem vacío y pide completar lo esencial', () => {
    const draft = blankDraft(TODAY, 'nuevo');
    expect(draft.type).toBe('01');
    expect(draft.payment.method).toBe('contado');
    expect(blankItem('x').quantity).toBe('1');
    expect(Object.keys(fieldsWithErrors(draft))).toEqual([
      'customer.docNumber',
      'customer.name',
      'customer.address',
      'items.nuevo.description',
      'items.nuevo.unitPrice',
    ]);
  });
});
