/**
 * The phone app's automatic backups (rules: ./autoBackupRules.ts): one file a day in the app's data folder, which
 * the phone's own backup includes (iCloud Backup on iPhone, Auto Backup on Android). A new install that finds one
 * offers to bring the garden back (./RestoreOffer.tsx); Settings → Your data lists them.
 */
import { create } from 'zustand';
import { buildExportPayload } from '@/features/settings/dataTools';
import { parseBackupJson, trialLoadBackup, validateBackupPayload, type Backup } from '@/features/safety/backup';
import { todayKey } from '@/game/services/progression';
import { BACKUP_DIRECTORY, BACKUP_FOLDER, listNames, readText, removeFile, removeFolder, writeText } from '../files';
import { localEntries } from '../storage/mirror';
import { gardenId, shouldWriteSnapshot, snapshotName, snapshotsNewestFirst, snapshotsToPrune, type SnapshotRef } from './autoBackupRules';

interface AutoBackupsState {
  /** Newest first. */
  files: SnapshotRef[];
  /** The folder was read at least once. */
  ready: boolean;
  lastError: string | null;
}

export const useAutoBackups = create<AutoBackupsState>(() => ({ files: [], ready: false, lastError: null }));

const filePath = (name: string) => `${BACKUP_FOLDER}/${name}`;

/** What this session last saw in (or wrote to) today's file. */
let known: { day: string; data: string | null; garden: string | null | undefined } | null = null;
let chain: Promise<unknown> = Promise.resolve();
/** Set by an erase: nothing more is written until the page reloads. */
let stopped = false;

export async function refreshAutoBackups(): Promise<SnapshotRef[]> {
  const files = snapshotsNewestFirst(await listNames(BACKUP_DIRECTORY, BACKUP_FOLDER));
  useAutoBackups.setState({ files, ready: true });
  return files;
}

async function readToday(day: string): Promise<{ data: string | null; garden: string | null | undefined }> {
  const text = await readText(BACKUP_DIRECTORY, filePath(snapshotName(day)));
  if (text === null) return { data: null, garden: undefined };
  try {
    const raw = JSON.parse(text) as { data?: unknown };
    return { data: JSON.stringify(raw.data), garden: gardenId(validateBackupPayload(raw).entries) };
  } catch {
    return { data: null, garden: null }; // unreadable: written over
  }
}

/**
 * Write or refresh today's backup when the garden changed (never another garden's file, never before onboarding).
 * Resolves true when a file was written.
 */
export function backUpNow(): Promise<boolean> {
  const run = chain.then(async () => {
    if (stopped) return false;
    const entries = localEntries();
    const payload = buildExportPayload();
    const next = JSON.stringify(payload.data);
    const day = todayKey();
    if (!known || known.day !== day) known = { day, ...(await readToday(day)) };
    if (!shouldWriteSnapshot({ entries, todayFileGarden: known.garden, lastWritten: known.data, next })) return false;
    try {
      await writeText(BACKUP_DIRECTORY, filePath(snapshotName(day)), JSON.stringify(payload));
      known = { day, data: next, garden: gardenId(entries) };
      for (const old of snapshotsToPrune(await listNames(BACKUP_DIRECTORY, BACKUP_FOLDER))) await removeFile(BACKUP_DIRECTORY, filePath(old));
      useAutoBackups.setState({ lastError: null });
    } catch (err) {
      useAutoBackups.setState({ lastError: err instanceof Error ? err.message : String(err) });
      return false;
    }
    await refreshAutoBackups();
    return true;
  });
  chain = run.catch(() => undefined);
  return run.catch(() => false);
}

/** One backup file, read and checked exactly like a backup file picked in Settings (throws a BackupError). */
export async function readAutoBackup(name: string): Promise<Backup> {
  const text = await readText(BACKUP_DIRECTORY, filePath(name));
  if (text === null) throw new Error('missing');
  return trialLoadBackup(parseBackupJson(text));
}

/** The newest backup that can be restored, if any (older ones are tried when the newest can't be read). */
export async function newestRestorable(): Promise<{ ref: SnapshotRef; backup: Backup } | null> {
  for (const ref of await refreshAutoBackups()) {
    try {
      return { ref, backup: await readAutoBackup(ref.name) };
    } catch {
      /* try the next older one */
    }
  }
  return null;
}

/** "Delete all data": every automatic backup on this phone goes too. */
export async function eraseAutoBackups(): Promise<void> {
  stopped = true;
  await chain;
  await removeFolder(BACKUP_DIRECTORY, BACKUP_FOLDER);
  known = null;
  useAutoBackups.setState({ files: [] });
}

/** Tests only. */
export function __resetAutoBackups(): void {
  known = null;
  stopped = false;
  chain = Promise.resolve();
  useAutoBackups.setState({ files: [], ready: false, lastError: null });
}
