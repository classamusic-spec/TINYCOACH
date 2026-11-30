import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { SoundCategory } from '@/sound/soundEvents';
import { DEFAULT_CATEGORY_VOLUME } from '@/sound/soundEngine';
import { detectTimeZone } from '@/utils/time';
import { syncAcrossTabs } from '@/stores/crossTab';

export type ThemePref = 'system' | 'light' | 'dark';
export type MotionPref = 'system' | 'reduced' | 'full';
export type Experience = 'standard' | 'simplified';
export type GraphicsQuality = 'auto' | 'high' | 'balanced' | 'low';

export interface SoundPrefs {
  muted: boolean;
  master: number;
  categories: Record<SoundCategory, number>;
  ambient: boolean;
  voice: boolean;
}

export interface NotificationPrefs {
  enabled: boolean;
  habitReminders: boolean;
  dailyCheckin: boolean;
  focusReminders: boolean;
  quietStart: string; // HH:MM
  quietEnd: string;
  maxPerDay: number;
  /** Preferred moment for the daily nudge (HH:MM). Optional for older saved settings. */
  reminderTime?: string;
  /** The slot (HH:MM) last added to the person's calendar (D-050). Calendar-owned afterwards. */
  calendarReminderAt?: string;
  /** "Not now" on the one-time reminder nudge; it never comes back (Settings always has it). */
  calendarNudgeDismissed?: boolean;
}

export interface SettingsState {
  theme: ThemePref;
  highContrast: boolean;
  textScale: number; // 1 | 1.15 | 1.3
  motion: MotionPref;
  haptics: boolean;
  experience: Experience;
  graphics: GraphicsQuality;
  sound: SoundPrefs;
  notifications: NotificationPrefs;
  timeZone: string;
  dayStartHour: number;
  bedtimeHour: number;
  wakeHour: number;
  set: (patch: Partial<Omit<SettingsState, 'set' | 'setSound' | 'setNotifications' | 'reset'>>) => void;
  setSound: (patch: Partial<SoundPrefs>) => void;
  setNotifications: (patch: Partial<NotificationPrefs>) => void;
  reset: () => void;
}

const defaults = () => ({
  theme: 'system' as ThemePref,
  highContrast: false,
  textScale: 1,
  motion: 'system' as MotionPref,
  haptics: true,
  experience: 'standard' as Experience,
  graphics: 'auto' as GraphicsQuality,
  sound: {
    muted: false,
    master: 0.8,
    categories: { ...DEFAULT_CATEGORY_VOLUME },
    ambient: true,
    voice: false,
  },
  notifications: {
    enabled: false,
    habitReminders: true,
    dailyCheckin: true,
    focusReminders: false,
    quietStart: '21:30',
    quietEnd: '08:00',
    maxPerDay: 3,
    reminderTime: '09:00',
  },
  timeZone: detectTimeZone(),
  dayStartHour: 0,
  bedtimeHour: 22,
  wakeHour: 7,
});

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...defaults(),
      set: (patch) => set(patch),
      setSound: (patch) => set((s) => ({ sound: { ...s.sound, ...patch } })),
      setNotifications: (patch) => set((s) => ({ notifications: { ...s.notifications, ...patch } })),
      reset: () => set(defaults()),
    }),
    {
      name: 'tc.settings.v1',
      version: 1,
      storage: createJSONStorage(() => localStorage),
    },
  ),
);

/** Resolve reduced motion from the setting + OS preference. */
export function prefersReducedMotion(pref: MotionPref): boolean {
  if (pref === 'reduced') return true;
  if (pref === 'full') return false;
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useSettings);
