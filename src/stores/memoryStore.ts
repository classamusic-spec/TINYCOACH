/**
 * Memory Jar — one tiny line a day (offered when the companion is tucked in), kept on this device only,
 * plus the gentle once-a-day/once-a-week bookkeeping for the Memory Jar and the Monday "Week in bloom" card, and
 * (arc batch) the once-a-month bookkeeping for the monthly recap card: `recapDue` is set on the first open of a new
 * month (the last day you were here, `profile.lastActiveDay`, moves into a later month), `recapMonth` once its card
 * was shown or set aside.
 *
 * Private by default: notes are never emitted on the event bus, logged or sent anywhere. They leave the device
 * only inside the full local export (Settings) or when a person shares a month and chooses to include them.
 * Erase / export / restore already cover every `tc.*` key.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { uid } from '@/utils/id';
import type { DateKey } from '@/utils/time';
import { syncAcrossTabs } from '@/stores/crossTab';
import { useProfile } from '@/stores/profileStore';
import { safeJSONStorage } from '@/stores/safeStorage';
import { dayKey, id, isRecord, list, rec, simpleSpec, time } from '@/stores/shape';

export const MEMORY_STORE_KEY = 'tc.memories.v1';
/** "One tiny line" — long enough for a sentence, short enough to stay a line. */
export const NOTE_MAX = 140;

export interface MemoryNote {
  id: string;
  day: DateKey;
  text: string;
  at: string;
}

export interface WeekTheme {
  /** Monday of the week (YYYY-MM-DD). */
  week: DateKey;
  label: string;
}

export interface MemoryState {
  /** Oldest first, at most one per day. */
  notes: MemoryNote[];
  /** Day the tuck-in note was last offered (at most once a day). */
  noteOfferedOn: DateKey | null;
  /** Day "read a happy memory" was last offered after a low check-in (at most once a day). */
  happyOfferedOn: DateKey | null;
  /** Monday of the last week the Week card was shown or set aside (at most once a week). */
  weekCardWeek: DateKey | null;
  /** Friendly labels picked on the Week card, one per week. */
  themes: WeekTheme[];
  /**
   * arc: the latest month (`YYYY-MM`) whose recap card was shown or set aside (features/memories/monthRecap.ts); at
   * most one recap a month, and never one twice. Saves from before have none (null).
   */
  recapMonth: string | null;
  /**
   * arc: the month a recap is waiting to look back on (`YYYY-MM`): set on the first open of a new month, kept until
   * the card has shown or been set aside, so a visit cut short doesn't lose it. Null: none waiting.
   */
  recapDue: string | null;
  /** That month's recap was shown or set aside (only ever moves forward; clears a due recap up to it). */
  markRecap: (month: string) => void;
  /** A new month began on this visit: last month's recap is waiting (only ever moves forward). */
  markRecapDue: (month: string) => void;
  /** Keep a line for `day` (a second line the same day replaces the first). Empty text keeps nothing. */
  addNote: (day: DateKey, text: string, now?: Date) => MemoryNote | null;
  removeNote: (id: string) => void;
  markNoteOffered: (day: DateKey) => void;
  markHappyOffered: (day: DateKey) => void;
  markWeekCard: (week: DateKey) => void;
  setTheme: (week: DateKey, label: string) => void;
  reset: () => void;
}

/** One line: whitespace and line breaks fold into single spaces, trimmed and capped. */
export function cleanNote(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX).trim();
}

const defaults = () => ({
  notes: [] as MemoryNote[],
  noteOfferedOn: null as DateKey | null,
  happyOfferedOn: null as DateKey | null,
  weekCardWeek: null as DateKey | null,
  themes: [] as WeekTheme[],
  recapMonth: null as string | null,
  recapDue: null as string | null,
});

/** The month before the one `day` (`YYYY-MM-DD`) falls in, as `YYYY-MM` (the month a recap looks back on). */
export function monthBefore(day: DateKey): string {
  const y = Number(day.slice(0, 4));
  const m = Number(day.slice(5, 7));
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}

/** A month key (`YYYY-MM`), or null. */
export function monthKey(v: unknown): string | null {
  return typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? v : null;
}

export type MemoryData = ReturnType<typeof defaults>;

const byDay = <T extends { day?: string; week?: string }>(a: T, b: T) => {
  const x = a.day ?? a.week ?? '';
  const y = b.day ?? b.week ?? '';
  return x < y ? -1 : x > y ? 1 : 0;
};

/** Any saved Memory Jar → a well-formed one (data audit 2026-11-30: `notes` as a string crashed Memories). */
export function normalizeMemories(raw: unknown): MemoryData {
  const s = rec(raw);
  const notes = list(s.notes, (n, i) => {
    if (!isRecord(n)) return null;
    const day = dayKey(n.day);
    const text = typeof n.text === 'string' ? cleanNote(n.text) : '';
    return day && text ? { id: id(n.id) ?? `note_saved_${i}`, day, text, at: time(n.at, '') } : null;
  }).sort(byDay);
  const themes = list(s.themes, (t) => {
    if (!isRecord(t)) return null;
    const week = dayKey(t.week);
    const label = typeof t.label === 'string' ? cleanNote(t.label).slice(0, 40) : '';
    return week && label ? { week, label } : null;
  }).sort(byDay);
  return {
    notes,
    noteOfferedOn: dayKey(s.noteOfferedOn),
    happyOfferedOn: dayKey(s.happyOfferedOn),
    weekCardWeek: dayKey(s.weekCardWeek),
    themes,
    recapMonth: monthKey(s.recapMonth),
    recapDue: monthKey(s.recapDue),
  };
}

export const MEMORIES_PERSIST = simpleSpec(MEMORY_STORE_KEY, 1, normalizeMemories);

export const useMemories = create<MemoryState>()(
  persist(
    (set, get) => ({
      ...defaults(),
      addNote: (day, text, now = new Date()) => {
        const clean = cleanNote(text);
        if (!clean) return null;
        const note: MemoryNote = { id: uid('note'), day, text: clean, at: now.toISOString() };
        const notes = [...get().notes.filter((n) => n.day !== day), note].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
        set({ notes });
        return note;
      },
      removeNote: (id) => set({ notes: get().notes.filter((n) => n.id !== id) }),
      markNoteOffered: (day) => set({ noteOfferedOn: day }),
      markHappyOffered: (day) => set({ happyOfferedOn: day }),
      markWeekCard: (week) => {
        const prev = get().weekCardWeek;
        if (!prev || week > prev) set({ weekCardWeek: week });
      },
      markRecap: (month) => {
        const m = monthKey(month);
        if (!m) return;
        const prev = get().recapMonth;
        const due = get().recapDue;
        const next = !prev || m > prev ? m : prev;
        const clear = !!due && due <= next;
        if (next !== prev || clear) set({ recapMonth: next, ...(clear ? { recapDue: null } : {}) });
      },
      markRecapDue: (month) => {
        const m = monthKey(month);
        const handled = get().recapMonth;
        const due = get().recapDue;
        if (m && (!handled || m > handled) && (!due || m > due)) set({ recapDue: m });
      },
      setTheme: (week, label) => {
        const clean = cleanNote(label).slice(0, 40);
        if (!clean) return;
        set({ themes: [...get().themes.filter((t) => t.week !== week), { week, label: clean }].sort((a, b) => (a.week < b.week ? -1 : 1)) });
      },
      reset: () => set(defaults()),
    }),
    {
      name: MEMORIES_PERSIST.name,
      version: MEMORIES_PERSIST.version,
      storage: safeJSONStorage(),
      migrate: (persisted, version) => MEMORIES_PERSIST.migrate(persisted, version) as MemoryState,
      merge: (persisted, current) => ({ ...current, ...normalizeMemories(persisted) }),
    },
  ),
);

export { weekStartOf } from '@/game/rules/week';

/** "Thursday, November 12" for a day key (the key is already the person's local day). */
export function noteDate(day: DateKey, opts: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' }): string {
  const d = new Date(`${day}T12:00:00Z`);
  if (!Number.isFinite(d.getTime())) return day;
  return new Intl.DateTimeFormat(undefined, { ...opts, timeZone: 'UTC' }).format(d);
}

/** Offer the tuck-in note? Not if it was offered today or today already has a line. */
export function tuckNoteDue(s: Pick<MemoryState, 'notes' | 'noteOfferedOn'>, day: DateKey): boolean {
  return s.noteOfferedOn !== day && !s.notes.some((n) => n.day === day);
}

/** A memory to read on a heavy day: an earlier line when there is one (today's otherwise), or null. */
export function pickHappyMemory(notes: readonly MemoryNote[], today: DateKey, rand: () => number = Math.random): MemoryNote | null {
  const earlier = notes.filter((n) => n.day < today);
  const pool = earlier.length ? earlier : [...notes];
  if (!pool.length) return null;
  return pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))]!;
}

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useMemories);

/**
 * arc: the first open of a new month brings last month's recap. "The last day you were here" (`lastActiveDay`) moves
 * into a later month on that visit (presence.ts, WelcomeBack), wherever it is moved from; the recap for the month
 * before waits until it can show (features/home/moments/MonthRecapMoment.tsx). A month with no day showed up is set
 * aside there, never mentioned.
 */
useProfile.subscribe((s, prev) => {
  const was = prev.lastActiveDay;
  const now = s.lastActiveDay;
  if (!was || !now || now.slice(0, 7) <= was.slice(0, 7)) return;
  useMemories.getState().markRecapDue(monthBefore(now));
});
