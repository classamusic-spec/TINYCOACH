/**
 * Automatic backups in the phone app (b4/native, retention 6): one file a day in the folder the phone's own backup
 * includes, refreshed when the garden changes, three days kept, never over another garden's file, read back with
 * the same checks as a backup file, offered to a new install, and gone with "Delete all data".
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseBackupJson } from '@/features/safety/backup';
import {
  backupDayLabel,
  gardenId,
  gardenToBackUp,
  lastAutoBackupLabel,
  restoreOfferDue,
  shouldWriteSnapshot,
  snapshotDay,
  snapshotName,
  snapshotsNewestFirst,
  snapshotsToPrune,
} from '@/native/backup/autoBackupRules';
import { __resetSafeStorage } from '@/stores/safeStorage';
import { useSettings } from '@/stores/settingsStore';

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

const stores = (name = 'Pip', seed = 'seed-a', onboarded = true): Record<string, string> => ({
  'tc.profile.v1': JSON.stringify({ state: { onboarded, petName: name, tutorialDone: true }, version: 1 }),
  'tc.progress.v1': JSON.stringify({ state: { xp: 40, deckSeed: seed }, version: 3 }),
});

describe('rules', () => {
  it('one file per day, newest first, three kept, other files ignored', () => {
    expect(snapshotName('2026-12-02')).toBe('tiny-coach-auto-2026-12-02.json');
    expect(snapshotDay('tiny-coach-auto-2026-12-02.json')).toBe('2026-12-02');
    expect(snapshotDay('notes.txt')).toBeNull();
    const names = ['tiny-coach-auto-2026-11-30.json', 'x.json', 'tiny-coach-auto-2026-12-02.json', 'tiny-coach-auto-2026-12-01.json', 'tiny-coach-auto-2026-11-29.json'];
    expect(snapshotsNewestFirst(names).map((s) => s.day)).toEqual(['2026-12-02', '2026-12-01', '2026-11-30', '2026-11-29']);
    expect(snapshotsToPrune(names)).toEqual(['tiny-coach-auto-2026-11-29.json']);
  });

  it('only an onboarded garden is backed up, never over another garden’s file, never the same content twice', () => {
    expect(gardenId(stores())).toBe('seed-a');
    expect(gardenToBackUp(stores())).toBe(true);
    expect(gardenToBackUp(stores('Pip', 'seed-a', false))).toBe(false);
    const next = '{"a":1}';
    expect(shouldWriteSnapshot({ entries: stores(), todayFileGarden: undefined, lastWritten: null, next })).toBe(true);
    expect(shouldWriteSnapshot({ entries: stores(), todayFileGarden: 'seed-a', lastWritten: next, next })).toBe(false);
    expect(shouldWriteSnapshot({ entries: stores(), todayFileGarden: 'seed-a', lastWritten: '{"a":0}', next })).toBe(true);
    expect(shouldWriteSnapshot({ entries: stores(), todayFileGarden: 'other-garden', lastWritten: null, next })).toBe(false);
    expect(shouldWriteSnapshot({ entries: stores(), todayFileGarden: null, lastWritten: null, next })).toBe(true); // unreadable: written over
  });

  it('Settings says when, in plain words', () => {
    expect(lastAutoBackupLabel(null, '2026-12-02')).toBe('Last automatic backup: not yet');
    expect(lastAutoBackupLabel('2026-12-02', '2026-12-02')).toBe('Last automatic backup: today');
    expect(lastAutoBackupLabel('2026-12-01', '2026-12-02')).toBe('Last automatic backup: yesterday');
    expect(lastAutoBackupLabel('2026-11-28', '2026-12-02', 'en-US')).toBe('Last automatic backup: Saturday, Nov 28');
    expect(backupDayLabel('2026-12-02', 'en-US')).toBe('Wednesday, Dec 2');
  });

  it('the restore offer: a new install on the welcome, with a readable backup, until "Start fresh"', () => {
    const base = { pathname: '/welcome', hasGarden: false, dismissedAt: null, found: true };
    expect(restoreOfferDue(base)).toBe(true);
    expect(restoreOfferDue({ ...base, hasGarden: true })).toBe(false);
    expect(restoreOfferDue({ ...base, dismissedAt: '2026-12-02T10:00:00Z' })).toBe(false);
    expect(restoreOfferDue({ ...base, found: false })).toBe(false);
    expect(restoreOfferDue({ ...base, pathname: '/' })).toBe(false);
  });
});

describe('the files', () => {
  let ab: typeof import('@/native/backup/autoBackup');
  const files = () => [...disk.keys()].filter((k) => k.startsWith('DATA/backups/')).map((k) => k.slice('DATA/backups/'.length)).sort();
  const seed = (e: Record<string, string>) => Object.entries(e).forEach(([k, v]) => localStorage.setItem(k, v));

  beforeEach(async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-12-02T10:00:00Z'));
    (globalThis as Record<string, unknown>).Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios' };
    disk.clear();
    localStorage.clear();
    __resetSafeStorage();
    useSettings.getState().reset();
    useSettings.getState().set({ timeZone: 'UTC' });
    ab = await import('@/native/backup/autoBackup');
    ab.__resetAutoBackups();
  });

  afterEach(() => {
    vi.useRealTimers();
    delete (globalThis as Record<string, unknown>).Capacitor;
  });

  it('writes today’s file in the app’s data folder (the one the phone backs up), the same JSON as "Save a backup"', async () => {
    seed(stores());
    expect(await ab.backUpNow()).toBe(true);
    expect(files()).toEqual(['tiny-coach-auto-2026-12-02.json']);
    const backup = parseBackupJson(disk.get('DATA/backups/tiny-coach-auto-2026-12-02.json')!);
    expect(JSON.parse(backup.entries['tc.profile.v1']!).state.petName).toBe('Pip');
    expect(ab.useAutoBackups.getState().files[0]).toMatchObject({ day: '2026-12-02' });
  });

  it('nothing before onboarding; no second write without a change; a change refreshes today’s file', async () => {
    seed(stores('Pip', 'seed-a', false));
    expect(await ab.backUpNow()).toBe(false);
    seed(stores());
    expect(await ab.backUpNow()).toBe(true);
    expect(await ab.backUpNow()).toBe(false);
    localStorage.setItem('tc.habits.v1', JSON.stringify({ state: { habits: [], completions: {} }, version: 2 }));
    expect(await ab.backUpNow()).toBe(true);
    expect(files()).toHaveLength(1);
  });

  it('keeps the three newest days', async () => {
    seed(stores());
    for (const day of ['2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']) {
      vi.setSystemTime(new Date(`${day}T10:00:00Z`));
      localStorage.setItem('tc.focus.v1', JSON.stringify({ state: { day }, version: 1 }));
      expect(await ab.backUpNow()).toBe(true);
    }
    expect(files()).toEqual(['tiny-coach-auto-2026-12-03.json', 'tiny-coach-auto-2026-12-04.json', 'tiny-coach-auto-2026-12-05.json']);
  });

  it('a fresh garden on a new phone never writes over the backup it found for the same day', async () => {
    seed(stores('Old', 'old-garden'));
    await ab.backUpNow();
    const found = disk.get('DATA/backups/tiny-coach-auto-2026-12-02.json');
    ab.__resetAutoBackups(); // a new install, same day
    localStorage.clear();
    seed(stores('New', 'new-garden'));
    expect(await ab.backUpNow()).toBe(false);
    expect(disk.get('DATA/backups/tiny-coach-auto-2026-12-02.json')).toBe(found);
    vi.setSystemTime(new Date('2026-12-03T10:00:00Z'));
    expect(await ab.backUpNow()).toBe(true); // a new day: its own file
  });

  it('reads back the newest backup that passes the checks (a damaged one is skipped)', async () => {
    seed(stores('Pip'));
    await ab.backUpNow();
    disk.set('DATA/backups/tiny-coach-auto-2026-12-03.json', '{"app":"tiny-coach","kind":"full-local-export","vers');
    const found = await ab.newestRestorable();
    expect(found?.ref.day).toBe('2026-12-02');
    expect(JSON.parse(found!.backup.entries['tc.profile.v1']!).state.petName).toBe('Pip');
    await expect(ab.readAutoBackup('tiny-coach-auto-2026-12-03.json')).rejects.toBeTruthy();
  });

  it('"Delete all data" removes every automatic backup, and nothing is written until the app starts over', async () => {
    seed(stores());
    await ab.backUpNow();
    await ab.eraseAutoBackups();
    expect(files()).toEqual([]);
    localStorage.setItem('tc.focus.v1', '{"state":{},"version":1}');
    expect(await ab.backUpNow()).toBe(false);
    expect(files()).toEqual([]);
  });
});
