import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryState {
  readonly message: string | null;
}

/**
 * Último recurso si un render falla (por ejemplo, un dato guardado que pasó
 * la validación pero rompe un cálculo): en vez de una página en blanco se
 * explica qué pasó y se ofrece recargar.
 */
export class ErrorBoundary extends Component<{ readonly children: ReactNode }, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { message: null };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { message: error instanceof Error ? error.message : 'Error desconocido' };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo): void {
    // Sin servidor de registros: el detalle queda disponible en la consola del navegador.
    window.reportError?.(Object.assign(error instanceof Error ? error : new Error(String(error)), { componentStack: info.componentStack }));
  }

  override render(): ReactNode {
    if (this.state.message === null) return this.props.children;
    return (
      <main className="page">
        <div className="empty-state" role="alert">
          <h1 className="page-title">No se pudo mostrar esta pantalla</h1>
          <p>Ocurrió un error inesperado ({this.state.message}). Los comprobantes emitidos siguen guardados en este navegador.</p>
          <div className="button-row">
            <button type="button" className="button button--primary" onClick={() => window.location.reload()}>
              Recargar la página
            </button>
            <a className="button button--secondary" href="#/" onClick={() => this.setState({ message: null })}>
              Volver al formulario
            </a>
          </div>
        </div>
      </main>
    );
  }
}
