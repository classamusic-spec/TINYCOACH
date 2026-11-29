import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './app/App';
import { installLoopMetrics } from './game/services/loopMetrics';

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

// On-device loop-health ledger (counts per day, no content, nothing sent). Adults only: it records
// nothing while a Little Sprouts session is active or on /little-sprouts.
installLoopMetrics();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
