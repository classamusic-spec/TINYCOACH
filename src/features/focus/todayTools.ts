/**
 * Today's helpers for starting, choosing and feeling time pass (focus batch): "Pick one for me", "Step by step",
 * quick timers and the brain dump. This module is what the Today views load with the app: which helper is open (in
 * memory only) and the lazy chunk that draws them (`TodayHelpers.tsx`). Everything else waits in that chunk.
 */
import { create } from 'zustand';
import { lazyModule } from '@/design-system/stickers/lazyModule';
import { useSettings } from '@/stores/settingsStore';

/** A helper drawn over Today (one at a time). `timer` with no habit shows the running timer. */
export type TodayTool = { kind: 'steps'; habitId: string } | { kind: 'timer'; habitId: string | null } | { kind: 'dump' };

interface TodayToolsState {
  open: TodayTool | null;
  /** "Pick one for me" is showing its card: the round (each new pick starts fresh). */
  pick: number | null;
  /** The habit the pick card shows (its row is highlighted). */
  picked: string | null;
  /** Simplified mode: the habit to show first (one started from a pick). */
  front: string | null;
  /** The habit whose steps are being written inline in its row. */
  editing: string | null;
}

export const useTodayTools = create<TodayToolsState>(() => ({ open: null, pick: null, picked: null, front: null, editing: null }));

/** The helpers' drawings and rules (fetched on first use, or as soon as a timer is running). */
export const todayTools = lazyModule(() => import('./TodayHelpers'));

export function openTool(tool: TodayTool): void {
  useTodayTools.setState({ open: tool });
  void todayTools.load();
}

export function closeTool(): void {
  useTodayTools.setState({ open: null });
}

let rounds = 0;

/** Show the pick card (a new round each time, so "Pick one for me" always starts fresh). */
export function startPick(): void {
  rounds += 1;
  useTodayTools.setState({ pick: rounds, picked: null });
  void todayTools.load();
}

export function endPick(): void {
  useTodayTools.setState({ pick: null, picked: null });
}

/** Home's Today sheet goes back to its resting place (the timer sheet shows the island above it on phones). */
export const TODAY_REST_EVENT = 'tc:today-rest';

/** A row's "2 / 5 / 10 min": start the timer (one at a time) and show it. */
export function startTimerFor(habitId: string, minutes: number): void {
  void todayTools.load().then((m) => {
    m?.startTimer(habitId, minutes);
    openTool({ kind: 'timer', habitId });
  });
}

export function editSteps(habitId: string | null): void {
  useTodayTools.setState({ editing: habitId });
  if (habitId) void todayTools.load();
}

/** Calm mode lives in settings (the calm scope's `settings.calm`); read optionally so this builds before it lands. */
type CalmBits = { calm?: { lowStim?: boolean; fewerSurprises?: boolean } };

/** Calm mode's low stimulation: fewer effects, softer and shorter sounds, reduced-motion style animation. */
export const useLowStim = () => useSettings((s) => (s as CalmBits).calm?.lowStim ?? false);
export const lowStimNow = () => (useSettings.getState() as CalmBits).calm?.lowStim ?? false;
/** Calm mode's fewer surprises: nothing opens by itself. */
export const fewerSurprisesNow = () => (useSettings.getState() as CalmBits).calm?.fewerSurprises ?? false;

// Dev-only QA (never in production builds): `__TC_FOCUS__.calm({ lowStim: true })` until the calm scope's settings land.
if (import.meta.env.DEV && typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).__TC_FOCUS__ = {
    calm: (c: { lowStim?: boolean; fewerSurprises?: boolean }) => {
      const s = useSettings.getState() as CalmBits;
      useSettings.setState({ calm: { lowStim: false, fewerSurprises: false, ...s.calm, ...c } } as never);
      return true;
    },
  };
}
