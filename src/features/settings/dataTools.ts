/**
 * Local data portability: export every Mallow Days store (`tc.*` keys) as
 * JSON, replace them all from a backup, or erase them all. Nothing here
 * touches the network.
 *
 * Everything goes through the app's storage (`stores/safeStorage.ts`): this
 * device's localStorage, or memory when the browser blocks site storage.
 */
import { appStorage, MemoryStorage, pendingWriteKeys, readAppValue } from '@/stores/safeStorage';

export const APP_STORAGE_PREFIX = 'tc.';

/** App version written into every export; restore refuses backups from a newer version. */
export const EXPORT_VERSION = '0.1.0';

/** "Keep Mallow safe" record about this browser (persistence, backups, install moment). */
export const SAFETY_STORAGE_KEY = 'tc.safety.v1';

/**
 * Records that describe this device rather than the garden. A restore keeps
 * the device's own copy instead of taking the one inside the backup.
 */
export const DEVICE_KEYS: readonly string[] = [SAFETY_STORAGE_KEY, 'tc.metrics.v1'];

/**
 * The garden itself: who the companion is and how it has grown. Every backup must hold them, and another tab
 * removing one means the garden was erased (stores/crossTab.ts).
 */
export const GARDEN_KEYS: readonly string[] = ['tc.profile.v1', 'tc.progress.v1'];

/** What Little Sprouts saved: anonymous play progress and its parent settings (retired, D-098). */
export const LITTLE_SPROUTS_LEGACY_KEY = 'tc.littleSprouts.v1';
/** What the demo coach saved: its offline chat (retired, D-192). */
export const COACH_LEGACY_KEY = 'tc.coach.v1';

/**
 * Saved data of retired features. Nothing reads or writes it any more, and nothing deletes it by itself: it stays on
 * the device until the person removes it (Settings → Your data) or erases everything, which removes these keys by
 * name. A restore leaves this device's copy as it is and ignores a backup's copy (features/safety/backup.ts).
 */
export const LEGACY_KEYS: readonly string[] = [LITTLE_SPROUTS_LEGACY_KEY, COACH_LEGACY_KEY];

/**
 * Written and removed at once by Delete all data and by a restore that landed: other tabs reload when they see
 * it (stores/crossTab.ts), instead of treating any removed key as an erase. Never left behind.
 */
export const ERASE_SIGNAL_KEY = 'tc.erase-signal';

export interface ExportPayload {
  app: 'tiny-coach';
  kind: 'full-local-export';
  exportedAt: string;
  version: string;
  note: string;
  data: Record<string, unknown>;
}

export function listAppKeys(storage: Storage = appStorage()): string[] {
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i += 1) {
    const k = storage.key(i);
    if (k && k.startsWith(APP_STORAGE_PREFIX)) keys.push(k);
  }
  return keys.sort();
}

/**
 * Everything to export. Without a `storage` it reads the app's own storage, including changes that are still
 * waiting for room (storage full), so a backup saved then holds everything shown on screen.
 */
export function buildExportPayload(storage?: Storage, now: Date = new Date()): ExportPayload {
  const source = storage ?? appStorage();
  const keys = new Set(listAppKeys(source));
  if (!storage) for (const k of pendingWriteKeys()) if (k.startsWith(APP_STORAGE_PREFIX)) keys.add(k);
  const data: Record<string, unknown> = {};
  for (const key of [...keys].sort()) {
    const raw = storage ? storage.getItem(key) : readAppValue(key);
    if (raw === null) continue;
    try {
      data[key] = JSON.parse(raw);
    } catch {
      data[key] = raw;
    }
  }
  return {
    app: 'tiny-coach',
    kind: 'full-local-export',
    exportedAt: now.toISOString(),
    version: EXPORT_VERSION,
    note: 'Everything Mallow Days stores on this device. Mood notes and coach chats are included because they are yours.',
    data,
  };
}

export function backupFileName(payload: Pick<ExportPayload, 'exportedAt'>): string {
  return `tiny-coach-backup-${payload.exportedAt.slice(0, 10)}.json`;
}

export function downloadJson(filename: string, json: string): void {
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Download a backup file with everything; returns what was saved. */
export function exportAllData(): ExportPayload {
  const payload = buildExportPayload();
  downloadJson(backupFileName(payload), JSON.stringify(payload, null, 2));
  return payload;
}

function sessionStore(): Storage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null; // storage blocked (some private modes)
  }
}

/** Tell other tabs the garden was erased or replaced (a write they see, removed at once). */
function signalErase(storage: Storage): void {
  try {
    storage.setItem(ERASE_SIGNAL_KEY, String(Date.now()));
    storage.removeItem(ERASE_SIGNAL_KEY);
  } catch {
    /* full or sealed: the removed garden keys still tell them */
  }
}

/**
 * Erase every Mallow Days key on this device (retired features' saved data too, `LEGACY_KEYS`), in
 * localStorage and in this tab's sessionStorage (onboarding draft, splash flag), so nothing pre-fills the next
 * onboarding. Other tabs reload.
 */
export function deleteAllLocalData(storage: Storage = appStorage(), session: Storage | null = sessionStore()): number {
  let removed = 0;
  for (const s of session && session !== storage ? [storage, session] : [storage]) {
    const keys = [...new Set([...listAppKeys(s), ...LEGACY_KEYS.filter((k) => s.getItem(k) !== null)])];
    for (const k of keys) s.removeItem(k);
    removed += keys.length;
  }
  signalErase(storage);
  return removed;
}

/**
 * Replace every Mallow Days key with `entries` (already validated, see
 * `features/safety/backup.ts`). Session keys are cleared too; device records
 * (`DEVICE_KEYS`) and retired features' saved data (`LEGACY_KEYS`) keep this
 * device's copy, and a copy of them in `entries` is ignored.
 *
 * Keys the backup doesn't have are removed first (making room), then the
 * backup's keys are written over the old ones in place, so other tabs see
 * each store change rather than an erase; once everything is in, they're told
 * to reload. If the browser runs out of room part-way, the previous data is
 * put back and the error is rethrown, so a failed restore never leaves a
 * half-written garden (and never reloads other tabs).
 *
 * Throws a `SecurityError` when the browser blocks site storage: the restore
 * would only live in memory, and the reload it needs would lose it.
 */
export function replaceAllLocalData(
  entries: Record<string, string>,
  storage: Storage = appStorage(),
  session: Storage | null = sessionStore(),
): void {
  if (storage instanceof MemoryStorage) {
    throw new DOMException('This browser blocks site storage, so a backup can’t be kept here.', 'SecurityError');
  }
  const keepsOwnCopy = (k: string) => DEVICE_KEYS.includes(k) || LEGACY_KEYS.includes(k);
  const before = new Map<string, string>();
  for (const k of listAppKeys(storage)) {
    const v = storage.getItem(k);
    if (v !== null && !keepsOwnCopy(k)) before.set(k, v);
  }
  const incoming = Object.entries(entries).filter(([k]) => k.startsWith(APP_STORAGE_PREFIX) && !keepsOwnCopy(k) && k !== ERASE_SIGNAL_KEY);
  const incomingKeys = new Set(incoming.map(([k]) => k));
  try {
    for (const k of before.keys()) if (!incomingKeys.has(k)) storage.removeItem(k);
    for (const [k, v] of incoming) storage.setItem(k, v);
  } catch (err) {
    for (const k of incomingKeys) {
      if (before.has(k)) continue;
      try {
        storage.removeItem(k);
      } catch {
        /* it never got written */
      }
    }
    for (const [k, v] of before) {
      try {
        if (storage.getItem(k) !== v) storage.setItem(k, v);
      } catch {
        /* best effort: it fitted a moment ago */
      }
    }
    throw err;
  }
  if (session && session !== storage) for (const k of listAppKeys(session)) session.removeItem(k);
  signalErase(storage);
}

/** Little Sprouts' saved data is still on this device (Settings → Your data offers to remove it). */
export function hasLegacySproutsData(storage: Storage = appStorage()): boolean {
  try {
    return storage.getItem(LITTLE_SPROUTS_LEGACY_KEY) !== null;
  } catch {
    return false;
  }
}

/**
 * Remove what Little Sprouts saved on this device, and nothing else; only when the person asks (Settings → Your
 * data). Other tabs aren't erased: crossTab.ts ignores keys no store owns. Returns whether anything was removed.
 */
export function removeLegacySproutsData(storage: Storage = appStorage()): boolean {
  if (!hasLegacySproutsData(storage)) return false;
  try {
    storage.removeItem(LITTLE_SPROUTS_LEGACY_KEY);
  } catch {
    return false; // storage blocked since it was read: nothing changed
  }
  return !hasLegacySproutsData(storage);
}

/**
 * After a restore or a delete the page reloads. Until it does, the old
 * in-memory stores must not write their state back over the new data, so
 * writes to `tc.*` keys are dropped for the rest of this page's life.
 * Returns an undo (used by tests).
 */
export function sealAppStorage(): () => void {
  const proto = Storage.prototype;
  const { setItem, removeItem } = proto;
  proto.setItem = function sealedSetItem(this: Storage, key: string, value: string) {
    if (String(key).startsWith(APP_STORAGE_PREFIX)) return;
    setItem.call(this, key, value);
  };
  proto.removeItem = function sealedRemoveItem(this: Storage, key: string) {
    if (String(key).startsWith(APP_STORAGE_PREFIX)) return;
    removeItem.call(this, key);
  };
  return () => {
    proto.setItem = setItem;
    proto.removeItem = removeItem;
  };
}
