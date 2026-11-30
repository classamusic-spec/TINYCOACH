/**
 * Adult mood check-ins. Notes are sensitive: they live only in this store
 * (on-device), never in logs, events, analytics, or the progress ledger.
 */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { DateKey } from '@/utils/time';
import { syncAcrossTabs } from '@/stores/crossTab';

export type MoodId = 'great' | 'happy' | 'calm' | 'neutral' | 'tired' | 'overwhelmed' | 'sad' | 'anxious';

export const MOOD_IDS: readonly MoodId[] = ['great', 'happy', 'calm', 'neutral', 'tired', 'overwhelmed', 'sad', 'anxious'];

export interface MoodEntry {
  id: string;
  mood: MoodId;
  intensity: number | null; // 1..5, optional
  note: string; // private, optional
  dateKey: DateKey;
  at: string;
}

export interface MoodState {
  entries: MoodEntry[];
  add: (e: MoodEntry) => void;
  remove: (id: string) => void;
  clear: () => void;
}

export const useMood = create<MoodState>()(
  persist(
    (set) => ({
      entries: [],
      add: (e) => set((s) => ({ entries: [e, ...s.entries].slice(0, 2000) })),
      remove: (id) => set((s) => ({ entries: s.entries.filter((e) => e.id !== id) })),
      clear: () => set({ entries: [] }),
    }),
    { name: 'tc.mood.v1', version: 1, storage: createJSONStorage(() => localStorage) },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useMood);
