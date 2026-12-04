// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { computeDocument } from '../document';
import { DEFAULT_ISSUER, sampleDraft } from '../sample';
import type { InvoiceDraft } from '../schemas';
import { buildInvoiceXml } from '../xml/ubl-invoice';
import { NAMESPACES, XML_DECLARATION, type XmlTools } from '../xml/xml-tree';
import { item, receipt, TODAY } from './fixtures';

const tools: XmlTools = {
  implementation: document.implementation,
  serialize: (doc) => new XMLSerializer().serializeToString(doc),
};

function build(draft: InvoiceDraft, number = 123): { xml: string; doc: Document } {
  const series = draft.type === '01' ? 'F001' : 'B001';
  const computed = computeDocument(draft, DEFAULT_ISSUER, { series, number }, '10:30:00');
  const xml = buildInvoiceXml(computed, tools);
  return { xml, doc: new DOMParser().parseFromString(xml, 'application/xml') };
}

const cbc = (scope: Document | Element, name: string): Element[] =>
  Array.from(scope.getElementsByTagNameNS(NAMESPACES.cbc, name));
const cac = (scope: Document | Element, name: string): Element[] =>
  Array.from(scope.getElementsByTagNameNS(NAMESPACES.cac, name));
const text = (element: Element | undefined): string => element?.textContent ?? '';
/** Hijo directo con ese nombre local, para no confundir los cbc:ID anidados. */
const child = (scope: Element, localName: string): Element | undefined =>
  Array.from(scope.children).find((element) => element.localName === localName);

describe('XML UBL 2.1 de la factura de ejemplo', () => {
  const { xml, doc } = build(sampleDraft(TODAY));
  const root = doc.documentElement;

  it('es XML bien formado con declaración UTF-8', () => {
    expect(xml.startsWith(`${XML_DECLARATION}\n<Invoice`)).toBe(true);
    expect(doc.getElementsByTagName('parsererror')).toHaveLength(0);
  });

  it('declara los namespaces de UBL en la raíz', () => {
    expect(root.localName).toBe('Invoice');
    expect(root.namespaceURI).toBe(NAMESPACES['']);
    for (const prefix of ['cac', 'cbc', 'ds', 'ext'] as const) {
      expect(root.getAttribute(`xmlns:${prefix}`)).toBe(NAMESPACES[prefix]);
    }
  });

  it('deja vacío el ExtensionContent donde iría la firma', () => {
    const content = doc.getElementsByTagNameNS(NAMESPACES.ext, 'ExtensionContent');
    expect(content).toHaveLength(1);
    expect(content[0]?.childNodes).toHaveLength(0);
    expect(xml).toContain('<ext:ExtensionContent/>');
  });

  it('lleva la cabecera que pide SUNAT', () => {
    expect(text(child(root, 'UBLVersionID'))).toBe('2.1');
    expect(text(child(root, 'CustomizationID'))).toBe('2.0');
    expect(text(child(root, 'ID'))).toBe('F001-00000123');
    expect(text(child(root, 'IssueDate'))).toBe('2026-12-04');
    expect(text(child(root, 'IssueTime'))).toBe('10:30:00');
    const typeCode = child(root, 'InvoiceTypeCode');
    expect(text(typeCode)).toBe('01');
    expect(typeCode?.getAttribute('listID')).toBe('0101');
    expect(text(child(root, 'DocumentCurrencyCode'))).toBe('PEN');
  });

  it('incluye el monto en letras como leyenda 1000', () => {
    const note = child(root, 'Note');
    expect(note?.getAttribute('languageLocaleID')).toBe('1000');
    expect(text(note)).toBe('SETECIENTOS NOVENTA Y NUEVE CON 90/100 SOLES');
  });

  it('identifica emisor y cliente con el catálogo 06', () => {
    const supplierId = cbc(cac(doc, 'AccountingSupplierParty')[0]!, 'ID')[0];
    expect(text(supplierId)).toBe('20000000001');
    expect(supplierId?.getAttribute('schemeID')).toBe('6');
    const customer = cac(doc, 'AccountingCustomerParty')[0]!;
    expect(text(cbc(customer, 'ID')[0])).toBe('20948173566');
    expect(text(cbc(customer, 'RegistrationName')[0])).toBe('Constructora de Prueba Los Olivos S.A.C.');
    expect(text(cbc(customer, 'Line')[0])).toBe('Av. Carlos Izaguirre, Los Olivos, Lima');
  });

  it('describe el crédito con el monto pendiente y cada cuota', () => {
    const terms = cac(doc, 'PaymentTerms').map((term) => ({
      means: text(cbc(term, 'PaymentMeansID')[0]),
      amount: text(cbc(term, 'Amount')[0]),
      due: text(cbc(term, 'PaymentDueDate')[0]),
    }));
    expect(terms).toEqual([
      { means: 'Credito', amount: '799.90', due: '' },
      { means: 'Cuota001', amount: '399.95', due: '2026-12-19' },
      { means: 'Cuota002', amount: '399.95', due: '2027-01-03' },
    ]);
  });

  it('totaliza tributos con subtotales de IGV e ICBPER', () => {
    const taxTotal = child(root, 'TaxTotal')!;
    expect(text(child(taxTotal, 'TaxAmount'))).toBe('122.86');
    const subtotals = Array.from(taxTotal.children).filter((element) => element.localName === 'TaxSubtotal');
    const summary = subtotals.map((subtotal) => ({
      scheme: text(cbc(subtotal, 'ID')[0]),
      taxType: text(cbc(subtotal, 'TaxTypeCode')[0]),
      taxable: text(cbc(subtotal, 'TaxableAmount')[0]),
      tax: text(cbc(subtotal, 'TaxAmount')[0]),
    }));
    expect(summary).toEqual([
      { scheme: '1000', taxType: 'VAT', taxable: '677.04', tax: '121.86' },
      { scheme: '7152', taxType: 'OTH', taxable: '', tax: '1.00' },
    ]);
  });

  it('cierra con LegalMonetaryTotal', () => {
    const totals = child(root, 'LegalMonetaryTotal')!;
    expect(text(child(totals, 'LineExtensionAmount'))).toBe('677.04');
    expect(text(child(totals, 'TaxInclusiveAmount'))).toBe('799.90');
    expect(text(child(totals, 'PayableAmount'))).toBe('799.90');
    expect(child(totals, 'PayableAmount')?.getAttribute('currencyID')).toBe('PEN');
  });

  it('detalla cada línea con precio de referencia, impuestos, ítem y valor unitario', () => {
    const lines = cac(doc, 'InvoiceLine');
    expect(lines).toHaveLength(5);
    const first = lines[0]!;
    const quantity = child(first, 'InvoicedQuantity');
    expect(text(quantity)).toBe('10');
    expect(quantity?.getAttribute('unitCode')).toBe('NIU');
    expect(text(child(first, 'LineExtensionAmount'))).toBe('253.39');
    const reference = cac(first, 'AlternativeConditionPrice')[0]!;
    expect(text(child(reference, 'PriceAmount'))).toBe('29.90');
    expect(text(child(reference, 'PriceTypeCode'))).toBe('01');
    expect(text(cbc(first, 'TaxExemptionReasonCode')[0])).toBe('10');
    expect(text(cbc(first, 'Percent')[0])).toBe('18.00');
    expect(text(cbc(first, 'Description')[0])).toBe('Cemento Portland tipo I x 42.5 kg');
    expect(text(child(child(first, 'Price')!, 'PriceAmount'))).toBe('25.3389830508');
  });

  it('agrega el ICBPER en la línea de la bolsa con cantidad y monto por unidad', () => {
    const bag = cac(doc, 'InvoiceLine')[4]!;
    const lineTax = child(bag, 'TaxTotal')!;
    expect(text(child(lineTax, 'TaxAmount'))).toBe('1.06');
    expect(text(cbc(lineTax, 'BaseUnitMeasure')[0])).toBe('2');
    expect(text(cbc(lineTax, 'PerUnitAmount')[0])).toBe('0.50');
  });
});

describe('XML con otras combinaciones', () => {
  it('escapa & y < del texto libre sin romper el documento', () => {
    const draft = sampleDraft(TODAY);
    const name = 'Fierros & Aceros <Norte> S.A.C.';
    const { xml, doc } = build({ ...draft, customer: { ...draft.customer, name } });
    expect(xml).toContain('Fierros &amp; Aceros &lt;Norte&gt; S.A.C.');
    expect(doc.getElementsByTagName('parsererror')).toHaveLength(0);
    expect(text(cbc(cac(doc, 'AccountingCustomerParty')[0]!, 'RegistrationName')[0])).toBe(name);
  });

  it('usa un subtotal por cada afectación presente', () => {
    const draft = receipt('10', {
      items: [item({ key: 'a' }), item({ key: 'b', affectation: '20' }), item({ key: 'c', affectation: '30' })],
    });
    const { doc } = build(draft, 458);
    const taxTotal = child(doc.documentElement, 'TaxTotal')!;
    const schemes = Array.from(taxTotal.children)
      .filter((element) => element.localName === 'TaxSubtotal')
      .map((subtotal) => `${text(cbc(subtotal, 'ID')[0])} ${text(cbc(subtotal, 'Name')[0])} ${text(cbc(subtotal, 'TaxTypeCode')[0])}`);
    expect(schemes).toEqual(['1000 IGV VAT', '9997 EXO VAT', '9998 INA FRE']);
    const categories = cbc(doc, 'TaxExemptionReasonCode').map((element) => text(element));
    expect(categories).toEqual(['10', '20', '30']);
    expect(cbc(doc, 'Percent').map((element) => text(element))).toEqual(['18.00', '0.00', '0.00']);
  });

  it('marca el pago al contado y al cliente sin documento con guion', () => {
    const { doc } = build(receipt('25.00'), 458);
    const terms = cac(doc, 'PaymentTerms');
    expect(terms).toHaveLength(1);
    expect(text(cbc(terms[0]!, 'PaymentMeansID')[0])).toBe('Contado');
    const customerId = cbc(cac(doc, 'AccountingCustomerParty')[0]!, 'ID')[0];
    expect(text(customerId)).toBe('-');
    expect(customerId?.getAttribute('schemeID')).toBe('0');
    expect(text(cbc(cac(doc, 'AccountingCustomerParty')[0]!, 'RegistrationName')[0])).toBe('CLIENTES VARIOS');
    expect(text(child(doc.documentElement, 'ID'))).toBe('B001-00000458');
    expect(text(child(doc.documentElement, 'InvoiceTypeCode'))).toBe('03');
  });

  it('omite la dirección del cliente y el código del ítem cuando están vacíos', () => {
    const draft = receipt('10', { items: [item({ code: '' })] });
    const { doc } = build(draft, 1);
    expect(cac(cac(doc, 'AccountingCustomerParty')[0]!, 'RegistrationAddress')).toHaveLength(0);
    expect(cac(doc, 'SellersItemIdentification')).toHaveLength(0);
  });

  it('indenta con dos espacios por nivel', () => {
    const { xml } = build(receipt('10'), 1);
    expect(xml).toContain('\n  <ext:UBLExtensions>\n    <ext:UBLExtension>\n      <ext:ExtensionContent/>');
  });
});

describe('XML con datos difíciles', () => {
  it('quita caracteres de control que XML 1.0 no admite', () => {
    const draft = receipt('10', { items: [item({ description: 'Tubo PVC\u0007 de 1"\u000B' })] });
    const { xml, doc } = build(draft, 1);
    expect(doc.getElementsByTagName('parsererror')).toHaveLength(0);
    expect(text(cbc(doc, 'Description')[0])).toBe('Tubo PVC de 1"');
    expect(xml).not.toMatch(/[\u0007\u000B]/);
  });

  it('informa las bolsas en NIU aunque la línea tenga otra unidad', () => {
    const draft = receipt('10', { items: [item({ unit: 'BX', plasticBag: true, quantity: '3' })] });
    const { doc } = build(draft, 1);
    expect(cbc(doc, 'BaseUnitMeasure')[0]?.getAttribute('unitCode')).toBe('NIU');
  });
});
