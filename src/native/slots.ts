/**
 * Where the phone app's own parts plug into the app's screens. nativeBoot.ts fills the slots inside the app; in a
 * browser they stay empty, so the web build carries this small registry and none of the native code: everything
 * native sits behind the single dynamic import in main.tsx (one chunk, one preload list).
 */
import type { ComponentType } from 'react';
import { create } from 'zustand';

export interface NativeSlots {
  /** Over every screen (SafetyLayer): the restore offer when a new install finds an automatic backup. */
  layer?: ComponentType;
  /** Instead of the calendar files (CalendarReminder): the phone's own daily hello. */
  hello?: ComponentType;
  /** Settings → Reminders: real hellos from the phone, instead of the calendar section. */
  reminders?: ComponentType;
  /** Settings → Your data: the automatic backups. */
  backups?: ComponentType;
  /** Settings → Delete all data: the app's own copies and pending hellos go too. */
  erase?: () => Promise<void>;
  /** Words that change inside the app (Today's reminder card). */
  copy?: { nudgeFrom: string; nudgeDialog: string };
}

export const useNativeSlots = create<NativeSlots>(() => ({}));
