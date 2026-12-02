/**
 * Data audit 2026-11-30 — backups and other tabs:
 * - a backup is trial-loaded key by key before anything is replaced: unusable stores and backups without a garden
 *   are refused (bug 3); the retired Little Sprouts data in a backup is ignored, whatever its shape (D-098);
 * - only a real erase reloads other tabs: removing Little Sprouts saved data or a restore that doesn't fit never does
 *   (bug 9);
 * - a file that isn't a backup says so, not "that doesn't look like a transfer code" (bug 11).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BackupError, readBackupFile, readBackupText, validateBackupPayload, type BackupProblem } from '@/features/safety/backup';
import {
  deleteAllLocalData,
  ERASE_SIGNAL_KEY,
  EXPORT_VERSION,
  hasLegacySproutsData,
  listAppKeys,
  LITTLE_SPROUTS_LEGACY_KEY,
  removeLegacySproutsData,
  replaceAllLocalData,
  type ExportPayload,
} from '@/features/settings/dataTools';
import { installCrossTabSync } from '@/stores/crossTab';
import { useMood } from '@/stores/moodStore';
import { useHabits } from '@/stores/habitStore';
import { __resetSafeStorage } from '@/stores/safeStorage';
import onboarded from './fixtures/saves/onboarded-400cd95.json';

const garden = onboarded as Record<string, string>;
const envelope = (key: string) => JSON.parse(garden[key]!) as { state: Record<string, unknown>; version: number };

function payload(data: Record<string, unknown>): ExportPayload {
  return { app: 'tiny-coach', kind: 'full-local-export', exportedAt: '2026-11-30T12:00:00.000Z', version: EXPORT_VERSION, note: '', data };
}
const fullGarden = (over: Record<string, unknown> = {}) =>
  payload({ ...Object.fromEntries(Object.keys(garden).map((k) => [k, envelope(k)])), ...over });

function problemOf(fn: () => unknown): BackupProblem | 'ok' | 'other' {
  try {
    fn();
    return 'ok';
  } catch (err) {
    return err instanceof BackupError ? err.problem : 'other';
  }
}

/** Read a backup the way Settings does (validated, then trial-loaded store by store). */
async function readProblem(p: ExportPayload): Promise<BackupProblem | 'ok' | 'other'> {
  try {
    await readBackupText(JSON.stringify(p));
    return 'ok';
  } catch (err) {
    return err instanceof BackupError ? err.problem : 'other';
  }
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  __resetSafeStorage();
});

describe('backups are trial-loaded before anything is replaced (bug 3)', () => {
  it('a real backup passes untouched', async () => {
    const b = await readBackupText(JSON.stringify(fullGarden()));
    expect(Object.keys(b.entries).sort()).toEqual(Object.keys(garden).sort());
    for (const k of Object.keys(garden)) expect(JSON.parse(b.entries[k]!)).toEqual(envelope(k));
  });

  it('a backup’s Little Sprouts data (retired, D-098) is ignored: any shape passes, and it is never restored', async () => {
    for (const legacy of [{ state: { parent: null, progress: null, session: null }, version: 1 }, { state: 'oops', version: 99 }, 'garbage']) {
      const b = await readBackupText(JSON.stringify(fullGarden({ [LITTLE_SPROUTS_LEGACY_KEY]: legacy })));
      expect(LITTLE_SPROUTS_LEGACY_KEY in b.entries).toBe(false);
      expect(Object.keys(b.entries).sort()).toEqual(Object.keys(garden).sort());
    }
    // Even handed straight to the restore, a backup’s copy doesn’t land, and this device’s own copy stays as it was.
    const mine = JSON.stringify({ state: { progress: { stars: 3 } }, version: 1 });
    localStorage.setItem(LITTLE_SPROUTS_LEGACY_KEY, mine);
    replaceAllLocalData({ ...validateBackupPayload(fullGarden()).entries, [LITTLE_SPROUTS_LEGACY_KEY]: '{"state":{},"version":1}' });
    expect(localStorage.getItem(LITTLE_SPROUTS_LEGACY_KEY)).toBe(mine);
    expect(localStorage.getItem('tc.profile.v1')).toBe(garden['tc.profile.v1']);
  });

  it('refuses a store it couldn’t load, or one saved by a newer version', async () => {
    expect(await readProblem(fullGarden({ 'tc.habits.v1': 'garbage' }))).toBe('damaged');
    expect(await readProblem(fullGarden({ 'tc.habits.v1': { state: 'oops', version: 1 } }))).toBe('damaged');
    expect(await readProblem(fullGarden({ 'tc.progress.v1': { state: {}, version: 99 } }))).toBe('too-new');
    expect(await readProblem(fullGarden({ 'tc.mood.v1': { state: { entries: null }, version: 1 } }))).toBe('ok');
  });

  it('requires the garden itself: who the companion is and how it has grown', () => {
    const noProgress = fullGarden();
    delete noProgress.data['tc.progress.v1'];
    expect(problemOf(() => validateBackupPayload(noProgress))).toBe('damaged');
    const noProfile = fullGarden();
    delete noProfile.data['tc.profile.v1'];
    expect(problemOf(() => validateBackupPayload(noProfile))).toBe('damaged');
    expect(problemOf(() => validateBackupPayload(payload({ 'tc.habits.v1': envelope('tc.habits.v1') })))).toBe('damaged');
  });

  it('a picked file that isn’t a backup says so (bug 11)', async () => {
    const problem = async (blob: Blob) => {
      try {
        await readBackupFile(blob);
        return 'ok';
      } catch (err) {
        return err instanceof BackupError ? err.problem : 'other';
      }
    };
    expect(await problem(new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 1, 2, 3])], { type: 'image/png' }))).toBe('not-tiny-coach');
    expect(await problem(new Blob([''], { type: 'application/json' }))).toBe('not-tiny-coach');
    expect(await problem(new Blob(['just some notes'], { type: 'text/plain' }))).toBe('not-tiny-coach');
    expect(await problem(new Blob(['{"app": "tiny'], { type: 'application/json' }))).toBe('damaged');
    expect(await problem(new Blob([JSON.stringify(fullGarden())], { type: 'application/json' }))).toBe('ok');
  });
});

describe('only a real erase reloads other tabs (bug 9)', () => {
  let reload: ReturnType<typeof vi.fn<() => void>>;
  let off: () => void;
  /** Every change this tab makes to localStorage, as the storage events another tab would receive. */
  let events: StorageEvent[];
  const originals = { set: Storage.prototype.setItem, remove: Storage.prototype.removeItem, clear: Storage.prototype.clear };

  beforeEach(() => {
    reload = vi.fn<() => void>();
    off = installCrossTabSync({ reload, seal: vi.fn() });
    events = [];
    Storage.prototype.setItem = function setItem(this: Storage, key: string, value: string) {
      const old = this.getItem(key);
      originals.set.call(this, key, value);
      if (this === localStorage && old !== String(value)) events.push(new StorageEvent('storage', { key, oldValue: old, newValue: String(value), storageArea: localStorage }));
    };
    Storage.prototype.removeItem = function removeItem(this: Storage, key: string) {
      const old = this.getItem(key);
      originals.remove.call(this, key);
      if (this === localStorage && old !== null) events.push(new StorageEvent('storage', { key, oldValue: old, newValue: null, storageArea: localStorage }));
    };
    for (const [k, v] of Object.entries(garden)) originals.set.call(localStorage, k, v);
  });
  afterEach(() => {
    Storage.prototype.setItem = originals.set;
    Storage.prototype.removeItem = originals.remove;
    off();
  });
  /** Deliver what this tab did to "the other tab" (the same page here). */
  const deliver = () => {
    const batch = events;
    events = [];
    for (const e of batch) window.dispatchEvent(e);
  };

  it('removing Little Sprouts saved data removes that key only, and other tabs keep going', () => {
    originals.set.call(localStorage, LITTLE_SPROUTS_LEGACY_KEY, JSON.stringify({ state: { progress: { stars: 2 } }, version: 1 }));
    const others = Object.fromEntries(listAppKeys().filter((k) => k !== LITTLE_SPROUTS_LEGACY_KEY).map((k) => [k, localStorage.getItem(k)]));
    expect(hasLegacySproutsData()).toBe(true);
    expect(removeLegacySproutsData()).toBe(true);
    expect(hasLegacySproutsData()).toBe(false);
    expect(events.map((e) => [e.key, e.newValue])).toEqual([[LITTLE_SPROUTS_LEGACY_KEY, null]]);
    deliver();
    expect(reload).not.toHaveBeenCalled();
    expect(Object.fromEntries(listAppKeys().map((k) => [k, localStorage.getItem(k)]))).toEqual(others);
    expect(removeLegacySproutsData()).toBe(false); // nothing left to remove
  });

  it('a store removed elsewhere (not the garden itself) is read back as empty, without a reload', () => {
    useMood.setState({ entries: [{ id: 'm1', mood: 'calm', intensity: null, note: '', dateKey: '2026-11-30', at: '2026-11-30T10:00:00Z' }] });
    events = [];
    localStorage.removeItem('tc.mood.v1');
    deliver();
    expect(reload).not.toHaveBeenCalled();
    expect(useMood.getState().entries).toEqual([]);
  });

  it('a restore that doesn’t fit puts everything back, and other tabs never reload', () => {
    const before = Object.fromEntries(listAppKeys().map((k) => [k, localStorage.getItem(k)]));
    const backup = validateBackupPayload(
      fullGarden({ 'tc.habits.v1': { state: { ...envelope('tc.habits.v1').state, habits: [] }, version: 1 }, 'tc.coach.v1': { state: { messages: [], sentAt: [] }, version: 1 } }),
    );
    const realSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function setItem(this: Storage, key: string, value: string) {
      if (key === 'tc.coach.v1') throw new DOMException('full', 'QuotaExceededError');
      return realSet.call(this, key, value);
    };
    try {
      expect(() => replaceAllLocalData(backup.entries)).toThrow(/full/);
    } finally {
      Storage.prototype.setItem = realSet;
    }
    expect(Object.fromEntries(listAppKeys().map((k) => [k, localStorage.getItem(k)]))).toEqual(before);
    expect(events.some((e) => (e.key === 'tc.profile.v1' || e.key === 'tc.progress.v1') && e.newValue === null)).toBe(false);
    deliver();
    expect(reload).not.toHaveBeenCalled();
    expect(useHabits.getState().habits.length).toBe(envelope('tc.habits.v1').state.habits instanceof Array ? (envelope('tc.habits.v1').state.habits as unknown[]).length : 0);
  });

  it('a restore that lands tells other tabs to reload (and leaves no signal behind)', () => {
    const backup = validateBackupPayload(fullGarden());
    replaceAllLocalData(backup.entries);
    expect(localStorage.getItem(ERASE_SIGNAL_KEY)).toBeNull();
    expect(events.some((e) => e.key === ERASE_SIGNAL_KEY)).toBe(true);
    deliver();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('"Delete all data" reloads other tabs', () => {
    deleteAllLocalData();
    expect(listAppKeys()).toEqual([]);
    deliver();
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
