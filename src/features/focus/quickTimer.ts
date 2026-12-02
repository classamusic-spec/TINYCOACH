/**
 * Quick timers from Today (focus batch): 2, 5 or 10 minutes on a task, as a tool and never a deadline.
 *
 * A quick timer is an ordinary focus session (focusService), so it counts like one: 2 minutes or more earn focus XP
 * and Dewdrops under the daily caps, and the day's first focus session adds a Sunbeam ray (and packs a bag). The
 * focus store remembers which habit it is for (`quick`), so it survives the app going to the background or a reload:
 * the time left is always worked out from the start time and the length (`remainingMs`).
 *
 * One timer at a time: while any timer runs, starting another shows the running one instead.
 * When it ends: "Add 2 minutes" (a new short session for the same task), "Done" (the task is checked off) or "Stop".
 * Nothing about it is ever a failure.
 */
import { completeFocus, hasRunOut, remainingMs, startFocus } from '@/game/services/focusService';
import { useFocus, type ActiveFocus, type FocusData, type QuickTimer } from '@/stores/focusStore';
import { useHabits } from '@/stores/habitStore';

export const QUICK_MINUTES = [2, 5, 10] as const;
/** "Add 2 minutes" when a timer ends. */
export const ADD_MINUTES = 2;
/** The heads-up comes this long before the end (only on timers longer than it). */
export const HEADS_UP_MS = 60_000;

export type QuickPhase =
  | { kind: 'none' }
  /** A timer runs that isn't a Today quick timer (the Focus screen's, or a break). */
  | { kind: 'other'; active: ActiveFocus }
  | { kind: 'running'; quick: QuickTimer; active: ActiveFocus; remaining: number; headsUp: boolean }
  | { kind: 'ended'; quick: QuickTimer };

/**
 * Where the quick timer is, at `now`. A session that has run out is still "running" (with nothing left) until it is
 * settled (`settleQuick`); a quick timer whose session is over and recorded has "ended". One that was discarded (a
 * cancel on the Focus screen, or ended before it counted) is over without an end to answer: `none`.
 */
export function quickPhase(f: Pick<FocusData, 'active' | 'sessions' | 'quick'>, now: number): QuickPhase {
  const q = f.quick;
  const a = f.active;
  if (q && a && a.id === q.sessionId) {
    const remaining = remainingMs(a, now);
    return { kind: 'running', quick: q, active: a, remaining, headsUp: headsUpDue(a, now) };
  }
  if (q && f.sessions.some((s) => s.id === q.sessionId)) return { kind: 'ended', quick: q };
  if (a) return { kind: 'other', active: a };
  return { kind: 'none' };
}

/** In the last minute of a timer longer than a minute (and not paused). */
export function headsUpDue(a: ActiveFocus, now: number): boolean {
  if (a.kind !== 'focus' || a.pausedAt !== null || a.plannedMs <= HEADS_UP_MS) return false;
  const left = remainingMs(a, now);
  return left > 0 && left <= HEADS_UP_MS;
}

/** Whole minutes left, rounded up (2:00 and 1:01 are "2", the last minute is "1"). */
export const minutesLeft = (ms: number) => Math.max(0, Math.ceil(ms / 60_000));

/** What fraction of the time is left (1 → 0). */
export const fractionLeft = (a: ActiveFocus, now: number) => (a.plannedMs > 0 ? remainingMs(a, now) / a.plannedMs : 0);

export type StartResult = { status: 'started'; active: ActiveFocus } | { status: 'busy' } | { status: 'missing' };

/** Start a quick timer for a habit, unless a timer already runs (one at a time). */
export function startQuickTimer(habitId: string, minutes: number, { now = Date.now(), volume = 1 }: { now?: number; volume?: number } = {}): StartResult {
  const f = useFocus.getState();
  if (f.active) return { status: 'busy' };
  const habit = useHabits.getState().habits.find((h) => h.id === habitId);
  if (!habit) return { status: 'missing' };
  const active = startFocus(habit.title, minutes, now, { remember: false, volume });
  useFocus.getState().setQuick({ habitId, sessionId: active.id, minutes: Math.round(active.plannedMs / 60_000) });
  return { status: 'started', active };
}

/**
 * A quick timer whose time is up is recorded now, dated when it ran out (quietly: the caller plays its own soft chime).
 * Returns true when this call ended it.
 */
export function settleQuick(now: number = Date.now()): boolean {
  const { quick, active } = useFocus.getState();
  if (!quick || !active || active.id !== quick.sessionId || !hasRunOut(active, now)) return false;
  return completeFocus({ now, quiet: true }) !== null;
}

/** "Add 2 minutes": the ended timer goes on as a new short session for the same task. */
export function addMinutes(minutes: number = ADD_MINUTES, { now = Date.now(), volume = 1 }: { now?: number; volume?: number } = {}): StartResult {
  const { quick, active } = useFocus.getState();
  if (!quick) return { status: 'missing' };
  if (active) {
    if (active.id !== quick.sessionId || !hasRunOut(active, now)) return { status: 'busy' };
    completeFocus({ now, quiet: true });
  }
  const res = startQuickTimer(quick.habitId, minutes, { now, volume });
  if (res.status !== 'started') useFocus.getState().setQuick(null);
  return res;
}

/**
 * End the quick timer: its minutes count if there were enough (an early end keeps what was focused), and the answer
 * is cleared. Returns the habit it was for, so "Done" can check it off.
 */
export function finishQuick({ now = Date.now() }: { now?: number } = {}): string | null {
  const { quick, active } = useFocus.getState();
  if (!quick) return null;
  if (active && active.id === quick.sessionId) completeFocus({ now, early: true, quiet: true });
  useFocus.getState().setQuick(null);
  return quick.habitId;
}

/** A quick timer that points at nothing any more (its habit deleted, or its session discarded) is let go. */
export function tidyQuick(now: number = Date.now()): void {
  const f = useFocus.getState();
  if (!f.quick) return;
  const habit = useHabits.getState().habits.some((h) => h.id === f.quick!.habitId);
  if (!habit && f.active?.id !== f.quick.sessionId) f.setQuick(null);
  else if (quickPhase(f, now).kind === 'none' || quickPhase(f, now).kind === 'other') f.setQuick(null);
}
