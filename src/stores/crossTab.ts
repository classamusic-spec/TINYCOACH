/**
 * Several tabs, one garden (audit 2026-11-29). Every saved store registers here. When another tab writes a
 * store's key, this tab reads it back, so it never writes stale data over newer steps. When another tab erases
 * the garden (Delete all data) or restores a backup (which clears first), this tab seals its storage and
 * reloads, so nothing it holds in memory can bring old data back. A child session started in another tab
 * reaches this one too: the Little Sprouts store reloads and the session guard takes over.
 */
import { APP_STORAGE_PREFIX, sealAppStorage } from '@/features/settings/dataTools';

interface Rehydratable {
  persist: { getOptions: () => { name?: string }; rehydrate: () => Promise<void> | void };
}

const registry = new Map<string, Rehydratable>();

/** Register a persisted store (call once, after `create`). */
export function syncAcrossTabs<T extends Rehydratable>(store: T): T {
  const name = store.persist.getOptions().name;
  if (name) registry.set(name, store);
  return store;
}

export interface CrossTabOptions {
  /** Tests: replace the page reload / the storage seal. */
  reload?: () => void;
  seal?: () => unknown;
}

let uninstall: (() => void) | null = null;

/** Start listening (main.tsx). Safe to call again. */
export function installCrossTabSync(options: CrossTabOptions = {}): () => void {
  if (uninstall) return uninstall;
  const reload = options.reload ?? (() => window.location.reload());
  const seal = options.seal ?? sealAppStorage;
  let leaving = false;
  const leave = () => {
    leaving = true;
    seal();
    reload();
  };
  const onStorage = (e: StorageEvent) => {
    if (leaving) return;
    if (e.storageArea && e.storageArea !== window.localStorage) return;
    // Everything cleared, or one of our keys removed: another tab is erasing or restoring.
    if (e.key === null) return leave();
    if (!e.key.startsWith(APP_STORAGE_PREFIX)) return;
    if (e.newValue === null) return leave();
    const store = registry.get(e.key);
    if (store) void store.persist.rehydrate();
  };
  window.addEventListener('storage', onStorage);
  uninstall = () => {
    window.removeEventListener('storage', onStorage);
    uninstall = null;
  };
  return uninstall;
}

/** Tests: which keys are synced. */
export function syncedStoreKeys(): string[] {
  return [...registry.keys()];
}
