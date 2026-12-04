/**
 * Settings → "Delete all data" inside the phone app: before the stores are erased, the app's own copies go too (the
 * storage copy, every automatic backup on this phone, the iPhone widget's snapshot and its waiting check-ins) and every
 * pending hello is cancelled. Called from
 * SettingsScreen's delete button through a dynamic import; the page reloads right after.
 *
 * (The crash card's "Start over" keeps the automatic backups on purpose: a new start there offers them back.)
 */
import { eraseAutoBackups } from './backup/autoBackup';
import { cancelAllHellos } from './reminders/scheduler';
import { eraseMirror } from './storage/mirror';
import { eraseWidget } from './widget/widgetSync';

export async function eraseNativeCopies(): Promise<void> {
  await Promise.allSettled([eraseMirror(), eraseAutoBackups(), cancelAllHellos(), eraseWidget()]);
}
