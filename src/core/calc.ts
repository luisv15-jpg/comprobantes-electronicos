import Big from 'big.js';
import { ICBPER_PER_BAG, IGV_RATE, type IgvAffectation } from './catalogs';
import { MAX_UNIT_DECIMALS, HALF_UP, round2, sum, ZERO } from './money';

const IGV = new Big(IGV_RATE);
const IGV_FACTOR = IGV.plus(1);
const ICBPER = new Big(ICBPER_PER_BAG);

export interface LineInput {
  readonly quantity: Big;
  /** Precio que escribió el usuario: con o sin IGV según `pricesIncludeIgv`. */
  readonly unitPrice: Big;
  readonly affectation: IgvAffectation;
  readonly plasticBag: boolean;
}

export interface LineAmounts {
  readonly affectation: IgvAffectation;
  readonly quantity: Big;
  /** Valor unitario sin IGV (cac:Price), hasta 10 decimales. */
  readonly unitValue: Big;
  /** Precio unitario con IGV (cac:PricingReference), hasta 10 decimales. */
  readonly unitPrice: Big;
  /** Valor de venta de la línea, sin impuestos, a 2 decimales. */
  readonly value: Big;
  readonly igv: Big;
  readonly icbper: Big;
  /** Importe de la línea con impuestos. */
  readonly total: Big;
}

export interface DocumentTotals {
  /** Operaciones gravadas. */
  readonly taxed: Big;
  /** Operaciones exoneradas. */
  readonly exempt: Big;
  /** Operaciones inafectas. */
  readonly unaffected: Big;
  readonly igv: Big;
  readonly icbper: Big;
  /** Suma de valores de venta (LegalMonetaryTotal/LineExtensionAmount). */
  readonly valueTotal: Big;
  /** Suma de tributos (TaxTotal/TaxAmount). */
  readonly taxTotal: Big;
  /** Importe total a pagar. */
  readonly total: Big;
}

function roundUnit(value: Big): Big {
  return value.round(MAX_UNIT_DECIMALS, HALF_UP);
}

/**
 * Línea gravada con precios que ya incluyen el IGV. Se parte del importe que
 * paga el cliente (cantidad x precio, redondeado) y se le extrae el IGV; así el
 * importe impreso coincide con el precio de lista y la diferencia de redondeo
 * queda en el IGV, no en lo que se cobra.
 */
function taxedLineFromGrossPrice(input: LineInput): LineAmounts {
  const total = round2(input.quantity.times(input.unitPrice));
  const value = round2(total.div(IGV_FACTOR));
  return {
    affectation: input.affectation,
    quantity: input.quantity,
    unitValue: roundUnit(input.unitPrice.div(IGV_FACTOR)),
    unitPrice: input.unitPrice,
    value,
    igv: total.minus(value),
    icbper: ZERO,
    total,
  };
}

/** Línea gravada con valor unitario sin IGV: el IGV se calcula sobre el valor ya redondeado. */
function taxedLineFromNetValue(input: LineInput): LineAmounts {
  const value = round2(input.quantity.times(input.unitPrice));
  const igv = round2(value.times(IGV));
  return {
    affectation: input.affectation,
    quantity: input.quantity,
    unitValue: input.unitPrice,
    unitPrice: roundUnit(input.unitPrice.times(IGV_FACTOR)),
    value,
    igv,
    icbper: ZERO,
    total: value.plus(igv),
  };
}

/** Exonerado o inafecto: no hay IGV, así que precio y valor son lo mismo. */
function untaxedLine(input: LineInput): LineAmounts {
  const value = round2(input.quantity.times(input.unitPrice));
  return {
    affectation: input.affectation,
    quantity: input.quantity,
    unitValue: input.unitPrice,
    unitPrice: input.unitPrice,
    value,
    igv: ZERO,
    icbper: ZERO,
    total: value,
  };
}

/** ICBPER: monto fijo por bolsa, fuera de la base del IGV. */
export function icbperFor(quantity: Big): Big {
  return round2(quantity.times(ICBPER));
}

export function computeLine(input: LineInput, pricesIncludeIgv: boolean): LineAmounts {
  let base: LineAmounts;
  if (input.affectation !== '10') base = untaxedLine(input);
  else base = pricesIncludeIgv ? taxedLineFromGrossPrice(input) : taxedLineFromNetValue(input);

  if (!input.plasticBag) return base;
  const icbper = icbperFor(input.quantity);
  return { ...base, icbper, total: base.total.plus(icbper) };
}

/**
 * Totales del comprobante. Se suman importes de línea ya redondeados (no se
 * recalcula el IGV sobre el total) para que la representación impresa cuadre
 * línea por línea con los totales y con lo que valida SUNAT en el XML.
 */
export function computeTotals(lines: readonly LineAmounts[]): DocumentTotals {
  const valueOf = (affectation: IgvAffectation): Big =>
    sum(lines.filter((line) => line.affectation === affectation).map((line) => line.value));

  const taxed = valueOf('10');
  const exempt = valueOf('20');
  const unaffected = valueOf('30');
  const igv = sum(lines.map((line) => line.igv));
  const icbper = sum(lines.map((line) => line.icbper));
  const valueTotal = taxed.plus(exempt).plus(unaffected);
  const taxTotal = igv.plus(icbper);

  return { taxed, exempt, unaffected, igv, icbper, valueTotal, taxTotal, total: valueTotal.plus(taxTotal) };
}
