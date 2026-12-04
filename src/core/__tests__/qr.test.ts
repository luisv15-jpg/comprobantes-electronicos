import { describe, expect, it } from 'vitest';
import { computeDocument } from '../document';
import { qrMatrixToPath, sunatQrText } from '../qr';
import { DEFAULT_ISSUER, sampleDraft } from '../sample';
import { receipt, TODAY } from './fixtures';

describe('sunatQrText', () => {
  it('sigue el orden RUC|TIPO|SERIE|NUMERO|IGV|TOTAL|FECHA|TIPO DOC|NRO DOC| con barra final', () => {
    const doc = computeDocument(sampleDraft(TODAY), DEFAULT_ISSUER, { series: 'F001', number: 123 }, '10:30:00');
    expect(sunatQrText(doc)).toBe('20000000001|01|F001|00000123|121.86|799.90|2026-12-04|6|20948173566|');
  });

  it('informa al cliente sin documento con tipo 0 y guion', () => {
    const doc = computeDocument(receipt('25.00'), DEFAULT_ISSUER, { series: 'B001', number: 458 }, '10:30:00');
    expect(sunatQrText(doc)).toBe('20000000001|03|B001|00000458|3.81|25.00|2026-12-04|0|-|');
  });
});

describe('qrMatrixToPath', () => {
  it('une módulos oscuros contiguos de una fila en un solo rectángulo', () => {
    const grid = [
      [1, 1, 0],
      [0, 1, 0],
      [1, 0, 1],
    ];
    const path = qrMatrixToPath(3, (row, col) => grid[row]?.[col] === 1);
    expect(path).toBe('M0 0h2v1h-2zM1 1h1v1h-1zM0 2h1v1h-1zM2 2h1v1h-1z');
  });

  it('devuelve un path vacío si no hay módulos oscuros', () => {
    expect(qrMatrixToPath(2, () => false)).toBe('');
  });
});
