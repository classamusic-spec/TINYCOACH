/**
 * Where the phone app keeps its own files, and small helpers around @capacitor/filesystem (text in and out, never
 * throwing for a missing file). Only the app loads this (src/native is never part of the web build's first load).
 *
 * | What | iOS | Android | In the phone's own backup? |
 * |---|---|---|---|
 * | The copy of every saved store (`mirror/`) | Library/NoCloud (never purged) | files/mirror | No: it follows the WebView's storage on this phone only |
 * | Daily automatic backups (`backups/`) | Documents (not visible in Files) | files/backups | Yes: iCloud Backup / Android Auto Backup (res/xml rules include only this folder) |
 */
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { nativePlatform } from './nativePlatform';

/** The copy that follows the WebView's storage: kept out of iCloud Backup on iOS (and out of Auto Backup by rules). */
export function mirrorDirectory(): Directory {
  return nativePlatform() === 'ios' ? Directory.LibraryNoCloud : Directory.Data;
}

/** The daily backups: the app's data directory, which the OS includes in its own backup (never Caches). */
export const BACKUP_DIRECTORY = Directory.Data;
export const MIRROR_FOLDER = 'mirror';
export const BACKUP_FOLDER = 'backups';

export async function readText(directory: Directory, path: string): Promise<string | null> {
  try {
    const { data } = await Filesystem.readFile({ directory, path, encoding: Encoding.UTF8 });
    return typeof data === 'string' ? data : null;
  } catch {
    return null; // missing (or unreadable): the caller treats it as absent
  }
}

export async function writeText(directory: Directory, path: string, data: string): Promise<void> {
  await Filesystem.writeFile({ directory, path, data, encoding: Encoding.UTF8, recursive: true });
}

/** File names in a folder (empty when the folder doesn't exist yet). */
export async function listNames(directory: Directory, path: string): Promise<string[]> {
  try {
    const { files } = await Filesystem.readdir({ directory, path });
    return files.filter((f) => f.type !== 'directory').map((f) => f.name);
  } catch {
    return [];
  }
}

export async function removeFile(directory: Directory, path: string): Promise<void> {
  try {
    await Filesystem.deleteFile({ directory, path });
  } catch {
    /* already gone */
  }
}

export async function removeFolder(directory: Directory, path: string): Promise<void> {
  try {
    await Filesystem.rmdir({ directory, path, recursive: true });
  } catch {
    /* already gone */
  }
}
