/**
 * Automatic backups in the phone app (retention 6, "never lose Mallow"): pure rules, tested in
 * tests/unit/native-backup.test.ts. The files themselves: ./autoBackup.ts.
 *
 * - One file per day, `tiny-coach-auto-YYYY-MM-DD.json`: the same JSON as "Save a backup" (features/safety), so a
 *   restore goes through the same checks. Today's file is written when the app starts and refreshed whenever it goes
 *   to the background with something changed; the newest SNAPSHOT_KEEP days are kept.
 * - Only an onboarded garden is backed up, and a garden never writes over another garden's file for the same day (a
 *   fresh start on a new phone keeps the backup it found until newer days push it out).
 * - The files sit in the app's data folder, which the phone's own backup (iCloud Backup, Android Auto Backup)
 *   includes. Nothing leaves the phone through the app itself.
 */
import { diffDays, type DateKey } from '@/utils/time';

export const SNAPSHOT_KEEP = 3;
const NAME_RE = /^tiny-coach-auto-(\d{4}-\d{2}-\d{2})\.json$/;

export const snapshotName = (day: DateKey): string => `tiny-coach-auto-${day}.json`;

export function snapshotDay(name: string): DateKey | null {
  const m = NAME_RE.exec(name);
  return m ? m[1]! : null;
}

export interface SnapshotRef {
  name: string;
  day: DateKey;
}

/** Our backup files, newest day first (anything else in the folder is ignored). */
export function snapshotsNewestFirst(names: readonly string[]): SnapshotRef[] {
  const out: SnapshotRef[] = [];
  for (const name of new Set(names)) {
    const day = snapshotDay(name);
    if (day) out.push({ name, day });
  }
  return out.sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));
}

/** The files beyond the newest `keep` days (deleted after a new day's file is written). */
export function snapshotsToPrune(names: readonly string[], keep: number = SNAPSHOT_KEEP): string[] {
  return snapshotsNewestFirst(names)
    .slice(keep)
    .map((s) => s.name);
}

/** Saved text of one store, as `{ state }` (null when absent or unreadable). */
function storeState(entries: Readonly<Record<string, string>>, key: string): Record<string, unknown> | null {
  try {
    const v: unknown = JSON.parse(entries[key] ?? 'null');
    if (typeof v !== 'object' || v === null) return null;
    const state = (v as { state?: unknown }).state;
    return typeof state === 'object' && state !== null && !Array.isArray(state) ? (state as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Which garden saved these stores (its progress `deckSeed`, random per garden), or null. */
export function gardenId(entries: Readonly<Record<string, string>>): string | null {
  const seed = storeState(entries, 'tc.progress.v1')?.deckSeed;
  return typeof seed === 'string' && seed ? seed : null;
}

/** A garden worth backing up: onboarded, with its progress saved. */
export function gardenToBackUp(entries: Readonly<Record<string, string>>): boolean {
  return storeState(entries, 'tc.profile.v1')?.onboarded === true && gardenId(entries) !== null;
}

export interface WriteDecisionInput {
  /** The stores now. */
  entries: Readonly<Record<string, string>>;
  /** Today's file: undefined when there is none, null when it can't be read (written over), else its garden id. */
  todayFileGarden: string | null | undefined;
  /** The stores inside today's file or the last write this session (JSON of the payload's `data`), if known. */
  lastWritten: string | null;
  /** The stores that would be written now (JSON of the payload's `data`). */
  next: string;
}

/** Write (or refresh) today's file? Never over another garden's file, never the same content twice. */
export function shouldWriteSnapshot({ entries, todayFileGarden, lastWritten, next }: WriteDecisionInput): boolean {
  if (!gardenToBackUp(entries)) return false;
  if (typeof todayFileGarden === 'string' && todayFileGarden !== gardenId(entries)) return false;
  return lastWritten !== next;
}

/** Settings: "Last automatic backup: today" · "yesterday" · "Tuesday, Dec 2" · "not yet". */
export function lastAutoBackupLabel(day: DateKey | null, today: DateKey, locale?: string): string {
  if (!day) return 'Last automatic backup: not yet';
  const ago = diffDays(today, day);
  if (ago <= 0) return 'Last automatic backup: today';
  if (ago === 1) return 'Last automatic backup: yesterday';
  return `Last automatic backup: ${backupDayLabel(day, locale)}`;
}

/** "Tuesday, Dec 2" for a day key (read as a calendar date, never shifted by a time zone). */
export function backupDayLabel(day: DateKey, locale?: string): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)));
}

export interface RestoreOfferInput {
  pathname: string;
  /** This install already has a garden (then there is nothing to offer). */
  hasGarden: boolean;
  /** "Start fresh" was chosen on this phone (`tc.safety.v1` `welcomeOfferDismissedAt`). */
  dismissedAt: string | null;
  /** A readable backup was found on this phone. */
  found: boolean;
}

/** A fresh install that found a backup on this phone offers it over onboarding, until "Start fresh". */
export function restoreOfferDue(s: RestoreOfferInput): boolean {
  return s.found && !s.hasGarden && !s.dismissedAt && s.pathname.startsWith('/welcome');
}
