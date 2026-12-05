/**
 * b9 routine, "One at a time": which routine's run is open (in memory only: closing keeps every check, and a run never
 * reopens by itself) and the lazy chunk that draws it (RoutineRunSheet.tsx, fetched on first use). It rides in Today's
 * small extras chunk (features/focus/TodayExtras.tsx, fetched with Home), with the way in and the host; the rules are
 * rules.ts and wait in the sheet's chunk.
 */
import { create } from 'zustand';
import { lazyModule } from '@/design-system/stickers/lazyModule';
import { focusQuietly } from '@/design-system/focus';
import type { TimeOfDay } from '@/stores/habitStore';

export interface RoutineRun {
  part: TimeOfDay;
  /** Tasks moved "Later" in this run, in the order they were moved (they wait at its end). */
  later: string[];
  /** When it opened: each opening is a new run (no "Later" carried over; Mallow's first line once). */
  startedAt: number;
}

export const useRoutineRun = create<{ run: RoutineRun | null }>(() => ({ run: null }));

/** The way in shows on a routine's header while this many of its tasks are not done today, or more. */
export const OFFER_FROM = 2;
export const canOffer = (notDone: number) => notDone >= OFFER_FROM;

/** The run's sheet (its own chunk, fetched when a run opens). */
export const routineSheet = lazyModule(() => import('./RoutineRunSheet'));

/** What had focus when the run opened (the routine's "One at a time"): focus goes back there when it closes. */
let opener: HTMLElement | null = null;

/**
 * Open a run through a part's routine, at the first task not done in its own order. `from`: what opened it (a tap
 * doesn't focus a button everywhere: Safari), else what has focus.
 */
export function openRoutine(part: TimeOfDay, from?: HTMLElement | null): void {
  opener = from ?? (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement ? document.activeElement : null);
  useRoutineRun.setState({ run: { part, later: [], startedAt: Date.now() } });
  void routineSheet.load();
}

/** Close the run: every check stays; a "Later" ends with the run. */
export function closeRoutine(): void {
  if (useRoutineRun.getState().run) useRoutineRun.setState({ run: null });
}

/** Focus goes back to what opened the run, if it is still on the page and reachable (the sheet calls it as it closes). */
export function returnFocus(): void {
  const el = opener;
  opener = null;
  if (el && el.isConnected && !el.closest('[inert]')) focusQuietly(el);
}
