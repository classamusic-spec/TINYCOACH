/**
 * Adult mood check-ins. Notes are sensitive: they live only in this store
 * (on-device), never in logs, events, analytics, or the progress ledger.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { DateKey } from '@/utils/time';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { dayKey, id, isRecord, list, oneOf, rec, simpleSpec, str, time } from '@/stores/shape';

export type MoodId = 'great' | 'happy' | 'calm' | 'neutral' | 'tired' | 'overwhelmed' | 'sad' | 'anxious';

export const MOOD_IDS: readonly MoodId[] = ['great', 'happy', 'calm', 'neutral', 'tired', 'overwhelmed', 'sad', 'anxious'];

/** The sensory check-in's answer (calm batch): how it was around the person, as a plain fact. Optional. */
export type MoodSense = 'loud' | 'bright' | 'busy' | 'right';
export const MOOD_SENSES: readonly MoodSense[] = ['loud', 'bright', 'busy', 'right'];

export interface MoodEntry {
  id: string;
  mood: MoodId;
  intensity: number | null; // 1..5, optional
  note: string; // private, optional
  dateKey: DateKey;
  at: string;
  /** "How is it around you right now?" (absent when skipped, and in entries from before the calm batch). */
  sense?: MoodSense;
}

export interface MoodData {
  entries: MoodEntry[];
}

const ENTRIES_KEPT = 2000;

function toEntry(v: unknown, i: number): MoodEntry | null {
  if (!isRecord(v)) return null;
  const day = dayKey(v.dateKey);
  if (!day) return null;
  const intensity = typeof v.intensity === 'number' && Number.isFinite(v.intensity) ? Math.max(1, Math.min(5, Math.round(v.intensity))) : null;
  const entry: MoodEntry = {
    id: id(v.id) ?? `mood_saved_${i}`,
    mood: oneOf(v.mood, MOOD_IDS, 'neutral'),
    intensity,
    note: str(v.note, '', 1000),
    dateKey: day,
    at: time(v.at, ''),
  };
  // (calm batch: an optional field, so saves from before load as they are)
  if ((MOOD_SENSES as readonly unknown[]).includes(v.sense)) entry.sense = v.sense as MoodSense;
  return entry;
}

/** Any saved check-ins → well-formed ones (a damaged entry keeps its private note). */
export function normalizeMood(raw: unknown): MoodData {
  return { entries: list(rec(raw).entries, toEntry, ENTRIES_KEPT) };
}

export const MOOD_PERSIST = simpleSpec('tc.mood.v1', 1, normalizeMood);

export interface MoodState extends MoodData {
  add: (e: MoodEntry) => void;
  /** The sensory check-in's answer for an entry (null clears it). */
  setSense: (id: string, sense: MoodSense | null) => void;
  remove: (id: string) => void;
  clear: () => void;
}

export const useMood = create<MoodState>()(
  persist(
    (set) => ({
      entries: [],
      add: (e) => set((s) => ({ entries: [e, ...s.entries].slice(0, ENTRIES_KEPT) })),
      setSense: (id, sense) =>
        set((s) => ({
          entries: s.entries.map((e) => {
            if (e.id !== id) return e;
            const { sense: _old, ...rest } = e;
            void _old;
            return sense ? { ...rest, sense } : rest;
          }),
        })),
      remove: (id) => set((s) => ({ entries: s.entries.filter((e) => e.id !== id) })),
      clear: () => set({ entries: [] }),
    }),
    {
      name: MOOD_PERSIST.name,
      version: MOOD_PERSIST.version,
      storage: safeJSONStorage(),
      migrate: (persisted, version) => MOOD_PERSIST.migrate(persisted, version) as MoodState,
      merge: (persisted, current) => ({ ...current, ...normalizeMood(persisted) }),
    },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useMood);
