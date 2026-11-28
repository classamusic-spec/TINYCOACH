import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './app/App';

if (import.meta.env.DEV) {
  // Dev-only QA helpers (never shipped in production builds).
  void import('./game/services/demo').then(({ seedDemo }) => {
    (window as unknown as Record<string, unknown>).__TC_DEV__ = {
      seedDemo: () => {
        seedDemo();
        return true;
      },
    };
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
