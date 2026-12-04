import Big from 'big.js';
import {
  CURRENCY,
  IGV_RATE,
  ICBPER_PER_BAG,
  LEGEND_AMOUNT_IN_WORDS,
  OPERATION_TYPE_INTERNAL_SALE,
  PRICE_TYPE_UNIT_PRICE,
  SCHEME_BY_AFFECTATION,
  TAX_CATEGORY_BY_AFFECTATION,
  TAX_SCHEMES,
  type IgvAffectation,
  type IdentityDocType,
  type TaxScheme,
} from '../catalogs';
import type { ComputedDocument, ComputedInstallment, ComputedLine } from '../document';
import { identityNumberForDocument } from '../identity';
import { toAmount, toQuantity, toUnitAmount, ZERO } from '../money';
import type { Customer, Issuer } from '../schemas';
import { el, elWith, renderXml, type XmlNode, type XmlTools } from './xml-tree';

const SUNAT = 'PE:SUNAT';
const UNECE = 'United Nations Economic Commission for Europe';
const CATALOG_URI = 'urn:pe:gob:sunat:cpe:see:gem:catalogos:catalogo';

/** Porcentaje del IGV como va en cbc:Percent: 18.00. */
const IGV_PERCENT = toAmount(new Big(IGV_RATE).times(100));

const amount = (name: string, value: Big): XmlNode => elWith(name, { currencyID: CURRENCY }, toAmount(value));
const unitAmount = (name: string, value: Big): XmlNode => elWith(name, { currencyID: CURRENCY }, toUnitAmount(value));

function partyId(docType: IdentityDocType, value: string): XmlNode {
  return elWith(
    'cbc:ID',
    { schemeID: docType, schemeName: 'Documento de Identidad', schemeAgencyName: SUNAT, schemeURI: `${CATALOG_URI}06` },
    value,
  );
}

function taxSchemeNode(scheme: TaxScheme): XmlNode {
  return el('cac:TaxScheme', [
    elWith('cbc:ID', { schemeName: 'Codigo de tributos', schemeAgencyName: SUNAT, schemeURI: `${CATALOG_URI}05` }, scheme.id),
    el('cbc:Name', scheme.name),
    el('cbc:TaxTypeCode', scheme.typeCode),
  ]);
}

/** Espacio reservado para la firma: aquí iría ds:Signature tras firmar con el certificado. */
function signaturePlaceholder(): XmlNode {
  return el('ext:UBLExtensions', [el('ext:UBLExtension', [el('ext:ExtensionContent')])]);
}

function signatureReference(issuer: Issuer): XmlNode {
  return el('cac:Signature', [
    el('cbc:ID', issuer.ruc),
    el('cac:SignatoryParty', [
      el('cac:PartyIdentification', [el('cbc:ID', issuer.ruc)]),
      el('cac:PartyName', [el('cbc:Name', issuer.legalName)]),
    ]),
    el('cac:DigitalSignatureAttachment', [el('cac:ExternalReference', [el('cbc:URI', '#SignatureSP')])]),
  ]);
}

function supplierParty(issuer: Issuer): XmlNode {
  const address = el('cac:RegistrationAddress', [
    elWith('cbc:ID', { schemeName: 'Ubigeos', schemeAgencyName: 'PE:INEI' }, issuer.ubigeo),
    elWith('cbc:AddressTypeCode', { listAgencyName: SUNAT, listName: 'Establecimientos anexos' }, '0000'),
    el('cbc:CityName', issuer.province),
    el('cbc:CountrySubentity', issuer.department),
    el('cbc:District', issuer.district),
    el('cac:AddressLine', [el('cbc:Line', issuer.address)]),
    el('cac:Country', [elWith('cbc:IdentificationCode', { listID: 'ISO 3166-1', listAgencyName: UNECE, listName: 'Country' }, 'PE')]),
  ]);
  return el('cac:AccountingSupplierParty', [
    el('cac:Party', [
      el('cac:PartyIdentification', [partyId('6', issuer.ruc)]),
      issuer.tradeName.trim() !== '' && el('cac:PartyName', [el('cbc:Name', issuer.tradeName)]),
      el('cac:PartyLegalEntity', [el('cbc:RegistrationName', issuer.legalName), address]),
    ]),
  ]);
}

function customerParty(customer: Customer): XmlNode {
  const address = customer.address.trim();
  return el('cac:AccountingCustomerParty', [
    el('cac:Party', [
      el('cac:PartyIdentification', [
        partyId(customer.docType, identityNumberForDocument(customer.docType, customer.docNumber)),
      ]),
      el('cac:PartyLegalEntity', [
        el('cbc:RegistrationName', customer.name),
        address !== '' && el('cac:RegistrationAddress', [el('cac:AddressLine', [el('cbc:Line', address)])]),
      ]),
    ]),
  ]);
}

function paymentTerm(meansId: string, value: Big | null, dueDate: string | null): XmlNode {
  return el('cac:PaymentTerms', [
    el('cbc:ID', 'FormaPago'),
    el('cbc:PaymentMeansID', meansId),
    value !== null && amount('cbc:Amount', value),
    dueDate !== null && el('cbc:PaymentDueDate', dueDate),
  ]);
}

/** Contado: un solo nodo. Crédito: el monto pendiente y luego Cuota001, Cuota002... */
function paymentTerms(doc: ComputedDocument): XmlNode[] {
  if (doc.paymentMethod === 'contado') return [paymentTerm('Contado', null, null)];
  const installment = (item: ComputedInstallment): XmlNode =>
    paymentTerm(`Cuota${String(item.number).padStart(3, '0')}`, item.amount, item.dueDate);
  return [paymentTerm('Credito', doc.totals.total, null), ...doc.installments.map(installment)];
}

function documentTaxSubtotal(taxable: Big, tax: Big, scheme: TaxScheme): XmlNode {
  return el('cac:TaxSubtotal', [
    amount('cbc:TaxableAmount', taxable),
    amount('cbc:TaxAmount', tax),
    el('cac:TaxCategory', [taxSchemeNode(scheme)]),
  ]);
}

function icbperDocumentSubtotal(tax: Big): XmlNode {
  return el('cac:TaxSubtotal', [amount('cbc:TaxAmount', tax), el('cac:TaxCategory', [taxSchemeNode(TAX_SCHEMES.icbper)])]);
}

/** Un subtotal por cada tipo de operación presente en el detalle, aunque sume cero. */
function documentTaxTotal(doc: ComputedDocument): XmlNode {
  const has = (affectation: IgvAffectation): boolean => doc.lines.some((line) => line.item.affectation === affectation);
  const hasBags = doc.lines.some((line) => line.item.plasticBag);
  const { totals } = doc;
  return el('cac:TaxTotal', [
    amount('cbc:TaxAmount', totals.taxTotal),
    has('10') && documentTaxSubtotal(totals.taxed, totals.igv, TAX_SCHEMES.igv),
    has('20') && documentTaxSubtotal(totals.exempt, ZERO, TAX_SCHEMES.exempt),
    has('30') && documentTaxSubtotal(totals.unaffected, ZERO, TAX_SCHEMES.unaffected),
    hasBags && icbperDocumentSubtotal(totals.icbper),
  ]);
}

function legalMonetaryTotal(doc: ComputedDocument): XmlNode {
  return el('cac:LegalMonetaryTotal', [
    amount('cbc:LineExtensionAmount', doc.totals.valueTotal),
    amount('cbc:TaxInclusiveAmount', doc.totals.total),
    amount('cbc:PayableAmount', doc.totals.total),
  ]);
}

function igvLineSubtotal(line: ComputedLine): XmlNode {
  const { affectation } = line.item;
  const percent = affectation === '10' ? IGV_PERCENT : '0.00';
  return el('cac:TaxSubtotal', [
    amount('cbc:TaxableAmount', line.amounts.value),
    amount('cbc:TaxAmount', line.amounts.igv),
    el('cac:TaxCategory', [
      elWith(
        'cbc:ID',
        { schemeID: 'UN/ECE 5305', schemeName: 'Tax Category Identifier', schemeAgencyName: UNECE },
        TAX_CATEGORY_BY_AFFECTATION[affectation],
      ),
      el('cbc:Percent', percent),
      elWith(
        'cbc:TaxExemptionReasonCode',
        { listAgencyName: SUNAT, listName: 'Afectacion del IGV', listURI: `${CATALOG_URI}07` },
        affectation,
      ),
      taxSchemeNode(SCHEME_BY_AFFECTATION[affectation]),
    ]),
  ]);
}

/** ICBPER de la línea: cantidad de bolsas por el monto fijo por bolsa. */
function icbperLineSubtotal(line: ComputedLine): XmlNode {
  return el('cac:TaxSubtotal', [
    amount('cbc:TaxAmount', line.amounts.icbper),
    // Las bolsas se cuentan por unidad, sea cual sea la unidad de la línea.
    elWith('cbc:BaseUnitMeasure', { unitCode: 'NIU' }, toQuantity(line.amounts.quantity)),
    el('cac:TaxCategory', [
      elWith('cbc:PerUnitAmount', { currencyID: CURRENCY }, ICBPER_PER_BAG),
      taxSchemeNode(TAX_SCHEMES.icbper),
    ]),
  ]);
}

function invoiceLine(line: ComputedLine, index: number): XmlNode {
  const { item, amounts } = line;
  return el('cac:InvoiceLine', [
    el('cbc:ID', String(index + 1)),
    elWith(
      'cbc:InvoicedQuantity',
      { unitCode: item.unit, unitCodeListID: 'UN/ECE rec 20', unitCodeListAgencyName: UNECE },
      toQuantity(amounts.quantity),
    ),
    amount('cbc:LineExtensionAmount', amounts.value),
    el('cac:PricingReference', [
      el('cac:AlternativeConditionPrice', [
        unitAmount('cbc:PriceAmount', amounts.unitPrice),
        elWith(
          'cbc:PriceTypeCode',
          { listName: 'Tipo de Precio', listAgencyName: SUNAT, listURI: `${CATALOG_URI}16` },
          PRICE_TYPE_UNIT_PRICE,
        ),
      ]),
    ]),
    el('cac:TaxTotal', [
      amount('cbc:TaxAmount', amounts.igv.plus(amounts.icbper)),
      igvLineSubtotal(line),
      item.plasticBag && icbperLineSubtotal(line),
    ]),
    el('cac:Item', [
      el('cbc:Description', item.description.trim()),
      item.code.trim() !== '' && el('cac:SellersItemIdentification', [el('cbc:ID', item.code.trim())]),
    ]),
    el('cac:Price', [unitAmount('cbc:PriceAmount', amounts.unitValue)]),
  ]);
}

/** Árbol UBL 2.1 de la factura o boleta, en el orden de elementos que exige el esquema. */
export function invoiceTree(doc: ComputedDocument): XmlNode {
  return el('Invoice', [
    signaturePlaceholder(),
    el('cbc:UBLVersionID', '2.1'),
    elWith('cbc:CustomizationID', { schemeAgencyName: SUNAT }, '2.0'),
    el('cbc:ID', doc.id),
    el('cbc:IssueDate', doc.issueDate),
    el('cbc:IssueTime', doc.issueTime),
    elWith(
      'cbc:InvoiceTypeCode',
      {
        listAgencyName: SUNAT,
        listName: 'Tipo de Documento',
        listURI: `${CATALOG_URI}01`,
        listID: OPERATION_TYPE_INTERNAL_SALE,
        name: 'Tipo de Operacion',
        listSchemeURI: `${CATALOG_URI}51`,
      },
      doc.type,
    ),
    elWith('cbc:Note', { languageLocaleID: LEGEND_AMOUNT_IN_WORDS }, doc.amountInWords),
    elWith('cbc:DocumentCurrencyCode', { listID: 'ISO 4217 Alpha', listName: 'Currency', listAgencyName: UNECE }, CURRENCY),
    el('cbc:LineCountNumeric', String(doc.lines.length)),
    signatureReference(doc.issuer),
    supplierParty(doc.issuer),
    customerParty(doc.customer),
    ...paymentTerms(doc),
    documentTaxTotal(doc),
    legalMonetaryTotal(doc),
    ...doc.lines.map(invoiceLine),
  ]);
}

export function buildInvoiceXml(doc: ComputedDocument, tools: XmlTools): string {
  return renderXml(invoiceTree(doc), tools);
}
