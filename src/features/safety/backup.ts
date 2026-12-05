/**
 * "Keep Mallow safe" backups: reading and writing a garden outside this browser.
 *
 * Two carriers, one payload (the Settings export, `ExportPayload`):
 * - the backup file: the export as pretty JSON;
 * - the transfer code, small enough for the clipboard:
 *     `TC1:` + flag + `:` + base64url(UTF-8 JSON)
 *   flag `z` = deflate-raw compressed (CompressionStream), `j` = plain JSON.
 *   Encoders compress when they can; the flag tells any decoder which it got.
 *
 * Everything is validated before it can touch storage: app id, version,
 * `tc.*` keys only, string values, a size cap, the garden's core stores
 * present, and (in the readers: `readBackupText`, `readBackupFile`,
 * `decodeTransferCode`) every store trial-loaded the way the app will load it
 * (data audit 2026-11-30). Problems become a friendly message. Nothing here
 * touches the network.
 */
import {
  APP_STORAGE_PREFIX,
  buildExportPayload,
  DEVICE_KEYS,
  EXPORT_VERSION,
  GARDEN_KEYS,
  LEGACY_KEYS,
  type ExportPayload,
} from '@/features/settings/dataTools';

export const TRANSFER_PREFIX = 'TC1:';
/** Most a restore will write into storage (keys + values, in characters). */
export const MAX_BACKUP_CHARS = 4 * 1024 * 1024;
/** Most raw text we'll even look at (pretty-printed files and base64 run larger than the data). */
export const MAX_INPUT_CHARS = MAX_BACKUP_CHARS * 2;

const KEY_RE = /^tc\.[A-Za-z0-9._-]{1,120}$/;
const VERSION_RE = /^(\d+)\.(\d+)\.(\d+)$/;

export type BackupProblem =
  | 'not-a-code'
  | 'damaged'
  | 'not-tiny-coach'
  | 'too-new'
  | 'too-big'
  | 'unknown-keys'
  | 'empty'
  | 'unsupported';

export const BACKUP_MESSAGES: Record<BackupProblem, string> = {
  'not-a-code': 'That doesn’t look like a transfer code. Codes start with “TC1:”.',
  damaged: 'This backup looks incomplete. Try copying or saving it again.',
  'not-tiny-coach': 'This isn’t a Mallow Days backup.',
  'too-new': 'This backup comes from a newer Mallow Days. Reopen the app to update it, then try again.',
  'too-big': 'This backup is too big for Mallow Days to open.',
  'unknown-keys': 'This backup holds things Mallow Days doesn’t recognize, so it stayed closed.',
  empty: 'This backup is empty. There’s no garden inside.',
  unsupported: 'This browser can’t open compressed codes. Try a backup file instead.',
};

export class BackupError extends Error {
  readonly problem: BackupProblem;
  constructor(problem: BackupProblem) {
    super(BACKUP_MESSAGES[problem]);
    this.name = 'BackupError';
    this.problem = problem;
  }
}

/** A validated backup, ready to restore. */
export interface Backup {
  exportedAt: string;
  version: string;
  /** Exactly what a restore writes into localStorage: `tc.*` key → string value. */
  entries: Record<string, string>;
  /** Characters the entries take up. */
  size: number;
}

/** Friendly text for anything a backup operation threw. */
export function backupErrorMessage(err: unknown): string {
  if (err instanceof BackupError) return err.message;
  if (err instanceof DOMException && err.name === 'QuotaExceededError') {
    return 'There isn’t enough room on this device for this backup.';
  }
  if (err instanceof DOMException && err.name === 'SecurityError') {
    return 'This browser isn’t letting Mallow Days save anything right now, so a backup can’t be restored here.';
  }
  return 'Something went wrong opening this backup. Nothing was changed.';
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function compareVersions(a: string, b: string): number {
  const pa = VERSION_RE.exec(a)!.slice(1).map(Number);
  const pb = VERSION_RE.exec(b)!.slice(1).map(Number);
  for (let i = 0; i < 3; i += 1) if (pa[i] !== pb[i]) return pa[i]! - pb[i]!;
  return 0;
}

/** Check an export payload (from a file or a code) and turn it into storage entries. */
export function validateBackupPayload(value: unknown): Backup {
  if (!isRecord(value) || value.app !== 'tiny-coach' || value.kind !== 'full-local-export') {
    throw new BackupError('not-tiny-coach');
  }
  const { version, exportedAt, data } = value;
  if (typeof version !== 'string' || !VERSION_RE.test(version)) throw new BackupError('damaged');
  if (compareVersions(version, EXPORT_VERSION) > 0) throw new BackupError('too-new');
  if (typeof exportedAt !== 'string' || Number.isNaN(Date.parse(exportedAt))) throw new BackupError('damaged');
  if (!isRecord(data)) throw new BackupError('damaged');

  const entries: Record<string, string> = {};
  let size = 0;
  let garden = 0;
  for (const [key, raw] of Object.entries(data)) {
    if (!KEY_RE.test(key)) throw new BackupError('unknown-keys');
    // Retired features' saved data (Little Sprouts, D-098) is never restored, so whatever shape it has can't stop one.
    if (LEGACY_KEYS.includes(key)) continue;
    // Exports keep each store as parsed JSON (or the raw text if it wasn't JSON); storage holds strings.
    const stored: unknown = typeof raw === 'string' ? raw : JSON.stringify(raw);
    if (typeof stored !== 'string') throw new BackupError('damaged');
    size += key.length + stored.length;
    if (size > MAX_BACKUP_CHARS) throw new BackupError('too-big');
    entries[key] = stored;
    if (!DEVICE_KEYS.includes(key)) garden += 1;
  }
  if (garden === 0) throw new BackupError('empty');
  // Without who the companion is and how it has grown, there's no garden to bring back.
  for (const key of GARDEN_KEYS) if (!(key in entries)) throw new BackupError('damaged');
  return { exportedAt: new Date(exportedAt).toISOString(), version, entries, size };
}

/**
 * Load every store in a backup the way the app will after the restore's reload (read, migrate, shape-check),
 * before anything on this device is replaced: a store it couldn't use would otherwise crash or blank the restored
 * garden. Device records are never restored, so they're skipped. The store descriptions load on demand (they
 * include stores that lazy screens own).
 */
export async function trialLoadBackup(backup: Backup): Promise<Backup> {
  const { trialLoad, TrialLoadError } = await import('@/stores/persistRegistry');
  for (const [key, stored] of Object.entries(backup.entries)) {
    if (DEVICE_KEYS.includes(key)) continue;
    try {
      trialLoad(key, stored);
    } catch (err) {
      throw new BackupError(err instanceof TrialLoadError ? err.problem : 'damaged');
    }
  }
  return backup;
}

/** Read a backup file's text (the Settings export). `readBackupText` also trial-loads it. */
export function parseBackupJson(text: string): Backup {
  if (text.length > MAX_INPUT_CHARS) throw new BackupError('too-big');
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new BackupError(text.trimStart().startsWith('{') ? 'damaged' : 'not-tiny-coach');
  }
  return validateBackupPayload(value);
}

// ---------- transfer code ----------

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(text: string): Uint8Array<ArrayBuffer> {
  if (!/^[A-Za-z0-9_-]+$/.test(text) || text.length % 4 === 1) throw new BackupError('damaged');
  let bin: string;
  try {
    bin = atob(text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (text.length % 4)) % 4));
  } catch {
    throw new BackupError('damaged');
  }
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

function makeStream(kind: 'compress' | 'decompress'): CompressionStream | DecompressionStream | null {
  try {
    if (kind === 'compress') return typeof CompressionStream === 'function' ? new CompressionStream('deflate-raw') : null;
    return typeof DecompressionStream === 'function' ? new DecompressionStream('deflate-raw') : null;
  } catch {
    return null; // older engines only know gzip/deflate
  }
}

/** Push bytes through a (de)compression stream, refusing output beyond `limit` bytes. */
async function pipeBytes(
  bytes: Uint8Array<ArrayBuffer>,
  stream: CompressionStream | DecompressionStream,
  limit: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const writer = stream.writable.getWriter();
  const writing = writer.write(bytes).then(() => writer.close());
  writing.catch(() => undefined); // failures surface through the reader below
  const reader = stream.readable.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      void reader.cancel().catch(() => undefined);
      throw new BackupError('too-big');
    }
    chunks.push(value);
  }
  await writing;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

/** Make a transfer code for a payload. `compress: false` forces the plain form. */
export async function encodeTransferCode(payload: ExportPayload, opts: { compress?: boolean } = {}): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(payload));
  const stream = opts.compress === false ? null : makeStream('compress');
  if (stream) {
    try {
      return `${TRANSFER_PREFIX}z:${bytesToBase64Url(await pipeBytes(json, stream, Number.POSITIVE_INFINITY))}`;
    } catch {
      /* fall back to the plain form below */
    }
  }
  return `${TRANSFER_PREFIX}j:${bytesToBase64Url(json)}`;
}

/** A transfer code for everything on this device (`storage` for tests; the app's own storage by default). */
export function createTransferCode(storage?: Storage, now: Date = new Date()): Promise<string> {
  return encodeTransferCode(buildExportPayload(storage, now));
}

/** Read and validate a transfer code. Spaces and line breaks (from chat apps) are ignored. */
export async function decodeTransferCode(input: string): Promise<Backup> {
  const code = input.replace(/\s+/g, '');
  if (code.length > MAX_INPUT_CHARS) throw new BackupError('too-big');
  const m = /^TC1:([zj]):(.*)$/i.exec(code);
  if (!m) throw new BackupError(/^TC\d+:/i.test(code) && !/^TC1:/i.test(code) ? 'too-new' : 'not-a-code');
  const compressed = m[1]!.toLowerCase() === 'z';
  let bytes = base64UrlToBytes(m[2]!);
  if (compressed) {
    const stream = makeStream('decompress');
    if (!stream) throw new BackupError('unsupported');
    try {
      bytes = await pipeBytes(bytes, stream, MAX_INPUT_CHARS);
    } catch (err) {
      throw err instanceof BackupError ? err : new BackupError('damaged');
    }
  } else if (bytes.length > MAX_INPUT_CHARS) {
    throw new BackupError('too-big');
  }
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    throw new BackupError('damaged');
  }
  return trialLoadBackup(validateBackupPayload(value));
}

/** Whatever was pasted: a transfer code, or the text of a backup file (validated and trial-loaded). */
export function readBackupText(text: string): Promise<Backup> {
  const t = text.trim();
  if (t.startsWith('{')) return Promise.resolve().then(() => trialLoadBackup(parseBackupJson(t)));
  return decodeTransferCode(t);
}

/**
 * A file picked in "Restore from a backup". A file that is neither a backup nor a saved transfer code just isn't a
 * Mallow Days backup (data audit 2026-11-30: a photo was "not a transfer code").
 */
export async function readBackupFile(file: Blob): Promise<Backup> {
  if (file.size > MAX_INPUT_CHARS) throw new BackupError('too-big');
  let text: string;
  try {
    text = await file.text();
  } catch {
    throw new BackupError('not-tiny-coach');
  }
  try {
    return await readBackupText(text);
  } catch (err) {
    if (err instanceof BackupError && err.problem === 'not-a-code') throw new BackupError('not-tiny-coach');
    throw err;
  }
}

// ---------- a peek inside, for confirmations ----------

export interface BackupSummary {
  petName: string | null;
  habits: number | null;
}

/** Companion name and habit count, if the backup has them (best effort, never throws). */
export function summarizeBackup(backup: Backup): BackupSummary {
  const state = (key: string): Record<string, unknown> | null => {
    try {
      const v: unknown = JSON.parse(backup.entries[key] ?? 'null');
      return isRecord(v) && isRecord(v.state) ? v.state : null;
    } catch {
      return null;
    }
  };
  const profile = state(`${APP_STORAGE_PREFIX}profile.v1`);
  const habits = state(`${APP_STORAGE_PREFIX}habits.v1`)?.habits;
  const name = typeof profile?.petName === 'string' ? profile.petName.trim().slice(0, 24) : '';
  return {
    petName: name || null,
    habits: Array.isArray(habits) ? habits.filter((h) => isRecord(h) && h.archived !== true).length : null,
  };
}
