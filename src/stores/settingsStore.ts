import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { SOUND_CATEGORIES, type SoundCategory } from '@/sound/soundEvents';
import { DEFAULT_CATEGORY_VOLUME } from '@/sound/soundEngine';
import { detectTimeZone, isValidTimeZone } from '@/utils/time';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { bool, dayList, hhmm, int, num, oneOf, rec, type PersistSpec } from '@/stores/shape';
// b10 (Mallow's house): where Mallow sleeps, the person's choice (a pure rules module: no stores, no three.js)
import { SLEEP_PLACES, type SleepPlace } from '@/game/rules/house';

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
  /**
   * The distinct days the Today reminder card was shown (at most CALENDAR_NUDGE_DAYS, oldest first). After that it
   * lives only in Settings. Absent until it first shows (settings v3).
   */
  calendarNudgeDays?: string[];
  /**
   * native (b4): the phone app's "Mailbox" hello, when a trip or dream is home with its story. Absent (every save
   * before it, and the web, which never sends one) means on.
   */
  mailbox?: boolean;
  /** native (b7): the phone app's "Island news" note, when the island's weather is special. Absent means on. */
  island?: boolean;
}

/** The Today reminder card shows on at most this many different days, ever. */
export const CALENDAR_NUDGE_DAYS = 3;

/**
 * Calm mode (features/calm, settings v4): two preferences, never labels. Other features read them with optional
 * chaining (`s.calm?.lowStim`) and honour them in their own effects.
 */
export interface CalmPrefs {
  /** Low stimulation: softer colours, a third of the particles, no camera sway or flashes, quieter celebrations. */
  lowStim: boolean;
  /** Fewer surprises: one-time moments wait behind a Today note instead of popping up (features/calm/momentGate.ts). */
  fewerSurprises: boolean;
}

/**
 * "Dim the screen" (the sensory check-in): low stimulation and the dark theme for this session only. It keeps the
 * person's own values here: they're what gets saved, and what Undo puts back. Setting the theme or low stimulation
 * yourself ends the dim (your choice is saved as usual).
 */
export interface SessionDim {
  theme: ThemePref;
  lowStim: boolean;
}

/** Everything the person set (what's saved, apart from how the time zone is written). */
export interface SettingsData {
  theme: ThemePref;
  highContrast: boolean;
  textScale: number; // 1 | 1.15 | 1.3
  motion: MotionPref;
  haptics: boolean;
  experience: Experience;
  graphics: GraphicsQuality;
  sound: SoundPrefs;
  notifications: NotificationPrefs;
  /** Calm mode (settings v4). */
  calm: CalmPrefs;
  /** The time zone the person picked in Settings; null = follow this device (data audit 2026-11-30). */
  chosenTimeZone: string | null;
  /** The chosen zone came from a save made before zones were kept only when picked (see `migrateSettings`). */
  timeZoneInherited: boolean;
  dayStartHour: number;
  bedtimeHour: number;
  wakeHour: number;
  /**
   * b10 (Mallow's house): where Mallow sleeps (rules/house.ts): outside on the lawn under its quilt, or inside its
   * cottage. Absent until it is chosen (every save before b10): Mallow sleeps outside, as before, and the next tuck-in
   * asks once (features/house). "Not now" there keeps outside and saves 'outside', so it is never asked again; Settings
   * changes it any time. Optional, so older saves load unchanged.
   */
  sleepPlace?: SleepPlace;
}

/** A settings change. `timeZone` picks a zone, or `null` follows this device again. */
export type SettingsPatch = Partial<Omit<SettingsData, 'chosenTimeZone' | 'timeZoneInherited'>> & { timeZone?: string | null };

export interface SettingsState extends SettingsData {
  /**
   * The time zone in effect: the chosen one, or this device's. Never saved — it's resolved when settings load and
   * kept current by `refreshDeviceTimeZone()` (app start, back into view). Code outside React can call
   * `effectiveTimeZone(useSettings.getState())` to read the device at that very moment.
   */
  timeZone: string;
  /** "Dim the screen" for this session (never saved); null when the screen isn't dimmed. */
  sessionDim: SessionDim | null;
  set: (patch: SettingsPatch) => void;
  setSound: (patch: Partial<SoundPrefs>) => void;
  setNotifications: (patch: Partial<NotificationPrefs>) => void;
  setCalm: (patch: Partial<CalmPrefs>) => void;
  /** Low stimulation and the dark theme until this tab closes (a reload keeps it); the saved settings stay as they are. */
  dimForSession: () => void;
  /** Put back what "Dim the screen" changed. */
  undoDim: () => void;
  reset: () => void;
}

const defaultSound = (): SoundPrefs => ({
  muted: false,
  master: 0.8,
  categories: { ...DEFAULT_CATEGORY_VOLUME },
  ambient: true,
  voice: false,
});

const defaultNotifications = (): NotificationPrefs => ({
  enabled: false,
  habitReminders: true,
  dailyCheckin: true,
  focusReminders: false,
  quietStart: '21:30',
  quietEnd: '08:00',
  maxPerDay: 3,
  reminderTime: '09:00',
});

const defaultCalm = (): CalmPrefs => ({ lowStim: false, fewerSurprises: false });

const defaults = (): SettingsData => ({
  theme: 'system',
  highContrast: false,
  textScale: 1,
  motion: 'system',
  haptics: true,
  experience: 'standard',
  graphics: 'auto',
  sound: defaultSound(),
  notifications: defaultNotifications(),
  calm: defaultCalm(),
  chosenTimeZone: null,
  timeZoneInherited: false,
  dayStartHour: 0,
  bedtimeHour: 22,
  wakeHour: 7,
});

/** The zone in effect for these settings, read from the device right now when none was picked. */
export function effectiveTimeZone(s: Pick<SettingsData, 'chosenTimeZone'>): string {
  return s.chosenTimeZone ?? detectTimeZone();
}

/** An inherited zone (from an old save) is let go once the device is back in it: from then on the device leads. */
function withDeviceZone<T extends Pick<SettingsData, 'chosenTimeZone' | 'timeZoneInherited'>>(s: T): T & { timeZone: string } {
  const device = detectTimeZone();
  const release = s.timeZoneInherited && s.chosenTimeZone === device;
  const chosenTimeZone = release ? null : s.chosenTimeZone;
  return { ...s, chosenTimeZone, timeZoneInherited: chosenTimeZone !== null && s.timeZoneInherited, timeZone: chosenTimeZone ?? device };
}

/* ------------------------------------------------------------ saved shape */

/** How settings are saved (v2): the zone is written only when picked (`timeZone: null` = follow the device). */
export type SavedSettings = Omit<SettingsData, 'chosenTimeZone'> & { timeZone: string | null };

const THEMES: readonly ThemePref[] = ['system', 'light', 'dark'];
const MOTIONS: readonly MotionPref[] = ['system', 'reduced', 'full'];
const EXPERIENCES: readonly Experience[] = ['standard', 'simplified'];
const GRAPHICS: readonly GraphicsQuality[] = ['auto', 'high', 'balanced', 'low'];

function normalizeSound(raw: unknown): SoundPrefs {
  const d = defaultSound();
  const s = rec(raw);
  const cats = rec(s.categories);
  const categories = { ...d.categories };
  // A category added in a later version (or lost from a hand-edited file) gets its default volume.
  for (const c of SOUND_CATEGORIES) categories[c] = num(cats[c], d.categories[c], 0, 1);
  return {
    muted: bool(s.muted, d.muted),
    master: num(s.master, d.master, 0, 1),
    categories,
    ambient: bool(s.ambient, d.ambient),
    voice: bool(s.voice, d.voice),
  };
}

function normalizeNotifications(raw: unknown): NotificationPrefs {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return defaultNotifications();
  const d = defaultNotifications();
  const n = rec(raw);
  const out: NotificationPrefs = {
    enabled: bool(n.enabled, d.enabled),
    habitReminders: bool(n.habitReminders, d.habitReminders),
    dailyCheckin: bool(n.dailyCheckin, d.dailyCheckin),
    focusReminders: bool(n.focusReminders, d.focusReminders),
    quietStart: hhmm(n.quietStart, d.quietStart),
    quietEnd: hhmm(n.quietEnd, d.quietEnd),
    maxPerDay: int(n.maxPerDay, d.maxPerDay, 0, 24),
  };
  // Optional fields stay absent when an older save never had them.
  const reminderTime = hhmm(n.reminderTime, undefined);
  if (reminderTime !== undefined) out.reminderTime = reminderTime;
  const calendarReminderAt = hhmm(n.calendarReminderAt, undefined);
  if (calendarReminderAt !== undefined) out.calendarReminderAt = calendarReminderAt;
  if (typeof n.calendarNudgeDismissed === 'boolean') out.calendarNudgeDismissed = n.calendarNudgeDismissed;
  const nudgeDays = dayList(n.calendarNudgeDays).slice(0, CALENDAR_NUDGE_DAYS);
  if (nudgeDays.length) out.calendarNudgeDays = nudgeDays;
  if (typeof n.mailbox === 'boolean') out.mailbox = n.mailbox; // native (b4)
  if (typeof n.island === 'boolean') out.island = n.island; // native (b7)
  return out;
}

/** Calm mode: both switches off unless saved on (a save from before v4 has none). */
function normalizeCalm(raw: unknown): CalmPrefs {
  const c = rec(raw);
  return { lowStim: bool(c.lowStim, false), fewerSurprises: bool(c.fewerSurprises, false) };
}

/** Any saved settings → a well-formed save (today's v4 shape). */
export function normalizeSettings(raw: unknown): SavedSettings {
  const d = defaults();
  const s = rec(raw);
  const zone = isValidTimeZone(s.timeZone) ? s.timeZone : null;
  const out: SavedSettings = {
    theme: oneOf(s.theme, THEMES, d.theme),
    highContrast: bool(s.highContrast, d.highContrast),
    textScale: num(s.textScale, d.textScale, 1, 1.3),
    motion: oneOf(s.motion, MOTIONS, d.motion),
    haptics: bool(s.haptics, d.haptics),
    experience: oneOf(s.experience, EXPERIENCES, d.experience),
    graphics: oneOf(s.graphics, GRAPHICS, d.graphics),
    sound: normalizeSound(s.sound),
    notifications: normalizeNotifications(s.notifications),
    calm: normalizeCalm(s.calm),
    timeZone: zone,
    timeZoneInherited: zone !== null && s.timeZoneInherited === true,
    dayStartHour: int(s.dayStartHour, d.dayStartHour, 0, 6),
    bedtimeHour: int(s.bedtimeHour, d.bedtimeHour, 0, 23),
    wakeHour: int(s.wakeHour, d.wakeHour, 0, 23),
  };
  // b10: where Mallow sleeps stays absent until chosen (an older save, or anything that isn't a place, loads as "not
  // chosen yet": outside, as before)
  if ((SLEEP_PLACES as readonly unknown[]).includes(s.sleepPlace)) out.sleepPlace = s.sleepPlace as SleepPlace;
  return out;
}

/**
 * v1 → v2. Version 1 saved the zone detected on first launch with every write (any setting change pinned it), so a
 * saved zone can't be told apart from one picked in Settings. The careful rule:
 * - equal to this device's zone → follow the device (nothing changes today; travelling later just works);
 * - different → kept (it may have been picked; we never silently move someone's day), marked inherited, and let
 *   go the first time the device is back in that zone (a stale pin from travel then heals by itself);
 * - not a real zone → follow the device.
 */
export function migrateSettings(raw: unknown, version: number): SavedSettings {
  const s = rec(raw);
  // v2 → v3 (2026-12-01): the Today reminder card counts the days it shows (`calendarNudgeDays`). Older saves never
  // counted, so the count starts now: at most three more days, then Settings only (nothing else changes).
  // v3 → v4 (calm batch): Calm mode joins with both switches off, so nothing changes until the person turns one on.
  if (version < 2) {
    const zone = isValidTimeZone(s.timeZone) ? s.timeZone : null;
    const inherited = zone !== null && zone !== detectTimeZone();
    return normalizeSettings({ ...s, timeZone: inherited ? zone : null, timeZoneInherited: inherited });
  }
  return normalizeSettings(s);
}

export const SETTINGS_PERSIST: PersistSpec<SavedSettings> = {
  name: 'tc.settings.v1',
  version: 4,
  migrate: migrateSettings,
  normalize: normalizeSettings,
};

function fromSaved(saved: SavedSettings): SettingsData & { timeZone: string } {
  const { timeZone: chosenTimeZone, ...rest } = saved;
  // (b10: `sleepPlace` is written out even when absent, so another tab's save without it clears this tab's too)
  return withDeviceZone({ ...rest, chosenTimeZone, sleepPlace: saved.sleepPlace });
}

/* ------------------------------------------------------- "Dim the screen" for this session */

/** sessionStorage: a reload in this tab keeps the dim; a new visit starts with the saved settings. */
const DIM_KEY = 'tc.calm.dim';

function rememberDim(on: boolean): void {
  try {
    if (on) sessionStorage.setItem(DIM_KEY, '1');
    else sessionStorage.removeItem(DIM_KEY);
  } catch {
    /* blocked storage: the dim lasts until a reload */
  }
}

/** `s` dimmed: the dark theme and low stimulation in effect, its own values kept to save and to restore. */
function dimmed<T extends Pick<SettingsData, 'theme' | 'calm'>>(s: T): T & { sessionDim: SessionDim } {
  return { ...s, theme: 'dark', calm: { ...s.calm, lowStim: true }, sessionDim: { theme: s.theme, lowStim: s.calm.lowStim } };
}

/** The person's own theme and low stimulation back (Undo, or they set one of them themselves). */
function undimmed(s: Pick<SettingsState, 'sessionDim' | 'calm'>): Partial<SettingsState> {
  const d = s.sessionDim;
  if (!d) return {};
  rememberDim(false);
  return { sessionDim: null, theme: d.theme, calm: { ...s.calm, lowStim: d.lowStim } };
}

function toSaved(s: SettingsState): SavedSettings {
  const dim = s.sessionDim;
  return {
    // (a session dim is never saved: the person's own theme and low stimulation are)
    theme: dim ? dim.theme : s.theme,
    highContrast: s.highContrast,
    textScale: s.textScale,
    motion: s.motion,
    haptics: s.haptics,
    experience: s.experience,
    graphics: s.graphics,
    sound: s.sound,
    notifications: s.notifications,
    calm: dim ? { ...s.calm, lowStim: dim.lowStim } : s.calm,
    timeZone: s.chosenTimeZone,
    timeZoneInherited: s.timeZoneInherited,
    dayStartHour: s.dayStartHour,
    bedtimeHour: s.bedtimeHour,
    wakeHour: s.wakeHour,
    // b10: only once chosen (a save that never chose stays exactly as it was)
    ...(s.sleepPlace ? { sleepPlace: s.sleepPlace } : {}),
  };
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...withDeviceZone(defaults()),
      sessionDim: null,
      set: (patch) =>
        set((s) => {
          const { timeZone, ...rest } = patch;
          // (a theme or low stimulation set here is the person's own: it ends a session dim)
          const dim = rest.theme !== undefined || (rest.calm && rest.calm.lowStim !== s.calm.lowStim) ? undimmed(s) : {};
          if (timeZone === undefined) return { ...dim, ...rest };
          // Picking this device's own zone means "my local time": follow the device (it moves with it).
          const chosen = timeZone === null || timeZone === detectTimeZone() ? null : isValidTimeZone(timeZone) ? timeZone : s.chosenTimeZone;
          return { ...dim, ...rest, ...withDeviceZone({ chosenTimeZone: chosen, timeZoneInherited: chosen !== null && chosen === s.chosenTimeZone && s.timeZoneInherited }) };
        }),
      setSound: (patch) => set((s) => ({ sound: { ...s.sound, ...patch } })),
      setNotifications: (patch) => set((s) => ({ notifications: { ...s.notifications, ...patch } })),
      setCalm: (patch) =>
        set((s) => {
          const own = patch.lowStim === undefined ? {} : undimmed(s);
          return { ...own, calm: { ...(own.calm ?? s.calm), ...patch } };
        }),
      dimForSession: () =>
        set((s) => {
          if (s.sessionDim) return {};
          rememberDim(true);
          return dimmed(s);
        }),
      undoDim: () => set(undimmed),
      reset: () => {
        rememberDim(false);
        // (b10: the defaults leave where Mallow sleeps unset, which a merge alone wouldn't clear)
        set({ ...withDeviceZone(defaults()), sleepPlace: undefined, sessionDim: null });
      },
    }),
    {
      name: SETTINGS_PERSIST.name,
      version: SETTINGS_PERSIST.version,
      storage: safeJSONStorage<SavedSettings>(),
      partialize: toSaved,
      migrate: (persisted, version) => SETTINGS_PERSIST.migrate(persisted, version),
      // (read back from storage, e.g. another tab's write: a session dim in this tab stays over the new values)
      merge: (persisted, current) => {
        const next = { ...current, ...fromSaved(normalizeSettings(persisted)) };
        return current.sessionDim ? dimmed(next) : next;
      },
    },
  ),
);

// A reload in a tab that dimmed the screen keeps it dim (sessionStorage; never written to the saved settings).
try {
  if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(DIM_KEY) === '1') useSettings.getState().dimForSession();
} catch {
  /* blocked storage: nothing to restore */
}

/**
 * Read the device's time zone again (app start, back into view): a phone that travelled shows its new local day,
 * unless a zone was picked. Writes nothing when nothing changed.
 */
export function refreshDeviceTimeZone(): void {
  const s = useSettings.getState();
  const next = withDeviceZone({ chosenTimeZone: s.chosenTimeZone, timeZoneInherited: s.timeZoneInherited });
  if (next.timeZone !== s.timeZone || next.chosenTimeZone !== s.chosenTimeZone || next.timeZoneInherited !== s.timeZoneInherited) {
    useSettings.setState(next);
  }
}

/** Resolve reduced motion from the setting + OS preference. */
export function prefersReducedMotion(pref: MotionPref): boolean {
  if (pref === 'reduced') return true;
  if (pref === 'full') return false;
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useSettings);
