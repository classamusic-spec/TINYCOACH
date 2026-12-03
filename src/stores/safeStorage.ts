/**
 * Saving that never breaks the app (data audit 2026-11-30). Every persisted store saves through
 * `safeJSONStorage()` instead of zustand's `createJSONStorage(() => localStorage)`:
 *
 * - **Blocked storage** (private modes, "block all cookies"): reading `localStorage` throws, and zustand's own
 *   helper then attaches no persistence at all. Here the garden lives in memory for this visit instead, and
 *   `storageStatus` is `'memory'`.
 * - **Full storage**: a write that doesn't fit never throws out of a store's `set()` (zustand rethrows it, which left
 *   actions half-done). The change stays in memory, is kept as a pending write and goes out with the next save;
 *   `storageStatus` is `'full'` until it lands.
 * - **All or nothing**: writes made inside `persistTogether()` (a habit check and its XP) land together. While a
 *   write is pending, every later save carries it along, so storage never holds half of a change.
 * - **Unreadable saves**: text that isn't a saved store is copied aside to `<key>.unreadable` before anything can
 *   write over it (nothing is lost for good), and the store starts from its defaults.
 *
 * The UI reads `useStorageStatus()`: `'ok' | 'memory' | 'full'`.
 */
import { create } from 'zustand';
import type { PersistStorage, StateStorage, StorageValue } from 'zustand/middleware';

/** `ok`: saving works · `memory`: this browser blocks site storage, nothing outlives the visit · `full`: the latest changes didn't fit. */
export type StorageStatus = 'ok' | 'memory' | 'full';

/** Where a copy of unreadable saved text is kept (`tc.progress.v1` → `tc.progress.v1.unreadable`). */
export const UNREADABLE_SUFFIX = '.unreadable';
export const unreadableKey = (key: string): string => `${key}${UNREADABLE_SUFFIX}`;

/* ------------------------------------------------------------------ status */

const statusStore = create<{ status: StorageStatus }>(() => ({ status: 'ok' }));

/** React: the current saving status; re-renders when saving starts or stops working. */
export function useStorageStatus(): StorageStatus {
  return statusStore((s) => s.status);
}

export function getStorageStatus(): StorageStatus {
  return statusStore.getState().status;
}

/** Called with the new status whenever it changes. Returns an unsubscribe. */
export function subscribeStorageStatus(fn: (status: StorageStatus) => void): () => void {
  return statusStore.subscribe((s, prev) => {
    if (s.status !== prev.status) fn(s.status);
  });
}

/* ----------------------------------------------------------------- backend */

/** A `Storage` that lives in memory (used when the browser blocks site storage). */
export class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  [name: string]: unknown;
  get length(): number {
    return this.map.size;
  }
  key(index: number): string | null {
    return [...this.map.keys()][index] ?? null;
  }
  getItem(key: string): string | null {
    return this.map.get(String(key)) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(String(key), String(value));
  }
  removeItem(key: string): void {
    this.map.delete(String(key));
  }
  clear(): void {
    this.map.clear();
  }
}

let memory: MemoryStorage | null = null;

function deviceStorage(): Storage | null {
  try {
    const s = globalThis.localStorage; // the getter itself throws SecurityError when site data is blocked
    if (!s) return null;
    void s.length; // some engines only throw on first use
    return s;
  } catch {
    return null;
  }
}

/**
 * Where app data lives: this device's `localStorage`, or (once the browser has refused it) memory for the rest of
 * the visit. Never throws.
 */
export function appStorage(): Storage {
  if (memory) return memory;
  const s = deviceStorage();
  if (s) return s;
  memory = new MemoryStorage();
  statusStore.setState({ status: 'memory' });
  return memory;
}

/** True when nothing can be saved on this device for this visit. */
export function storageIsMemoryOnly(): boolean {
  appStorage();
  return memory !== null;
}

/* ---------------------------------------------- native (b4): change listener */

// The phone app copies saved stores into storage the OS won't clear (src/native/storage/mirror.ts): it listens here
// and copies what changed a moment later. Nothing listens in a browser.
let changed: (() => void) | null = null;

/** Called after saved data changed (a save landed, or a store was removed); null stops it. */
export function setAppStorageListener(fn: (() => void) | null): void {
  changed = fn;
}

/* ---------------------------------------------------------- pending writes */

/** Newest value per key that hasn't reached storage yet (it didn't fit). */
const pending = new Map<string, string>();
/** Writes held back by `persistTogether()` until the end of the group. */
const queued = new Map<string, string>();
/** Unreadable saved text whose aside copy couldn't be written yet: its key is never written over before it is. */
const unsavedAside = new Map<string, string>();
let groupDepth = 0;

function updateStatus(): void {
  const now = statusStore.getState().status;
  if (now === 'memory') return; // memory mode lasts for the whole visit
  const next: StorageStatus = pending.size > 0 ? 'full' : 'ok';
  if (next !== now) statusStore.setState({ status: next });
}

function putBack(store: Storage, key: string, before: string | null): void {
  try {
    if (before === null) store.removeItem(key);
    else store.setItem(key, before);
  } catch {
    /* best effort: it was there a moment ago */
  }
}

/**
 * Write `writes` plus everything still pending, all or nothing. Returns false (and keeps it all pending) when
 * storage refuses any of it.
 */
function commit(writes: ReadonlyMap<string, string>): boolean {
  const store = appStorage();
  const all = new Map(pending);
  for (const [k, v] of writes) all.set(k, v);
  if (all.size === 0) return true;
  const several = all.size > 1;
  const written: [string, string | null][] = [];
  try {
    for (const [key, value] of all) {
      // An unreadable save is copied aside before its key is ever written over.
      const aside = unsavedAside.get(key);
      if (aside !== undefined) {
        store.setItem(unreadableKey(key), aside);
        unsavedAside.delete(key);
      }
      const before = several ? store.getItem(key) : null;
      store.setItem(key, value);
      if (several) written.push([key, before]);
    }
  } catch (err) {
    for (const [key, before] of written.reverse()) putBack(store, key, before);
    const wasSaving = pending.size === 0;
    for (const [key, value] of all) pending.set(key, value);
    updateStatus();
    if (wasSaving) console.warn('[storage] saving is paused: storage refused a write; changes stay in memory until it fits', err);
    return false;
  }
  pending.clear();
  updateStatus();
  changed?.(); // native (b4)
  return true;
}

function save(key: string, value: string): void {
  if (groupDepth > 0) queued.set(key, value);
  else commit(new Map([[key, value]]));
}

/**
 * Run `fn` and save every store it changed together: all of it reaches storage, or none of it does (and it stays
 * pending). Groups nest; the outermost one saves.
 */
export function persistTogether<T>(fn: () => T): T {
  groupDepth += 1;
  try {
    return fn();
  } finally {
    groupDepth -= 1;
    if (groupDepth === 0 && queued.size > 0) {
      const writes = new Map(queued);
      queued.clear();
      commit(writes);
    }
  }
}

/** Try the pending writes again (e.g. after space was freed). True when nothing is left unsaved. */
export function retryPendingWrites(): boolean {
  return pending.size === 0 ? true : commit(new Map());
}

/** Keys whose newest value is only in memory. */
export function pendingWriteKeys(): string[] {
  return [...pending.keys()];
}

/** Newest saved-or-pending text for a key (what the stores would read back). */
export function readAppValue(key: string): string | null {
  const waiting = queued.get(key) ?? pending.get(key);
  if (waiting !== undefined) return waiting;
  try {
    return appStorage().getItem(key);
  } catch {
    return null;
  }
}

/**
 * Another tab saved `key`: its copy is newer than ours, so ours must never be written over it later.
 * (stores/crossTab.ts calls this before reading the key back.)
 */
export function discardPendingWrite(key: string): void {
  pending.delete(key);
  queued.delete(key);
  updateStatus();
}

/* --------------------------------------------------------- zustand adapter */

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** `{ state, version }` as zustand saves it (an empty `state` is fine: the store starts from its defaults). */
function readEnvelope<S>(raw: string): StorageValue<S> | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(parsed) || !('state' in parsed)) return null;
  const { state, version } = parsed;
  if (state !== null && state !== undefined && !isRecord(state)) return null;
  return typeof version === 'number' ? { state: state as S, version } : { state: state as S };
}

export interface SafeStorageOptions {
  /**
   * Read and write through this storage instead of the app's (Little Sprouts keeps its own namespace-checked
   * adapter, which never throws). Pending writes and groups apply to the app storage only.
   */
  backend?: StateStorage;
}

/** The persist storage every saved store uses (see the top of this file). */
export function safeJSONStorage<S>(options: SafeStorageOptions = {}): PersistStorage<S> {
  const { backend } = options;
  const read = (key: string): string | null => {
    if (!backend) return readAppValue(key);
    try {
      const v = backend.getItem(key);
      return typeof v === 'string' ? v : null;
    } catch {
      return null;
    }
  };
  const keepAside = (key: string, raw: string): boolean => {
    try {
      if (backend) backend.setItem(unreadableKey(key), raw);
      else appStorage().setItem(unreadableKey(key), raw);
      return true;
    } catch {
      if (!backend) unsavedAside.set(key, raw); // copied first when the key is next written (see commit)
      return false;
    }
  };
  return {
    getItem: (key) => {
      const raw = read(key);
      if (raw === null) return null;
      const envelope = readEnvelope<S>(raw);
      if (envelope) return envelope;
      const kept = keepAside(key, raw);
      console.warn(`[storage] ${key} could not be read; it starts fresh${kept ? ` and a copy is kept as ${unreadableKey(key)}` : ''}`);
      return null;
    },
    setItem: (key, value) => {
      let text: string;
      try {
        text = JSON.stringify(value);
      } catch (err) {
        console.error(`[storage] ${key} could not be saved`, err);
        return;
      }
      if (!backend) {
        save(key, text);
        return;
      }
      try {
        backend.setItem(key, text);
      } catch {
        /* the backend keeps its own fallback */
      }
    },
    removeItem: (key) => {
      if (backend) {
        try {
          backend.removeItem(key);
        } catch {
          /* nothing to remove */
        }
        return;
      }
      pending.delete(key);
      queued.delete(key);
      const aside = unsavedAside.get(key);
      try {
        if (aside !== undefined) {
          appStorage().setItem(unreadableKey(key), aside);
          unsavedAside.delete(key);
        }
        appStorage().removeItem(key);
      } catch {
        /* keep the unreadable text where it is */
      }
      updateStatus();
      changed?.(); // native (b4)
    },
  };
}

/** Tests: forget memory mode, pending writes and the status. */
export function __resetSafeStorage(): void {
  memory = null;
  pending.clear();
  queued.clear();
  unsavedAside.clear();
  groupDepth = 0;
  statusStore.setState({ status: 'ok' });
}
