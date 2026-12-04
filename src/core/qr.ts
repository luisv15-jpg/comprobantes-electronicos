import type { ComputedDocument } from './document';
import { identityNumberForDocument } from './identity';
import { toAmount } from './money';
import { formatCorrelative } from './numbering';

/**
 * Texto del QR de la representación impresa, en el orden que pide SUNAT:
 * RUC|TIPO|SERIE|NUMERO|MTO IGV|MTO TOTAL|FECHA|TIPO DOC ADQ|NRO DOC ADQ|
 * Termina en barra vertical a propósito; los lectores de SUNAT la esperan.
 */
export function sunatQrText(doc: ComputedDocument): string {
  const fields = [
    doc.issuer.ruc,
    doc.type,
    doc.series,
    formatCorrelative(doc.number),
    toAmount(doc.totals.igv),
    toAmount(doc.totals.total),
    doc.issueDate,
    doc.customer.docType,
    identityNumberForDocument(doc.customer.docType, doc.customer.docNumber),
  ];
  return `${fields.join('|')}|`;
}

/**
 * Convierte la matriz del QR en un solo path SVG. Une los módulos oscuros
 * contiguos de cada fila en un rectángulo, así el SVG pesa poco y no deja
 * líneas finas entre módulos al escalar.
 */
export function qrMatrixToPath(size: number, isDark: (row: number, col: number) => boolean): string {
  const commands: string[] = [];
  for (let row = 0; row < size; row += 1) {
    let col = 0;
    while (col < size) {
      if (!isDark(row, col)) {
        col += 1;
        continue;
      }
      const start = col;
      while (col < size && isDark(row, col)) col += 1;
      commands.push(`M${start} ${row}h${col - start}v1h-${col - start}z`);
    }
  }
  return commands.join('');
}
