import { create } from 'qrcode';
import { useMemo, type ReactNode } from 'react';
import { qrMatrixToPath } from '../../core/qr';

/** Margen blanco alrededor del código, en módulos; los lectores lo necesitan. */
const QUIET_ZONE = 4;

interface QrMatrix {
  readonly size: number;
  readonly path: string;
}

function buildMatrix(text: string): QrMatrix | null {
  try {
    const { modules } = create(text, { errorCorrectionLevel: 'Q' });
    return { size: modules.size, path: qrMatrixToPath(modules.size, (row, col) => modules.get(row, col) === 1) };
  } catch {
    return null;
  }
}

export function QrCode({ text, size }: { readonly text: string; readonly size: number }): ReactNode {
  const matrix = useMemo(() => buildMatrix(text), [text]);
  if (!matrix) return <p className="qr-error">No se pudo generar el código QR.</p>;

  const box = matrix.size + QUIET_ZONE * 2;
  return (
    <svg
      className="qr"
      width={size}
      height={size}
      viewBox={`${-QUIET_ZONE} ${-QUIET_ZONE} ${box} ${box}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={`Código QR con los datos del comprobante: ${text}`}
    >
      <rect x={-QUIET_ZONE} y={-QUIET_ZONE} width={box} height={box} fill="#ffffff" />
      <path d={matrix.path} fill="#1b2433" />
    </svg>
  );
}
