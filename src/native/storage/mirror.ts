/**
 * The phone app's copy of every saved store (rules and reasons: ./mirrorRules.ts). At start-up `reconcileStorage()`
 * compares the WebView's localStorage with the copy on disk and acts once; afterwards every save is copied over a
 * moment later (`setAppStorageListener`), and at once when the app goes to the background (`flushMirror`).
 */
import { ERASE_SIGNAL_KEY, GARDEN_KEYS, listAppKeys, sealAppStorage } from '@/features/settings/dataTools';
import { appStorage, pendingWriteKeys, readAppValue, setAppStorageListener, storageIsMemoryOnly } from '@/stores/safeStorage';
import { MIRROR_FOLDER, mirrorDirectory, readText, removeFolder, writeText } from '../files';
import {
  decideBoot,
  decodeSlot,
  encodeSlot,
  makeSlot,
  MIRROR_MARKER_KEY,
  pickSlots,
  RESTORED_FROM_MIRROR_KEY,
  sameEntries,
  type BootDecision,
  type Entries,
  type MirrorSlot,
  type SlotName,
} from './mirrorRules';

/** Copy this long after the last save… */
const DEBOUNCE_MS = 800;
/** …but never later than this after the first unsaved change. */
const MAX_WAIT_MS = 5000;

const slotPath = (s: SlotName) => `${MIRROR_FOLDER}/stores-${s}.json`;

export interface MirrorStatus {
  /** What start-up decided (null before it ran). */
  decision: BootDecision['kind'] | null;
  /** `on`: copying · `hold`: leaving the copy alone this session · `off`: not started. */
  status: 'off' | 'on' | 'hold';
  gen: number;
  keys: number;
  lastWriteAt: string | null;
  error: string | null;
}

const state = {
  decision: null as BootDecision['kind'] | null,
  status: 'off' as MirrorStatus['status'],
  gen: 0,
  writeTo: 'a' as SlotName,
  last: null as Entries | null,
  lastWriteAt: null as string | null,
  error: null as string | null,
};
let chain: Promise<void> = Promise.resolve();
let timer: ReturnType<typeof setTimeout> | undefined;
let firstChangeAt = 0;
let listening = false;

export function mirrorStatus(): MirrorStatus {
  return {
    decision: state.decision,
    status: state.status,
    gen: state.gen,
    keys: state.last ? Object.keys(state.last).length : 0,
    lastWriteAt: state.lastWriteAt,
    error: state.error,
  };
}

/** Every saved store as localStorage holds it now (saves still waiting for room included), never the erase signal. */
export function localEntries(): Entries {
  const keys = new Set(listAppKeys(appStorage()));
  for (const k of pendingWriteKeys()) if (k.startsWith('tc.')) keys.add(k);
  keys.delete(ERASE_SIGNAL_KEY);
  const out: Entries = {};
  for (const k of [...keys].sort()) {
    const v = readAppValue(k);
    if (v !== null) out[k] = v;
  }
  return out;
}

export async function readMirror(): Promise<{ slot: MirrorSlot | null; writeTo: SlotName }> {
  const dir = mirrorDirectory();
  const [a, b] = await Promise.all([readText(dir, slotPath('a')), readText(dir, slotPath('b'))]);
  const { current, writeTo } = pickSlots(decodeSlot(a), decodeSlot(b));
  return { slot: current, writeTo };
}

function hasMarker(): boolean {
  try {
    return localStorage.getItem(MIRROR_MARKER_KEY) !== null;
  } catch {
    return false;
  }
}

function setMarker(): void {
  try {
    if (!hasMarker()) localStorage.setItem(MIRROR_MARKER_KEY, JSON.stringify({ since: new Date().toISOString() }));
  } catch {
    /* blocked: the next start decides again */
  }
}

function restoredThisSession(): boolean {
  try {
    return sessionStorage.getItem(RESTORED_FROM_MIRROR_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Put the native copy back into localStorage, all or nothing, then start the app over (the stores read it as they
 * load). Returns false, with localStorage as it was, if it didn't fit.
 */
function putBack(entries: Entries): boolean {
  const s = localStorage;
  const before = localEntries();
  try {
    for (const k of listAppKeys(s)) s.removeItem(k);
    for (const [k, v] of Object.entries(entries)) s.setItem(k, v);
    s.setItem(MIRROR_MARKER_KEY, JSON.stringify({ since: new Date().toISOString(), restored: true }));
  } catch {
    try {
      for (const k of listAppKeys(s)) s.removeItem(k);
      for (const [k, v] of Object.entries(before)) s.setItem(k, v);
      s.removeItem(MIRROR_MARKER_KEY);
    } catch {
      /* best effort: it fitted a moment ago */
    }
    return false;
  }
  try {
    sessionStorage.setItem(RESTORED_FROM_MIRROR_KEY, '1');
  } catch {
    /* the guard is a nicety: the marker is back, so the next start syncs */
  }
  // The fresh in-memory stores must not write their empty state over what was just put back.
  sealAppStorage();
  window.location.reload();
  return true;
}

/**
 * Start-up (once, before anything else native): compare the two copies and act. Resolves to the decision;
 * `'restore'` means the page is reloading with the copy put back.
 */
export async function reconcileStorage(): Promise<BootDecision['kind']> {
  if (storageIsMemoryOnly()) {
    state.decision = 'hold';
    state.status = 'hold';
    return 'hold';
  }
  const { slot, writeTo } = await readMirror();
  const decision = decideBoot({
    marker: hasMarker(),
    mirror: slot?.entries ?? null,
    local: localEntries(),
    restoredThisSession: restoredThisSession(),
    gardenKeys: GARDEN_KEYS,
  });
  state.decision = decision.kind;
  state.gen = slot?.gen ?? 0;
  state.writeTo = writeTo;
  state.last = slot?.entries ?? null;
  if (decision.kind === 'restore') {
    if (putBack(decision.entries)) return 'restore';
    // It didn't fit: run on what's there this session, and leave the copy alone so the next start tries again.
    state.decision = 'hold';
    state.status = 'hold';
    return 'hold';
  }
  if (decision.kind === 'hold') {
    state.status = 'hold';
    return 'hold';
  }
  setMarker();
  state.status = 'on';
  await flushMirror();
  return decision.kind;
}

/** Copy every saved store to the native copy now (no-op when nothing changed since the last copy). */
export function flushMirror(): Promise<void> {
  if (timer !== undefined) clearTimeout(timer);
  timer = undefined;
  firstChangeAt = 0;
  chain = chain
    .then(async () => {
      if (state.status !== 'on') return;
      const entries = localEntries();
      if (state.last && sameEntries(entries, state.last)) return;
      const gen = state.gen + 1;
      const to = state.writeTo;
      try {
        await writeText(mirrorDirectory(), slotPath(to), encodeSlot(makeSlot(entries, gen)));
        state.gen = gen;
        state.writeTo = to === 'a' ? 'b' : 'a';
        state.last = entries;
        state.lastWriteAt = new Date().toISOString();
        state.error = null;
      } catch (err) {
        state.error = err instanceof Error ? err.message : String(err);
      }
    })
    .catch(() => undefined);
  return chain;
}

function scheduleFlush(): void {
  if (state.status !== 'on') return;
  const now = Date.now();
  if (!firstChangeAt) firstChangeAt = now;
  if (timer !== undefined) clearTimeout(timer);
  timer = setTimeout(() => void flushMirror(), now - firstChangeAt >= MAX_WAIT_MS ? 0 : DEBOUNCE_MS);
}

/** Copy saves as they happen (after `reconcileStorage()` turned copying on). Returns a stop function. */
export function startMirror(): () => void {
  // A listener that throws must never break saving.
  setAppStorageListener(() => {
    try {
      scheduleFlush();
    } catch {
      /* the next save or the background flush copies it */
    }
  });
  listening = true;
  return () => {
    setAppStorageListener(null);
    listening = false;
  };
}

/** "Delete all data": stop copying and remove the native copy (the page reloads right after). */
export async function eraseMirror(): Promise<void> {
  state.status = 'hold';
  if (timer !== undefined) clearTimeout(timer);
  await chain;
  await removeFolder(mirrorDirectory(), MIRROR_FOLDER);
  state.last = null;
  state.gen = 0;
}

/** Tests only. */
export function __resetMirror(): void {
  if (listening) setAppStorageListener(null);
  listening = false;
  if (timer !== undefined) clearTimeout(timer);
  timer = undefined;
  firstChangeAt = 0;
  chain = Promise.resolve();
  Object.assign(state, { decision: null, status: 'off', gen: 0, writeTo: 'a', last: null, lastWriteAt: null, error: null });
}
