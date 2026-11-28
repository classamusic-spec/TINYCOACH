/**
 * Local data portability: export every Tiny Coach store (`tc.*` keys) as
 * JSON, or erase them all. Nothing here touches the network.
 */

export const APP_STORAGE_PREFIX = 'tc.';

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
    version: '0.1.0',
    note: 'Everything Tiny Coach stores on this device. Mood notes and coach chats are included because they are yours.',
    data,
  };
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

export function exportAllData(): void {
  const payload = buildExportPayload();
  const stamp = payload.exportedAt.slice(0, 10);
  downloadJson(`tiny-coach-export-${stamp}.json`, JSON.stringify(payload, null, 2));
}

/** Erase every Tiny Coach key on this device (including Little Sprouts). */
export function deleteAllLocalData(storage: Storage = localStorage): number {
  const keys = listAppKeys(storage);
  for (const k of keys) storage.removeItem(k);
  return keys.length;
}
