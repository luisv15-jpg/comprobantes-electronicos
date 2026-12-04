import { FilePlus2, History, Store } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Route } from './hooks/route';

interface AppHeaderProps {
  readonly route: Route;
  readonly historyCount: number;
  readonly onOpenIssuer: () => void;
}

export function BrandMark(): ReactNode {
  return (
    <svg className="brand-mark" width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="4" fill="#166534" />
      <path d="M10 7h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5-2 1.5z" fill="none" stroke="#fff" strokeWidth="1.75" strokeLinejoin="round" />
      <path d="M13 12h6M13 15.5h6M13 19h4" stroke="#fff" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

export function AppHeader({ route, historyCount, onOpenIssuer }: AppHeaderProps): ReactNode {
  const inHistory = route.view === 'historial' || route.view === 'comprobante';
  return (
    <header className="app-header no-print">
      <div className="brand">
        <BrandMark />
        <div>
          <p className="brand-name">Emisor de comprobantes</p>
          <p className="brand-note">Demo: no se envía a SUNAT ni se firma</p>
        </div>
      </div>
      <nav className="app-nav" aria-label="Principal">
        <a href="#/" className="nav-link" aria-current={route.view === 'editor' ? 'page' : undefined}>
          <FilePlus2 aria-hidden="true" size={18} strokeWidth={1.75} />
          <span>Emitir</span>
        </a>
        <a href="#/historial" className="nav-link" aria-current={inHistory ? 'page' : undefined}>
          <History aria-hidden="true" size={18} strokeWidth={1.75} />
          <span>
            Historial <span className="nav-count tabular">{historyCount}</span>
          </span>
        </a>
        <button type="button" className="nav-link" onClick={onOpenIssuer}>
          <Store aria-hidden="true" size={18} strokeWidth={1.75} />
          <span>Emisor</span>
        </button>
      </nav>
    </header>
  );
}
