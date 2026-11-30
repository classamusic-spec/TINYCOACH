/**
 * Focus timer state. The active session is wall-clock based (start time +
 * paused totals), so it survives re-renders, navigation, and tab switches.
 */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { DateKey } from '@/utils/time';
import { syncAcrossTabs } from '@/stores/crossTab';

export type FocusKind = 'focus' | 'break';

export interface ActiveFocus {
  id: string;
  kind: FocusKind;
  task: string;
  plannedMs: number;
  startedAt: number;
  pausedAt: number | null;
  pausedTotalMs: number;
}

export interface FocusSession {
  id: string;
  task: string;
  plannedMinutes: number;
  focusedMinutes: number;
  startedAt: string;
  endedAt: string;
  status: 'completed' | 'ended-early';
  xp: number;
  dew: number;
  dateKey: DateKey;
}

export interface FocusState {
  active: ActiveFocus | null;
  sessions: FocusSession[];
  lastMinutes: number;
  breakMinutes: number;
  offerBreak: boolean;
  setActive: (a: ActiveFocus | null) => void;
  addSession: (s: FocusSession) => void;
  setPrefs: (p: Partial<Pick<FocusState, 'lastMinutes' | 'breakMinutes' | 'offerBreak'>>) => void;
  clearHistory: () => void;
}

export const useFocus = create<FocusState>()(
  persist(
    (set) => ({
      active: null,
      sessions: [],
      lastMinutes: 10,
      breakMinutes: 5,
      offerBreak: true,
      setActive: (active) => set({ active }),
      addSession: (s) =>
        set((st) => (st.sessions.some((x) => x.id === s.id) ? st : { sessions: [s, ...st.sessions].slice(0, 300) })),
      setPrefs: (p) => set(p),
      clearHistory: () => set({ sessions: [] }),
    }),
    { name: 'tc.focus.v1', version: 1, storage: createJSONStorage(() => localStorage) },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useFocus);
