/**
 * The phone app's copy of every saved store, kept where the OS never clears it (src/native/storage/mirror.ts). Pure
 * rules, tested in tests/unit/native-storage.test.ts.
 *
 * Why a copy: inside the app, the stores still save to the WebView's localStorage, synchronously, exactly as on the
 * web (every store hydrates from it at start-up). But the OS may clear a WebView's website data when the phone runs
 * low on space. So every change is also copied, a moment later, into a file in the app's own storage, and the app
 * puts that copy back if the WebView's storage ever comes back empty.
 *
 * Two files take turns ("slots" a and b), each a complete copy with a generation number and a size check: a write
 * cut short by a crash leaves a file that fails the check, and the other slot still holds the previous copy.
 */

/** Saved-store text by key (`tc.*` → string), exactly as localStorage holds it. */
export type Entries = Record<string, string>;

export const MIRROR_FORMAT = 1;

/** One slot file: every saved store at one moment. */
export interface MirrorSlot {
  format: typeof MIRROR_FORMAT;
  /** Grows by one with every write; the newer valid slot wins. */
  gen: number;
  savedAt: string;
  entries: Entries;
  /** Characters across all keys and values (a cut or edited file fails this). */
  size: number;
}

export type SlotName = 'a' | 'b';

/**
 * localStorage key that says "this WebView storage is the one the native copy follows". It is written by the native
 * side only, and it is not a `tc.` key, so exports, restores and "Delete all data" never touch it. If the OS clears
 * the WebView's storage, this goes with it: that is how a lost store is told apart from an erased one.
 */
export const MIRROR_MARKER_KEY = 'tc-native.mirror';
/** sessionStorage: the native copy was put back in this session (never twice in a row). */
export const RESTORED_FROM_MIRROR_KEY = 'tc-native.restored';

const KEY_RE = /^tc\.[A-Za-z0-9._-]{1,160}$/;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export function entriesSize(entries: Entries): number {
  let n = 0;
  for (const [k, v] of Object.entries(entries)) n += k.length + v.length;
  return n;
}

export function sameEntries(a: Entries | null, b: Entries | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  for (const k of ka) if (a[k] !== b[k]) return false;
  return true;
}

export function makeSlot(entries: Entries, gen: number, now: Date = new Date()): MirrorSlot {
  return { format: MIRROR_FORMAT, gen, savedAt: now.toISOString(), entries, size: entriesSize(entries) };
}

export function encodeSlot(slot: MirrorSlot): string {
  return JSON.stringify(slot);
}

/** A slot file's text → the slot, or null when it is missing, cut short, from a newer format or not ours. */
export function decodeSlot(text: string | null | undefined): MirrorSlot | null {
  if (typeof text !== 'string' || text.length === 0) return null;
  let v: unknown;
  try {
    v = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(v) || v.format !== MIRROR_FORMAT) return null;
  const { gen, savedAt, entries, size } = v;
  if (typeof gen !== 'number' || !Number.isInteger(gen) || gen < 1) return null;
  if (typeof savedAt !== 'string' || Number.isNaN(Date.parse(savedAt))) return null;
  if (!isRecord(entries) || typeof size !== 'number') return null;
  const out: Entries = {};
  for (const [k, val] of Object.entries(entries)) {
    if (!KEY_RE.test(k) || typeof val !== 'string') return null;
    out[k] = val;
  }
  if (entriesSize(out) !== size) return null;
  return { format: MIRROR_FORMAT, gen, savedAt, entries: out, size };
}

/** The newer of two valid slots, and the slot the next write goes to (the other one). */
export function pickSlots(a: MirrorSlot | null, b: MirrorSlot | null): { current: MirrorSlot | null; currentName: SlotName | null; writeTo: SlotName } {
  if (a && (!b || a.gen >= b.gen)) return { current: a, currentName: 'a', writeTo: 'b' };
  if (b) return { current: b, currentName: 'b', writeTo: 'a' };
  return { current: null, currentName: null, writeTo: 'a' };
}

/** Who the companion is and how it has grown: without both, there is no garden to keep or bring back. */
export function hasGarden(entries: Entries | null | undefined, gardenKeys: readonly string[]): boolean {
  if (!entries) return false;
  return gardenKeys.every((k) => typeof entries[k] === 'string' && entries[k]!.length > 0);
}

export type BootDecision =
  /** Nothing saved anywhere yet (a new install): start copying from now on. */
  | { kind: 'fresh' }
  /** The first run with a native copy, and the WebView already has saved data: copy it over once. */
  | { kind: 'move' }
  /** The WebView's storage was cleared but the native copy has the garden: put it back, then reload. */
  | { kind: 'restore'; entries: Entries }
  /** It was put back once this session and is still missing: leave the native copy alone and don't copy over it. */
  | { kind: 'hold' }
  /** Normal start: the WebView storage is the working copy and the native copy catches up with it. */
  | { kind: 'sync' };

export interface BootInput {
  /** `MIRROR_MARKER_KEY` is in localStorage. */
  marker: boolean;
  /** The native copy's stores (null: there is none, or neither slot could be read). */
  mirror: Entries | null;
  /** What localStorage holds now (`tc.*`). */
  local: Entries;
  /** `RESTORED_FROM_MIRROR_KEY` is set: this session already put the copy back once. */
  restoredThisSession: boolean;
  gardenKeys: readonly string[];
}

/**
 * What to do with the two copies at start-up. The WebView's copy wins whenever it has a garden (it is always at least
 * as new: the native copy follows it). The native copy is put back only when the marker is gone (the WebView's
 * storage was cleared) and the WebView has no garden while the copy has one. After "Delete all data" the marker
 * stays, so the erase reaches the native copy too, as an ordinary sync.
 */
export function decideBoot({ marker, mirror, local, restoredThisSession, gardenKeys }: BootInput): BootDecision {
  const mirrorHasData = !!mirror && Object.keys(mirror).length > 0;
  if (!mirrorHasData) return Object.keys(local).length > 0 ? { kind: 'move' } : { kind: 'fresh' };
  if (!marker && hasGarden(mirror, gardenKeys) && !hasGarden(local, gardenKeys)) {
    return restoredThisSession ? { kind: 'hold' } : { kind: 'restore', entries: mirror! };
  }
  return { kind: 'sync' };
}
