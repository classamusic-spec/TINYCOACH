/**
 * "Keep Mallow safe": delete-all clears session keys (regression), backup files
 * and transfer codes round-trip, anything odd is refused kindly, restores are
 * all-or-nothing, and the install moment / welcome-back offer stay polite.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  buildExportPayload,
  deleteAllLocalData,
  EXPORT_VERSION,
  listAppKeys,
  replaceAllLocalData,
  SAFETY_STORAGE_KEY,
  sealAppStorage,
  type ExportPayload,
} from '@/features/settings/dataTools';
import {
  BackupError,
  backupErrorMessage,
  decodeTransferCode,
  encodeTransferCode,
  MAX_BACKUP_CHARS,
  MAX_INPUT_CHARS,
  parseBackupJson,
  readBackupFile,
  readBackupText,
  summarizeBackup,
  validateBackupPayload,
  type BackupProblem,
} from '@/features/safety/backup';
import { installMomentOwed, isCalmHome, lastBackupLabel, welcomeOfferDue } from '@/features/safety/logic';
import { installPath } from '@/features/safety/platform';
import { useSafety } from '@/features/safety/safetyStore';

const PROFILE = { state: { onboarded: true, petName: 'Mochi', displayName: 'Sam', goals: ['focus'] }, version: 1 };
const PROGRESS = { state: { hatched: true, stage: 2, xpTotal: 140, dew: 31, history: [] }, version: 2 };
const HABITS = {
  state: { habits: [{ id: 'a', title: 'Water', archived: false }, { id: 'b', title: 'Old', archived: true }, { id: 'c', title: 'Read' }] },
  version: 1,
};

function seedGarden(storage: Storage = localStorage) {
  storage.setItem('tc.profile.v1', JSON.stringify(PROFILE));
  storage.setItem('tc.progress.v1', JSON.stringify(PROGRESS));
  storage.setItem('tc.habits.v1', JSON.stringify(HABITS));
  storage.setItem('tc.mood.v1', JSON.stringify({ state: { entries: [{ note: 'Grateful for tea ☕ — “quiet”' }] }, version: 1 }));
}

function payload(over: Partial<ExportPayload> & Record<string, unknown> = {}): ExportPayload {
  return {
    app: 'tiny-coach',
    kind: 'full-local-export',
    exportedAt: '2026-11-28T14:03:00.000Z',
    version: EXPORT_VERSION,
    note: 'test',
    // A backup holds the garden itself (data audit 2026-11-30): the profile and the progress ledger.
    data: { 'tc.profile.v1': PROFILE, 'tc.progress.v1': PROGRESS },
    ...over,
  } as ExportPayload;
}

async function problemOf(p: Promise<unknown> | (() => unknown)): Promise<BackupProblem | 'ok' | 'other'> {
  try {
    await (typeof p === 'function' ? p() : p);
    return 'ok';
  } catch (err) {
    return err instanceof BackupError ? err.problem : 'other';
  }
}

/** A Storage with room for only `capacity` items. */
class TinyStorage implements Storage {
  private map = new Map<string, string>();
  constructor(private capacity: number) {}
  get length() {
    return this.map.size;
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null;
  }
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    if (!this.map.has(k) && this.map.size >= this.capacity) throw new DOMException('full', 'QuotaExceededError');
    this.map.set(k, String(v));
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
  clear() {
    this.map.clear();
  }
  [name: string]: unknown;
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe('delete all data', () => {
  it('also clears tc.* in sessionStorage, so the onboarding draft never pre-fills the next welcome', () => {
    seedGarden();
    localStorage.setItem('other-site', 'keep');
    sessionStorage.setItem('tc.onboarding.draft', JSON.stringify({ displayName: 'Sam', name: 'Mochi', accepted: true }));
    sessionStorage.setItem('tc.gate.lock', JSON.stringify({ fails: 2, lockedUntil: 0 }));
    sessionStorage.setItem('unrelated', 'keep');

    expect(deleteAllLocalData()).toBe(6);
    expect(listAppKeys(localStorage)).toEqual([]);
    expect(listAppKeys(sessionStorage)).toEqual([]);
    expect(sessionStorage.getItem('tc.onboarding.draft')).toBeNull();
    expect(localStorage.getItem('other-site')).toBe('keep');
    expect(sessionStorage.getItem('unrelated')).toBe('keep');
  });
});

describe('backup file (the Settings export)', () => {
  it('round-trips every store exactly as storage holds it', () => {
    seedGarden();
    localStorage.setItem('tc.raw.v1', 'not json at all');
    const json = JSON.stringify(buildExportPayload(localStorage, new Date('2026-11-28T14:03:00Z')), null, 2);
    const backup = parseBackupJson(json);
    expect(backup.exportedAt).toBe('2026-11-28T14:03:00.000Z');
    expect(Object.keys(backup.entries).sort()).toEqual(listAppKeys(localStorage));
    for (const key of listAppKeys(localStorage)) {
      const original = localStorage.getItem(key)!;
      if (key === 'tc.raw.v1') expect(backup.entries[key]).toBe(original);
      else expect(JSON.parse(backup.entries[key]!)).toEqual(JSON.parse(original));
    }
  });

  it('reads a picked file, and pasted file text too', async () => {
    seedGarden();
    const json = JSON.stringify(buildExportPayload(), null, 2);
    const fromFile = await readBackupFile(new Blob([json], { type: 'application/json' }));
    const fromText = await readBackupText(`\n  ${json}  \n`);
    expect(fromFile.entries).toEqual(fromText.entries);
    expect(summarizeBackup(fromFile)).toEqual({ petName: 'Mochi', habits: 2 });
  });
});

describe('transfer code', () => {
  it('compresses when it can (flag z) and decodes back to the same garden', async () => {
    seedGarden();
    const p = buildExportPayload();
    const code = await encodeTransferCode(p);
    expect(code.startsWith('TC1:z:')).toBe(true);
    expect(code.slice(6)).toMatch(/^[A-Za-z0-9_-]+$/);
    const backup = await decodeTransferCode(code);
    expect(backup.entries['tc.profile.v1']).toBe(JSON.stringify(PROFILE));
    expect(JSON.parse(backup.entries['tc.mood.v1']!).state.entries[0].note).toBe('Grateful for tea ☕ — “quiet”');
  });

  it('has a plain form (flag j) that any browser reads, and compression makes codes smaller', async () => {
    seedGarden();
    const p = buildExportPayload();
    const plain = await encodeTransferCode(p, { compress: false });
    const packed = await encodeTransferCode(p);
    expect(plain.startsWith('TC1:j:')).toBe(true);
    expect(packed.length).toBeLessThan(plain.length);
    expect((await decodeTransferCode(plain)).entries).toEqual((await decodeTransferCode(packed)).entries);
  });

  it('ignores spaces and line breaks added by chat apps', async () => {
    const code = await encodeTransferCode(payload());
    const wrapped = `  ${code.slice(0, 10)}\n${code.slice(10, 30)} \r\n${code.slice(30)}\n`;
    expect((await readBackupText(wrapped)).entries['tc.profile.v1']).toBe(JSON.stringify(PROFILE));
  });

  it('refuses things that are not a whole Mallow Days code', async () => {
    const good = await encodeTransferCode(payload());
    expect(await problemOf(decodeTransferCode('hello there'))).toBe('not-a-code');
    expect(await problemOf(decodeTransferCode('TC2:z:abcd'))).toBe('too-new');
    expect(await problemOf(decodeTransferCode(good.slice(0, Math.floor(good.length / 2))))).toBe('damaged');
    expect(await problemOf(decodeTransferCode('TC1:z:'))).toBe('damaged');
    expect(await problemOf(decodeTransferCode('TC1:z:not*base64!'))).toBe('damaged');
    expect(await problemOf(decodeTransferCode('TC1:z:AAAAAAAAAAAAAAAA'))).toBe('damaged');
    const notJson = `TC1:j:${btoa('{"app": tiny').replace(/=+$/, '')}`;
    expect(await problemOf(decodeTransferCode(notJson))).toBe('damaged');
  });

  it('stops a code that inflates past the size limit', async () => {
    const huge = new TextEncoder().encode(' '.repeat(MAX_INPUT_CHARS + 1024));
    const cs = new CompressionStream('deflate-raw');
    const writer = cs.writable.getWriter();
    void writer.write(huge).then(() => writer.close());
    const chunks: Uint8Array[] = [];
    const reader = cs.readable.getReader();
    for (let r = await reader.read(); !r.done; r = await reader.read()) chunks.push(r.value);
    const bytes = new Uint8Array(chunks.reduce((n, c) => n + c.byteLength, 0));
    let o = 0;
    for (const c of chunks) {
      bytes.set(c, o);
      o += c.byteLength;
    }
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    const bomb = `TC1:z:${btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
    expect(bomb.length).toBeLessThan(100_000);
    expect(await problemOf(decodeTransferCode(bomb))).toBe('too-big');
  });

  it('explains when this browser cannot open a compressed code', async () => {
    const code = await encodeTransferCode(payload());
    const original = globalThis.DecompressionStream;
    (globalThis as { DecompressionStream?: unknown }).DecompressionStream = undefined;
    try {
      expect(await problemOf(decodeTransferCode(code))).toBe('unsupported');
    } finally {
      globalThis.DecompressionStream = original;
    }
  });
});

describe('validation', () => {
  it('checks app id, kind and version', async () => {
    expect(await problemOf(() => validateBackupPayload(payload({ app: 'other-app' as 'tiny-coach' })))).toBe('not-tiny-coach');
    expect(await problemOf(() => validateBackupPayload(payload({ kind: 'mood-export' as 'full-local-export' })))).toBe('not-tiny-coach');
    expect(await problemOf(() => validateBackupPayload([1, 2]))).toBe('not-tiny-coach');
    expect(await problemOf(() => validateBackupPayload(payload({ version: '9.0.0' })))).toBe('too-new');
    expect(await problemOf(() => validateBackupPayload(payload({ version: 'latest' })))).toBe('damaged');
    expect(await problemOf(() => validateBackupPayload(payload({ version: '0.0.9' })))).toBe('ok');
    expect(await problemOf(() => validateBackupPayload(payload({ exportedAt: 'yesterday' })))).toBe('damaged');
    expect(await problemOf(() => validateBackupPayload(payload({ data: [] as unknown as Record<string, unknown> })))).toBe('damaged');
  });

  it('only takes tc.* keys and turns every value into the string storage holds', async () => {
    for (const key of ['other.key', 'tc.', '__proto__', 'tc.bad key', 'TC.profile.v1']) {
      expect(await problemOf(() => validateBackupPayload(payload({ data: { 'tc.profile.v1': PROFILE, [key]: 1 } })))).toBe('unknown-keys');
    }
    const b = validateBackupPayload(
      payload({ data: { 'tc.profile.v1': PROFILE, 'tc.progress.v1': PROGRESS, 'tc.a.v1': { n: 1 }, 'tc.b': 'raw text', 'tc.c': 3, 'tc.d': null, 'tc.e': true } }),
    );
    expect(b.entries).toEqual({
      'tc.profile.v1': JSON.stringify(PROFILE),
      'tc.progress.v1': JSON.stringify(PROGRESS),
      'tc.a.v1': '{"n":1}',
      'tc.b': 'raw text',
      'tc.c': '3',
      'tc.d': 'null',
      'tc.e': 'true',
    });
    expect(Object.values(b.entries).every((v) => typeof v === 'string')).toBe(true);
  });

  it('refuses empty backups and anything over the size limit', async () => {
    expect(await problemOf(() => validateBackupPayload(payload({ data: {} })))).toBe('empty');
    expect(await problemOf(() => validateBackupPayload(payload({ data: { [SAFETY_STORAGE_KEY]: { state: {} } } })))).toBe('empty');
    const big = 'x'.repeat(MAX_BACKUP_CHARS);
    expect(await problemOf(() => validateBackupPayload(payload({ data: { 'tc.profile.v1': PROFILE, 'tc.big': big } })))).toBe('too-big');
    expect(await problemOf(() => parseBackupJson(' '.repeat(MAX_INPUT_CHARS + 1)))).toBe('too-big');
    expect(await problemOf(() => parseBackupJson('{"app":"tiny-coach",'))).toBe('damaged');
    expect(await problemOf(() => parseBackupJson('just some words'))).toBe('not-tiny-coach');
    expect(await problemOf(readBackupFile(new Blob(['x'.repeat(MAX_INPUT_CHARS + 1)])))).toBe('too-big');
  });

  it('turns problems into friendly words', () => {
    expect(backupErrorMessage(new BackupError('too-new'))).toMatch(/newer Mallow Days/);
    expect(backupErrorMessage(new DOMException('full', 'QuotaExceededError'))).toMatch(/enough room/);
    expect(backupErrorMessage(new Error('boom'))).toMatch(/Nothing was changed/);
  });

  it('peeks inside without trusting what it finds', () => {
    // (A backup this odd no longer passes validation — see restore-and-tabs.test.ts — but the peek never throws.)
    const b = { exportedAt: '2026-11-28T14:03:00.000Z', version: EXPORT_VERSION, size: 0, entries: { 'tc.profile.v1': '{"state":{"petName":42}}', 'tc.habits.v1': 'garbage' } };
    expect(summarizeBackup(b)).toEqual({ petName: null, habits: null });
    expect(summarizeBackup(validateBackupPayload(payload({ data: { 'tc.profile.v1': { state: { petName: 42 } }, 'tc.progress.v1': PROGRESS } })))).toEqual({ petName: null, habits: null });
  });
});

describe('restore', () => {
  it('replaces the garden, clears session keys, keeps this device’s safety record and other sites’ data', () => {
    seedGarden();
    localStorage.setItem('tc.extra.v1', 'old store that the backup does not have');
    localStorage.setItem(SAFETY_STORAGE_KEY, JSON.stringify({ state: { persisted: true, lastBackupAt: 'mine' }, version: 1 }));
    localStorage.setItem('other-site', 'keep');
    sessionStorage.setItem('tc.onboarding.draft', '{"name":"Old"}');

    const backup = validateBackupPayload(
      payload({
        data: {
          'tc.profile.v1': { state: { onboarded: true, petName: 'Mallow' }, version: 1 },
          'tc.progress.v1': { state: { stage: 4 }, version: 2 },
          [SAFETY_STORAGE_KEY]: { state: { persisted: false, lastBackupAt: 'theirs' }, version: 1 },
        },
      }),
    );
    replaceAllLocalData(backup.entries);

    expect(listAppKeys()).toEqual(['tc.profile.v1', 'tc.progress.v1', SAFETY_STORAGE_KEY].sort());
    expect(JSON.parse(localStorage.getItem('tc.profile.v1')!).state.petName).toBe('Mallow');
    expect(JSON.parse(localStorage.getItem(SAFETY_STORAGE_KEY)!).state.lastBackupAt).toBe('mine');
    expect(localStorage.getItem('other-site')).toBe('keep');
    expect(listAppKeys(sessionStorage)).toEqual([]);
  });

  it('puts the old garden back if the device runs out of room part-way', () => {
    const storage = new TinyStorage(3);
    storage.setItem('tc.profile.v1', '{"old":true}');
    storage.setItem('tc.habits.v1', '{"old":true}');
    const entries = { 'tc.a': '1', 'tc.b': '2', 'tc.c': '3', 'tc.d': '4' };
    expect(() => replaceAllLocalData(entries, storage, null)).toThrow(/full/);
    expect(listAppKeys(storage)).toEqual(['tc.habits.v1', 'tc.profile.v1']);
    expect(storage.getItem('tc.profile.v1')).toBe('{"old":true}');
  });

  it('seals storage until the reload, so old in-memory stores cannot write over the restore', () => {
    localStorage.setItem('tc.profile.v1', 'restored');
    const unseal = sealAppStorage();
    try {
      localStorage.setItem('tc.profile.v1', 'stale state from memory');
      localStorage.removeItem('tc.profile.v1');
      sessionStorage.setItem('tc.onboarding.draft', 'stale');
      localStorage.setItem('other-site', 'fine');
    } finally {
      unseal();
    }
    expect(localStorage.getItem('tc.profile.v1')).toBe('restored');
    expect(sessionStorage.getItem('tc.onboarding.draft')).toBeNull();
    expect(localStorage.getItem('other-site')).toBe('fine');
    localStorage.setItem('tc.profile.v1', 'writable again');
    expect(localStorage.getItem('tc.profile.v1')).toBe('writable again');
  });
});

describe('safety record and gentle moments', () => {
  afterEach(() => useSafety.setState({ lastBackupAt: null, installShownAt: null }));

  it('persists under tc.safety.v1', () => {
    useSafety.getState().patch({ lastBackupAt: '2026-11-28T10:00:00.000Z' });
    expect(JSON.parse(localStorage.getItem(SAFETY_STORAGE_KEY)!).state.lastBackupAt).toBe('2026-11-28T10:00:00.000Z');
  });

  it('labels the last backup kindly', () => {
    const now = new Date(2026, 10, 29, 9, 0);
    expect(lastBackupLabel(null, now)).toBe('Last backup: never');
    expect(lastBackupLabel('garbage', now)).toBe('Last backup: never');
    expect(lastBackupLabel(new Date(2026, 10, 29, 1, 0).toISOString(), now)).toBe('Last backup: today');
    expect(lastBackupLabel(new Date(2026, 10, 28, 23, 30).toISOString(), now)).toBe('Last backup: yesterday');
    expect(lastBackupLabel(new Date(2026, 10, 19, 12, 0).toISOString(), now)).toBe('Last backup: 10 days ago');
  });

  it('knows how this browser can install, if at all', () => {
    expect(installPath({ standalone: true, ios: true, hasPrompt: true })).toBe('none');
    expect(installPath({ standalone: false, ios: true, hasPrompt: false })).toBe('ios');
    expect(installPath({ standalone: false, ios: false, hasPrompt: true })).toBe('prompt');
    expect(installPath({ standalone: false, ios: false, hasPrompt: false })).toBe('none');
  });

  it('owes the install moment once, never in Little Sprouts or without a way to install', () => {
    const base = { eligibleAt: '2026-11-28T10:00:00Z', shownAt: null, path: 'ios' as const, childMode: false };
    expect(installMomentOwed(base)).toBe(true);
    expect(installMomentOwed({ ...base, eligibleAt: null })).toBe(false);
    expect(installMomentOwed({ ...base, shownAt: '2026-11-28T10:01:00Z' })).toBe(false);
    expect(installMomentOwed({ ...base, path: 'none' })).toBe(false);
    expect(installMomentOwed({ ...base, childMode: true })).toBe(false);
  });

  it('waits for a calm Home: no cinematic, queued evolution, dialog or toast', () => {
    const calm = { pathname: '/', visible: true, cinematic: false, evolutionQueued: false, modalOpen: false, toasts: 0 };
    expect(isCalmHome(calm)).toBe(true);
    expect(isCalmHome({ ...calm, pathname: '/focus' })).toBe(false);
    expect(isCalmHome({ ...calm, pathname: '/little-sprouts' })).toBe(false);
    expect(isCalmHome({ ...calm, visible: false })).toBe(false);
    expect(isCalmHome({ ...calm, cinematic: true })).toBe(false);
    expect(isCalmHome({ ...calm, evolutionQueued: true })).toBe(false);
    expect(isCalmHome({ ...calm, modalOpen: true })).toBe(false);
    expect(isCalmHome({ ...calm, toasts: 1 })).toBe(false);
  });

  it('offers to bring a garden over only in a fresh Home Screen app', () => {
    const fresh = { standalone: true, pathname: '/welcome', onboarded: false, hasProgress: false, dismissedAt: null, childMode: false };
    expect(welcomeOfferDue(fresh)).toBe(true);
    expect(welcomeOfferDue({ ...fresh, standalone: false })).toBe(false);
    expect(welcomeOfferDue({ ...fresh, onboarded: true })).toBe(false);
    expect(welcomeOfferDue({ ...fresh, hasProgress: true })).toBe(false);
    expect(welcomeOfferDue({ ...fresh, dismissedAt: '2026-11-28T10:00:00Z' })).toBe(false);
    expect(welcomeOfferDue({ ...fresh, pathname: '/little-sprouts' })).toBe(false);
    expect(welcomeOfferDue({ ...fresh, childMode: true })).toBe(false);
  });
});
