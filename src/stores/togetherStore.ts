/**
 * "Do it together" (`tc.together.v1`, batch b7): the session running now, if any — which task, the day and time it
 * started, and its optional gentle timer. Saved so that leaving the app (or a reload) resumes it; the rules and the
 * screens live in features/together (lazy). Private and on this device; erased, exported, backed up and restored with
 * the other stores (stores/persistRegistry.ts). Saves from before b7 have no key: no session.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { DateKey } from '@/utils/time';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { dayKey, id, int, isRecord, optNum, rec, simpleSpec } from '@/stores/shape';

export const TOGETHER_STORE_KEY = 'tc.together.v1';

/** The gentle timer: how long, and when it started (ms). */
export interface TogetherTimer {
  minutes: number;
  startedAt: number;
}

export interface TogetherSession {
  habitId: string;
  /** The day it started (a session from another day is let go). */
  day: DateKey;
  startedAt: number;
  /** null: no timer, just company. */
  timer: TogetherTimer | null;
}

export interface TogetherData {
  session: TogetherSession | null;
}

export interface TogetherState extends TogetherData {
  setSession: (s: TogetherSession | null) => void;
}

function toTimer(v: unknown): TogetherTimer | null {
  if (!isRecord(v)) return null;
  const startedAt = optNum(v.startedAt);
  return startedAt === null ? null : { minutes: int(v.minutes, 5, 1, 60), startedAt };
}

/** Any saved record → a well-formed one (a damaged session is dropped: nothing else depends on it). */
export function normalizeTogether(raw: unknown): TogetherData {
  const s = rec(rec(raw).session);
  const habitId = id(s.habitId);
  const day = dayKey(s.day);
  const startedAt = optNum(s.startedAt);
  return { session: habitId && day && startedAt !== null ? { habitId, day, startedAt, timer: toTimer(s.timer) } : null };
}

export const TOGETHER_PERSIST = simpleSpec(TOGETHER_STORE_KEY, 1, normalizeTogether);

export const useTogether = create<TogetherState>()(
  persist((set) => ({ session: null, setSession: (session) => set({ session }) }), {
    name: TOGETHER_PERSIST.name,
    version: TOGETHER_PERSIST.version,
    storage: safeJSONStorage(),
    migrate: (persisted, version) => TOGETHER_PERSIST.migrate(persisted, version) as TogetherState,
    merge: (persisted, current) => ({ ...current, ...normalizeTogether(persisted) }),
  }),
);

/** A session is running (for the HUD's pill, the 3D world and the idle chatter, which rests meanwhile). */
export const togetherLive = () => useTogether.getState().session !== null;

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useTogether);
