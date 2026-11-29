/**
 * Putting a validated backup in place: swap every `tc.*` key, then start the
 * app over so each store rehydrates (and migrates) from the restored data.
 */
import { replaceAllLocalData, sealAppStorage } from '@/features/settings/dataTools';
import { summarizeBackup, type Backup } from './backup';

/** Session note read after the reload, for a "welcome home" toast. */
export const RESTORED_FLAG = 'tc.safety.restored';

export interface RestoredNote {
  at: string;
  petName: string | null;
}

/**
 * Replace everything on this device with the backup and reload on Home.
 * Throws (with the old data left in place) if the browser can't fit it.
 */
export function restoreBackup(backup: Backup): void {
  replaceAllLocalData(backup.entries);
  try {
    const note: RestoredNote = { at: backup.exportedAt, petName: summarizeBackup(backup).petName };
    sessionStorage.setItem(RESTORED_FLAG, JSON.stringify(note));
  } catch {
    /* the toast is a nicety */
  }
  // The old in-memory stores must not write over the restored keys before the page goes away.
  sealAppStorage();
  window.location.replace('/');
}

export function readRestoredNote(raw: string): RestoredNote | null {
  try {
    const v = JSON.parse(raw) as Partial<RestoredNote> | null;
    if (!v || typeof v.at !== 'string') return null;
    return { at: v.at, petName: typeof v.petName === 'string' && v.petName ? v.petName : null };
  } catch {
    return null;
  }
}

export function formatBackupDate(iso: string, withTime = true): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'an earlier day';
  return new Intl.DateTimeFormat(undefined, withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' }).format(d);
}
