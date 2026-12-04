// Rutas por hash: GitHub Pages no reescribe rutas, así que todo vive después de #.

export type EditorPanel = 'datos' | 'vista' | 'xml';
export type DocumentPanel = 'vista' | 'xml';

export type Route =
  | { readonly view: 'editor'; readonly panel: EditorPanel }
  | { readonly view: 'historial' }
  | { readonly view: 'comprobante'; readonly id: string; readonly panel: DocumentPanel };

export const EDITOR_ROUTE: Route = { view: 'editor', panel: 'datos' };

function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    // Un % suelto en el enlace no debe tumbar la app: se usa el texto tal cual.
    return segment;
  }
}

export function parseRoute(hash: string): Route {
  const segments = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeSegment);
  const [first, second, third] = segments;
  if (first === 'vista' || first === 'xml') return { view: 'editor', panel: first };
  if (first === 'historial') return { view: 'historial' };
  if (first === 'comprobante' && second) {
    return { view: 'comprobante', id: second, panel: third === 'xml' ? 'xml' : 'vista' };
  }
  return EDITOR_ROUTE;
}

export function routeToHash(route: Route): string {
  switch (route.view) {
    case 'editor':
      return route.panel === 'datos' ? '#/' : `#/${route.panel}`;
    case 'historial':
      return '#/historial';
    case 'comprobante':
      return `#/comprobante/${encodeURIComponent(route.id)}${route.panel === 'xml' ? '/xml' : ''}`;
  }
}

/** El formato de impresión puede pedirse en el enlace: #/vista/ticket. */
export function hashRequestsTicket(hash: string): boolean {
  return /\/ticket(\/|$)/.test(hash);
}
