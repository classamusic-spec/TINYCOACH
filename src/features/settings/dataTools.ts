/**
 * Local data portability: export every Tiny Coach store (`tc.*` keys) as
 * JSON, replace them all from a backup, or erase them all. Nothing here
 * touches the network.
 */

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

export interface ExportPayload {
  app: 'tiny-coach';
  kind: 'full-local-export';
  exportedAt: string;
  version: string;
  note: string;
  data: Record<string, unknown>;
}

export function listAppKeys(storage: Storage = localStorage): string[] {
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i += 1) {
    const k = storage.key(i);
    if (k && k.startsWith(APP_STORAGE_PREFIX)) keys.push(k);
  }
  return keys.sort();
}

export function buildExportPayload(storage: Storage = localStorage, now: Date = new Date()): ExportPayload {
  const data: Record<string, unknown> = {};
  for (const key of listAppKeys(storage)) {
    const raw = storage.getItem(key);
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
    note: 'Everything Tiny Coach stores on this device. Mood notes and coach chats are included because they are yours.',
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

/**
 * Erase every Tiny Coach key on this device (including Little Sprouts), in
 * localStorage and in this tab's sessionStorage (onboarding draft, gate lock,
 * splash flag), so nothing pre-fills the next onboarding.
 */
export function deleteAllLocalData(storage: Storage = localStorage, session: Storage | null = sessionStore()): number {
  let removed = 0;
  for (const s of session && session !== storage ? [storage, session] : [storage]) {
    const keys = listAppKeys(s);
    for (const k of keys) s.removeItem(k);
    removed += keys.length;
  }
  return removed;
}

/**
 * Replace every Tiny Coach key with `entries` (already validated, see
 * `features/safety/backup.ts`). Session keys are cleared too; device records
 * (`DEVICE_KEYS`) keep this device's copy. If the browser runs out of room
 * part-way, the previous data is put back and the error is rethrown, so a
 * failed restore never leaves a half-written garden.
 */
export function replaceAllLocalData(
  entries: Record<string, string>,
  storage: Storage = localStorage,
  session: Storage | null = sessionStore(),
): void {
  const isDevice = (k: string) => DEVICE_KEYS.includes(k);
  const snapshot: [string, string][] = [];
  for (const k of listAppKeys(storage)) {
    const v = storage.getItem(k);
    if (v !== null && !isDevice(k)) snapshot.push([k, v]);
  }
  const clearGarden = () => {
    for (const k of listAppKeys(storage)) if (!isDevice(k)) storage.removeItem(k);
  };
  clearGarden();
  if (session && session !== storage) for (const k of listAppKeys(session)) session.removeItem(k);
  try {
    for (const [k, v] of Object.entries(entries)) {
      if (!k.startsWith(APP_STORAGE_PREFIX) || isDevice(k)) continue;
      storage.setItem(k, v);
    }
  } catch (err) {
    clearGarden();
    for (const [k, v] of snapshot) {
      try {
        storage.setItem(k, v);
      } catch {
        /* best effort: it fitted a moment ago */
      }
    }
    throw err;
  }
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
