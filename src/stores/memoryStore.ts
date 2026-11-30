/**
 * Memory Jar — one tiny line a day (offered when the companion is tucked in), kept on this device only,
 * plus the gentle once-a-day/once-a-week bookkeeping for the Memory Jar and the Monday "Week in bloom" card.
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
});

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
