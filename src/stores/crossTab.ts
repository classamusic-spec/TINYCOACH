/**
 * Several tabs, one garden (audit 2026-11-29). Every saved store registers here. When another tab writes a
 * store's key, this tab reads it back, so it never writes stale data over newer steps. When another tab erases
 * the garden (Delete all data) or restores a backup, this tab seals its storage and reloads, so nothing it holds
 * in memory can bring old data back. A child session started in another tab reaches this one too: the Little
 * Sprouts store reloads and the session guard takes over.
 *
 * Only a real erase reloads (data audit 2026-11-30): the storage cleared, the garden itself removed (profile or
 * progress), or the erase signal written by Delete all data and by a restore that landed. Any other key removed
 * elsewhere (Little Sprouts data deleted, a restore that didn't fit and put everything back) is just read back,
 * so typing in this tab is never lost to a reload.
 */
import { APP_STORAGE_PREFIX, ERASE_SIGNAL_KEY, GARDEN_KEYS, sealAppStorage } from '@/features/settings/dataTools';
import { discardPendingWrite } from './safeStorage';

interface Rehydratable {
  persist: { getOptions: () => { name?: string }; rehydrate: () => Promise<void> | void };
}

const registry = new Map<string, Rehydratable>();

/**
 * Register a persisted store (call once, after `create`). A store without persistence (zustand leaves `persist`
 * off when its storage can't be created — never with `safeJSONStorage`) is simply not synced, instead of
 * throwing while the app loads.
 */
export function syncAcrossTabs<T>(store: T): T {
  const persistApi = (store as Partial<Rehydratable>).persist;
  const name = typeof persistApi?.getOptions === 'function' ? persistApi.getOptions().name : undefined;
  if (name) registry.set(name, store as unknown as Rehydratable);
  return store;
}

export interface CrossTabOptions {
  /** Tests: replace the page reload / the storage seal. */
  reload?: () => void;
  seal?: () => unknown;
}

let uninstall: (() => void) | null = null;

function deviceStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null; // blocked: no other tab can write anything this one would see
  }
}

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
    const local = deviceStorage();
    if (!local || (e.storageArea && e.storageArea !== local)) return;
    // Everything cleared, the erase signal, or the garden itself removed: another tab is erasing or restoring.
    if (e.key === null || e.key === ERASE_SIGNAL_KEY) return leave();
    if (!e.key.startsWith(APP_STORAGE_PREFIX)) return;
    if (e.newValue === null && GARDEN_KEYS.includes(e.key)) return leave();
    const store = registry.get(e.key);
    if (!store) return;
    // Their copy is newer than anything this tab still has waiting to be saved.
    discardPendingWrite(e.key);
    void store.persist.rehydrate();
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
