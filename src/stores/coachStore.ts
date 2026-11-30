/**
 * Coach conversation (adult only), stored on-device. Separate from support
 * conversations by design (MASTER_SPEC §24).
 */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { HabitSize } from '@/game/rules/economy';
import type { HabitCategory, TimeOfDay } from '@/stores/habitStore';
import { syncAcrossTabs } from '@/stores/crossTab';

export interface HabitSuggestion {
  title: string;
  emoji: string;
  category: HabitCategory;
  size: HabitSize;
  timeOfDay: TimeOfDay;
  lowEnergy: string;
  steps: string[];
}

export type CoachCard =
  | { type: 'breakdown'; task: string; steps: string[]; saved?: boolean }
  | { type: 'habit'; suggestion: HabitSuggestion; status: 'pending' | 'added' | 'dismissed' }
  | { type: 'crisis' }
  | { type: 'break'; minutes: number }
  | { type: 'progress'; completedToday: number; habitsToday: number; stageName: string };

export interface CoachMessage {
  id: string;
  role: 'user' | 'coach';
  text: string;
  at: string;
  card?: CoachCard;
}

export interface CoachState {
  messages: CoachMessage[];
  sentAt: number[];
  add: (m: CoachMessage) => void;
  updateCard: (id: string, card: CoachCard) => void;
  recordSend: (now: number) => void;
  clear: () => void;
}

export const useCoach = create<CoachState>()(
  persist(
    (set) => ({
      messages: [],
      sentAt: [],
      add: (m) => set((s) => ({ messages: [...s.messages, m].slice(-200) })),
      updateCard: (id, card) =>
        set((s) => ({ messages: s.messages.map((m) => (m.id === id ? { ...m, card } : m)) })),
      recordSend: (now) => set((s) => ({ sentAt: [...s.sentAt.filter((t) => now - t < 60_000), now] })),
      clear: () => set({ messages: [], sentAt: [] }),
    }),
    { name: 'tc.coach.v1', version: 1, storage: createJSONStorage(() => localStorage) },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useCoach);
