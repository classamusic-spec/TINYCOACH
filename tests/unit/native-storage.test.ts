/**
 * Storage the OS won't clear (b4/native, retention 6): the slot files that survive a cut write, the start-up decision
 * (fresh, the one-time move, put back after the WebView lost its storage, hold, sync, an erase), and the copy that
 * follows every save — with an in-memory @capacitor/filesystem.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  decideBoot,
  decodeSlot,
  encodeSlot,
  makeSlot,
  MIRROR_MARKER_KEY,
  pickSlots,
  RESTORED_FROM_MIRROR_KEY,
  type Entries,
} from '@/native/storage/mirrorRules';
import { GARDEN_KEYS } from '@/features/settings/dataTools';
import { __resetSafeStorage, safeJSONStorage } from '@/stores/safeStorage';

const disk = vi.hoisted(() => new Map<string, string>());

vi.mock('@capacitor/filesystem', () => ({
  Directory: { Data: 'DATA', Library: 'LIBRARY', LibraryNoCloud: 'LIBRARY_NO_CLOUD', Documents: 'DOCUMENTS', Cache: 'CACHE' },
  Encoding: { UTF8: 'utf8' },
  Filesystem: {
    readFile: vi.fn(async ({ directory, path }: { directory: string; path: string }) => {
      const v = disk.get(`${directory}/${path}`);
      if (v === undefined) throw new Error('File does not exist.');
      return { data: v };
    }),
    writeFile: vi.fn(async ({ directory, path, data }: { directory: string; path: string; data: string }) => {
      disk.set(`${directory}/${path}`, data);
      return { uri: path };
    }),
    readdir: vi.fn(async ({ directory, path }: { directory: string; path: string }) => {
      const prefix = `${directory}/${path}/`;
      const files = [...disk.keys()].filter((k) => k.startsWith(prefix)).map((k) => ({ name: k.slice(prefix.length), type: 'file' }));
      if (files.length === 0) throw new Error('Directory does not exist.');
      return { files };
    }),
    deleteFile: vi.fn(async ({ directory, path }: { directory: string; path: string }) => void disk.delete(`${directory}/${path}`)),
    rmdir: vi.fn(async ({ directory, path }: { directory: string; path: string }) => {
      for (const k of [...disk.keys()]) if (k.startsWith(`${directory}/${path}/`)) disk.delete(k);
    }),
  },
}));

const garden = (name = 'Pip', seed = 'seed-a'): Entries => ({
  'tc.profile.v1': JSON.stringify({ state: { onboarded: true, petName: name }, version: 1 }),
  'tc.progress.v1': JSON.stringify({ state: { xp: 40, deckSeed: seed }, version: 3 }),
  'tc.habits.v1': JSON.stringify({ state: { habits: [], completions: {} }, version: 2 }),
});

describe('slot files', () => {
  it('round-trip, and a cut, edited or foreign file reads as missing', () => {
    const slot = makeSlot(garden(), 3, new Date('2026-12-02T10:00:00Z'));
    const text = encodeSlot(slot);
    expect(decodeSlot(text)).toEqual(slot);
    expect(decodeSlot(text.slice(0, text.length - 7))).toBeNull(); // cut short
    const edited = text.replace('\\"xp\\":40', '\\"xp\\":4000');
    expect(edited).not.toBe(text);
    expect(decodeSlot(edited)).toBeNull(); // size check
    expect(decodeSlot(JSON.stringify({ ...slot, format: 2 }))).toBeNull();
    expect(decodeSlot(JSON.stringify({ ...slot, entries: { 'other.key': 'x' }, size: 10 }))).toBeNull();
    expect(decodeSlot(null)).toBeNull();
    expect(decodeSlot('')).toBeNull();
  });

  it('the newer valid slot wins; the next write goes to the other one', () => {
    const a = makeSlot(garden(), 4);
    const b = makeSlot(garden('Bo'), 5);
    expect(pickSlots(a, b)).toMatchObject({ current: b, currentName: 'b', writeTo: 'a' });
    expect(pickSlots(a, null)).toMatchObject({ current: a, writeTo: 'b' });
    expect(pickSlots(null, null)).toMatchObject({ current: null, writeTo: 'a' });
  });
});

describe('the start-up decision', () => {
  const base = { marker: true, mirror: garden(), local: garden(), restoredThisSession: false, gardenKeys: GARDEN_KEYS };

  it('a new install starts fresh; a first run with saved WebView data copies it over once', () => {
    expect(decideBoot({ ...base, marker: false, mirror: null, local: {} })).toEqual({ kind: 'fresh' });
    expect(decideBoot({ ...base, marker: false, mirror: {}, local: {} })).toEqual({ kind: 'fresh' });
    expect(decideBoot({ ...base, marker: false, mirror: null })).toEqual({ kind: 'move' });
  });

  it('puts the copy back only when the WebView lost its storage (marker gone, no garden) — once per session', () => {
    expect(decideBoot({ ...base, marker: false, local: {} })).toEqual({ kind: 'restore', entries: garden() });
    expect(decideBoot({ ...base, marker: false, local: { 'tc.settings.v1': '{}' } }).kind).toBe('restore'); // fresh writes don't count
    expect(decideBoot({ ...base, marker: false, local: {}, restoredThisSession: true })).toEqual({ kind: 'hold' });
  });

  it('the WebView copy wins whenever it has a garden, and an erase (marker kept) reaches the copy as a sync', () => {
    expect(decideBoot({ ...base, marker: false, local: garden('Other') })).toEqual({ kind: 'sync' });
    expect(decideBoot(base)).toEqual({ kind: 'sync' });
    expect(decideBoot({ ...base, local: {} })).toEqual({ kind: 'sync' });
  });
});

describe('the copy on disk', () => {
  let m: typeof import('@/native/storage/mirror');
  const proto = Storage.prototype;
  const { setItem, removeItem } = proto;
  const NOCLOUD = 'LIBRARY_NO_CLOUD/mirror';

  const slotOnDisk = (name: 'a' | 'b') => decodeSlot(disk.get(`${NOCLOUD}/stores-${name}.json`) ?? null);
  const newest = () => pickSlots(slotOnDisk('a'), slotOnDisk('b')).current;
  const seedLocal = (e: Entries) => Object.entries(e).forEach(([k, v]) => localStorage.setItem(k, v));

  beforeEach(async () => {
    (globalThis as Record<string, unknown>).Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios' };
    disk.clear();
    localStorage.clear();
    sessionStorage.clear();
    __resetSafeStorage();
    m = await import('@/native/storage/mirror');
    m.__resetMirror();
  });

  afterEach(() => {
    proto.setItem = setItem; // undo a seal from a put-back
    proto.removeItem = removeItem;
    m.__resetMirror();
    delete (globalThis as Record<string, unknown>).Capacitor;
  });

  it('a new install: starts copying, marks the WebView storage, keeps the copy in Library/NoCloud on iOS', async () => {
    expect(await m.reconcileStorage()).toBe('fresh');
    expect(localStorage.getItem(MIRROR_MARKER_KEY)).not.toBeNull();
    expect(newest()).toMatchObject({ gen: 1, entries: {} });
    expect(m.mirrorStatus()).toMatchObject({ decision: 'fresh', status: 'on' });
  });

  it('the one-time move copies every saved store (not the erase signal) and then follows each save', async () => {
    seedLocal({ ...garden(), 'tc.erase-signal': '1' });
    expect(await m.reconcileStorage()).toBe('move');
    expect(newest()!.entries).toEqual(garden());
    m.startMirror();
    const storage = safeJSONStorage<{ n: number }>();
    storage.setItem('tc.focus.v1', { state: { n: 1 }, version: 1 });
    await new Promise((r) => setTimeout(r, 950)); // the copy waits for saves to settle
    await m.flushMirror();
    expect(newest()).toMatchObject({ gen: 2 });
    expect(JSON.parse(newest()!.entries['tc.focus.v1']!)).toEqual({ state: { n: 1 }, version: 1 });
    // the two slots took turns, so a cut write leaves the previous copy readable
    expect(slotOnDisk('a')!.gen + slotOnDisk('b')!.gen).toBe(3);
    disk.set(`${NOCLOUD}/stores-b.json`, '{"format":1,"gen":2,'); // the newest write was cut short
    expect((await m.readMirror()).slot).toMatchObject({ gen: 1 });
  });

  it('nothing changed: nothing is written', async () => {
    seedLocal(garden());
    await m.reconcileStorage();
    const before = disk.size;
    await m.flushMirror();
    await m.flushMirror();
    expect(disk.size).toBe(before);
    expect(m.mirrorStatus().gen).toBe(1);
  });

  it('the WebView lost its storage: the copy goes back in, sealed, and the app starts over', async () => {
    disk.set(`${NOCLOUD}/stores-a.json`, encodeSlot(makeSlot(garden('Pip'), 7)));
    localStorage.setItem('tc.settings.v1', '{"state":{},"version":4}'); // written by the fresh start meanwhile
    expect(await m.reconcileStorage()).toBe('restore');
    expect(JSON.parse(localStorage.getItem('tc.profile.v1')!).state.petName).toBe('Pip');
    expect(localStorage.getItem('tc.settings.v1')).toBeNull(); // the fresh start's writes are gone
    expect(localStorage.getItem(MIRROR_MARKER_KEY)).not.toBeNull();
    expect(sessionStorage.getItem(RESTORED_FROM_MIRROR_KEY)).toBe('1');
    localStorage.setItem('tc.profile.v1', 'stale'); // the old in-memory stores can't write over it now
    expect(JSON.parse(localStorage.getItem('tc.profile.v1')!).state.petName).toBe('Pip');
  });

  it('putting it back didn’t fit: everything stays as it was and the copy is left alone (hold)', async () => {
    disk.set(`${NOCLOUD}/stores-a.json`, encodeSlot(makeSlot(garden('Pip'), 7)));
    localStorage.setItem('tc.settings.v1', 'fresh');
    let writes = 0;
    proto.setItem = function (this: Storage, k: string, v: string) {
      if (String(k).startsWith('tc.profile') && ++writes > 0) throw new DOMException('full', 'QuotaExceededError');
      return setItem.call(this, k, v);
    };
    expect(await m.reconcileStorage()).toBe('hold');
    proto.setItem = setItem;
    expect(localStorage.getItem('tc.settings.v1')).toBe('fresh');
    expect(localStorage.getItem(MIRROR_MARKER_KEY)).toBeNull();
    expect(m.mirrorStatus()).toMatchObject({ decision: 'hold', status: 'hold' });
    await m.flushMirror();
    expect(newest()).toMatchObject({ gen: 7 }); // untouched
  });

  it('already put back once this session: hold, never a reload loop, never a copy over the good one', async () => {
    disk.set(`${NOCLOUD}/stores-a.json`, encodeSlot(makeSlot(garden(), 2)));
    sessionStorage.setItem(RESTORED_FROM_MIRROR_KEY, '1');
    expect(await m.reconcileStorage()).toBe('hold');
    await m.flushMirror();
    expect(newest()).toMatchObject({ gen: 2 });
  });

  it('after "Delete all data" (marker kept) the copy follows the empty storage; eraseMirror removes it at once', async () => {
    disk.set(`${NOCLOUD}/stores-a.json`, encodeSlot(makeSlot(garden(), 2)));
    localStorage.setItem(MIRROR_MARKER_KEY, '{}');
    expect(await m.reconcileStorage()).toBe('sync');
    expect(newest()).toMatchObject({ gen: 3, entries: {} });
    await m.eraseMirror();
    expect([...disk.keys()].filter((k) => k.startsWith(NOCLOUD))).toEqual([]);
    seedLocal(garden());
    await m.flushMirror();
    expect([...disk.keys()].filter((k) => k.startsWith(NOCLOUD))).toEqual([]); // stopped until the reload
  });

  it('Android keeps the copy in the app’s files (left out of Auto Backup by the res/xml rules)', async () => {
    (globalThis as Record<string, unknown>).Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android' };
    seedLocal(garden());
    await m.reconcileStorage();
    expect(disk.has('DATA/mirror/stores-a.json')).toBe(true);
  });
});
