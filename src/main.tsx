import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './app/App';
import { installLoopMetrics } from './game/services/loopMetrics';
import { installExpeditions } from './game/services/expeditions';
import { installCrossTabSync } from './stores/crossTab';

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
// Several open tabs share one garden: other tabs' writes are read back; an erase or restore elsewhere reloads.
installCrossTabSync();
// Bond moments + Memory Jar offers: passive care/mood listeners (the bond only grows; nothing in Little Sprouts).
void import('./game/services/bond').then(({ installBond }) => installBond());
// Little Expeditions: a full Sunbeam packs a trip, a tuck-in starts a dream; stories come home later (nothing in
// Little Sprouts). Imported statically: the Home cards already import it, so a dynamic import would only warn.
installExpeditions();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
