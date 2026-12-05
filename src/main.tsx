import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './app/App';
import { installLoopMetrics } from './game/services/loopMetrics';
import { installExpeditions } from './game/services/expeditions';
import { installCrossTabSync } from './stores/crossTab';
import { installLifecycle } from './game/services/lifecycle';
import { installChunkReload } from './app/chunkErrors';
// b11 (the Supporter pack): keep the worlds of the forms this garden has already reached, once per device
import { installSupporterKeep } from './features/supporter/keep';
// native (b4): the one native module the web build carries (a few bytes, no imports)
import { isNativeApp } from './native/platform';

// A lazy chunk that fails to load (an old tab after a deploy, a dropped connection) reloads the page once; art
// that recovers by itself is left alone, and a second failure falls to the error boundaries (app/chunkErrors.ts).
installChunkReload();

// b11 (the Supporter pack): before anything reads who owns what, this device keeps the worlds of the forms it has
// already reached, once (features/supporter/keep.ts). It runs while the pack's lock is off, so nothing is ever lost.
installSupporterKeep();

// native (b4): inside the iPhone/Android app only, its own parts start here (storage the OS won't clear, automatic
// backups, real reminders, haptics: src/native). A browser never downloads them.
if (isNativeApp()) void import('./native/nativeBoot').then((m) => m.bootNative());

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
// App start and back into view: the device's time zone, an unhatched companion after lost progress, a focus timer
// that ran out while Focus was closed, saves that didn't fit, and today as an active day (game/services/lifecycle.ts).
installLifecycle();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
