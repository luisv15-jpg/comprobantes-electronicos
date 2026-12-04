// Subconjuntos de los catálogos de SUNAT que usa la demo. Los códigos son los del
// anexo de catálogos de la facturación electrónica (UBL 2.1).

/** Catálogo 01: tipo de comprobante. */
export const DOCUMENT_TYPES = {
  '01': 'Factura',
  '03': 'Boleta de venta',
} as const;
export type DocumentType = keyof typeof DOCUMENT_TYPES;
export const DOCUMENT_TYPE_CODES = ['01', '03'] as const satisfies readonly DocumentType[];

/** Catálogo 06: tipo de documento de identidad. */
export const IDENTITY_DOC_TYPES = {
  '6': 'RUC',
  '1': 'DNI',
  '4': 'Carné de extranjería',
  '0': 'Sin documento',
} as const;
export type IdentityDocType = keyof typeof IDENTITY_DOC_TYPES;
export const IDENTITY_DOC_TYPE_CODES = ['6', '1', '4', '0'] as const satisfies readonly IdentityDocType[];

/** Catálogo 03: unidad de medida (UN/ECE rec 20). */
export const UNIT_CODES = {
  NIU: 'Unidad',
  ZZ: 'Servicio',
  KGM: 'Kilogramo',
  MTR: 'Metro',
  BX: 'Caja',
} as const;
export type UnitCode = keyof typeof UNIT_CODES;
export const UNIT_CODE_LIST = ['NIU', 'ZZ', 'KGM', 'MTR', 'BX'] as const satisfies readonly UnitCode[];

/** Catálogo 07: tipo de afectación del IGV (solo operaciones onerosas). */
export const IGV_AFFECTATIONS = {
  '10': 'Gravado',
  '20': 'Exonerado',
  '30': 'Inafecto',
} as const;
export type IgvAffectation = keyof typeof IGV_AFFECTATIONS;
export const IGV_AFFECTATION_CODES = ['10', '20', '30'] as const satisfies readonly IgvAffectation[];

/** Catálogo 05: tributos. */
export interface TaxScheme {
  readonly id: string;
  readonly name: string;
  readonly typeCode: string;
}

export const TAX_SCHEMES = {
  igv: { id: '1000', name: 'IGV', typeCode: 'VAT' },
  exempt: { id: '9997', name: 'EXO', typeCode: 'VAT' },
  unaffected: { id: '9998', name: 'INA', typeCode: 'FRE' },
  icbper: { id: '7152', name: 'ICBPER', typeCode: 'OTH' },
} as const satisfies Record<string, TaxScheme>;

/** Tributo que corresponde a cada afectación en el detalle del XML. */
export const SCHEME_BY_AFFECTATION: Readonly<Record<IgvAffectation, TaxScheme>> = {
  '10': TAX_SCHEMES.igv,
  '20': TAX_SCHEMES.exempt,
  '30': TAX_SCHEMES.unaffected,
};

/** Código UN/ECE 5305 de categoría de impuesto por afectación. */
export const TAX_CATEGORY_BY_AFFECTATION: Readonly<Record<IgvAffectation, string>> = {
  '10': 'S',
  '20': 'E',
  '30': 'O',
};

/** Tasa del IGV (16 %) más el IPM (2 %). */
export const IGV_RATE = '0.18';

/** ICBPER por bolsa plástica desde 2023. */
export const ICBPER_PER_BAG = '0.50';

/** Importe desde el cual la boleta debe identificar al adquiriente. */
export const RECEIPT_IDENTIFICATION_THRESHOLD = '700';

/** Catálogo 51: tipo de operación. 0101 = venta interna. */
export const OPERATION_TYPE_INTERNAL_SALE = '0101';

/** Catálogo 52: leyenda del monto en letras. */
export const LEGEND_AMOUNT_IN_WORDS = '1000';

/** Catálogo 16: tipo de precio. 01 = precio unitario (incluye el IGV). */
export const PRICE_TYPE_UNIT_PRICE = '01';

export const CURRENCY = 'PEN';
