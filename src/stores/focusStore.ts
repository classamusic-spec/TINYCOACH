/**
 * Focus timer state. The active session is wall-clock based (start time +
 * paused totals), so it survives re-renders, navigation, and tab switches.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { DateKey } from '@/utils/time';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { bool, dayKey, id, int, isRecord, list, num, oneOf, optNum, rec, simpleSpec, str, time } from '@/stores/shape';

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

export interface FocusData {
  active: ActiveFocus | null;
  sessions: FocusSession[];
  lastMinutes: number;
  breakMinutes: number;
  offerBreak: boolean;
}

export interface FocusState extends FocusData {
  setActive: (a: ActiveFocus | null) => void;
  addSession: (s: FocusSession) => void;
  setPrefs: (p: Partial<Pick<FocusState, 'lastMinutes' | 'breakMinutes' | 'offerBreak'>>) => void;
  clearHistory: () => void;
}

/* ------------------------------------------------------------ saved shape */

const SESSIONS_KEPT = 300;

function toActive(v: unknown): ActiveFocus | null {
  if (!isRecord(v)) return null;
  const aid = id(v.id);
  const kind = v.kind === 'focus' || v.kind === 'break' ? v.kind : null;
  const plannedMs = num(v.plannedMs, 0, 0, 3 * 3_600_000);
  const startedAt = optNum(v.startedAt);
  if (!aid || !kind || plannedMs <= 0 || startedAt === null) return null;
  return {
    id: aid,
    kind,
    task: str(v.task, '', 120),
    plannedMs,
    startedAt,
    pausedAt: optNum(v.pausedAt),
    pausedTotalMs: num(v.pausedTotalMs, 0, 0),
  };
}

function toSession(v: unknown): FocusSession | null {
  if (!isRecord(v)) return null;
  const sid = id(v.id);
  const day = dayKey(v.dateKey);
  if (!sid || !day) return null;
  return {
    id: sid,
    task: str(v.task, '', 120),
    plannedMinutes: int(v.plannedMinutes, 0, 0),
    focusedMinutes: int(v.focusedMinutes, 0, 0),
    startedAt: time(v.startedAt, ''),
    endedAt: time(v.endedAt, ''),
    status: oneOf(v.status, ['completed', 'ended-early'] as const, 'completed'),
    xp: num(v.xp, 0, 0),
    dew: num(v.dew, 0, 0),
    dateKey: day,
  };
}

/** Any saved focus record → a well-formed one (data audit 2026-11-30: `sessions: null` crashed Focus). */
export function normalizeFocus(raw: unknown): FocusData {
  const s = rec(raw);
  return {
    active: toActive(s.active),
    sessions: list(s.sessions, toSession, SESSIONS_KEPT),
    lastMinutes: int(s.lastMinutes, 10, 1, 90),
    breakMinutes: int(s.breakMinutes, 5, 1, 30),
    offerBreak: bool(s.offerBreak, true),
  };
}

export const FOCUS_PERSIST = simpleSpec('tc.focus.v1', 1, normalizeFocus);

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
        set((st) => (st.sessions.some((x) => x.id === s.id) ? st : { sessions: [s, ...st.sessions].slice(0, SESSIONS_KEPT) })),
      setPrefs: (p) => set(p),
      clearHistory: () => set({ sessions: [] }),
    }),
    {
      name: FOCUS_PERSIST.name,
      version: FOCUS_PERSIST.version,
      storage: safeJSONStorage(),
      migrate: (persisted, version) => FOCUS_PERSIST.migrate(persisted, version) as FocusState,
      merge: (persisted, current) => ({ ...current, ...normalizeFocus(persisted) }),
    },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useFocus);
