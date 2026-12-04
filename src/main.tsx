import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/styles/fonts.css';
import './ui/styles/base.css';
import './ui/styles/layout.css';
import './ui/styles/form.css';
import './ui/styles/document.css';
import './ui/styles/history.css';
import './ui/styles/print.css';
import { App } from './ui/App';
import { ErrorBoundary } from './ui/ErrorBoundary';

const container = document.getElementById('root');
if (!container) throw new Error('Falta el elemento #root en index.html');

createRoot(container).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
