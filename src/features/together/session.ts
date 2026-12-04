/**
 * "Do it together" (batch b7): the session's rules, pure (the saved record is stores/togetherStore.ts; the sheet, the
 * HUD's pill and the watcher are TogetherSheet.tsx and TogetherPill.tsx).
 *
 * A session starts the moment you ask: Mallow starts its small version of the task at once (no choice to make first).
 * Then, any time:
 * - **a gentle timer** (2, 5, 10 or 25 minutes) or "No timer, just company" (the start);
 * - the task's **steps** one at a time, if it has any (ticking the last one is "We did it");
 * - **We did it** (the task is checked off, with the normal tiny-step moment), **Just the tiny version** (its tiny
 *   version is checked off), or **Not now** (nothing changes; that is fine).
 *
 * Closing the sheet (Close, Escape, a tap beside it) keeps the session going, with a pill in the HUD, and coming back to
 * the app picks it up where it was (the time comes from the start time, like the quick timer). The timer's end never
 * ends the session: Mallow is still there until you choose. One session at a time: asking for another task shows the
 * running one, with "Switch to …".
 *
 * A session from another day, or running longer than SESSION_MAX_MS, is let go quietly (nothing is checked off). A
 * session whose task was checked off some other way, or deleted, simply ends.
 */
import type { TogetherSession, TogetherTimer } from '@/stores/togetherStore';
import type { DateKey } from '@/utils/time';

export const TOGETHER_MINUTES = [2, 5, 10, 25] as const;
/** The longest a session keeps going by itself (a forgotten one is let go quietly). */
export const SESSION_MAX_MS = 3 * 60 * 60_000;
/** A session that starts this far ahead of the clock (a clock set back by hand) is let go too. */
const FUTURE_MS = 5 * 60_000;
/**
 * Mallow's lines while you work: one when the session starts, then one after each of these gaps in turn (ms), about one
 * every 2–3 minutes. Rare on purpose: company, not chatter.
 */
export const LINE_GAPS_MS = [150_000, 130_000, 175_000, 140_000, 165_000, 125_000] as const;
/** Back in the app after at least this long away: one "still here" line (if a line is due anyway, it is that one). */
export const BACK_AFTER_MS = 60_000;

export function startSession(habitId: string, day: DateKey, now: number): TogetherSession {
  return { habitId, day, startedAt: now, timer: null };
}

/** Choose the gentle timer (it starts now), or none ("No timer, just company"). */
export function withTimer(s: TogetherSession, minutes: number | null, now: number): TogetherSession {
  return { ...s, timer: minutes && minutes > 0 ? { minutes, startedAt: now } : null };
}

export const timerEndsAt = (t: TogetherTimer) => t.startedAt + t.minutes * 60_000;

export type TogetherPhase =
  | { kind: 'none' }
  /** No timer, just company. */
  | { kind: 'company'; session: TogetherSession }
  | { kind: 'timing'; session: TogetherSession; timer: TogetherTimer; remaining: number; fraction: number }
  /** The timer has finished; the session goes on until you choose. */
  | { kind: 'timer-done'; session: TogetherSession; timer: TogetherTimer; endedAt: number };

/** Where a session is at `now`. */
export function phaseOf(s: TogetherSession | null, now: number): TogetherPhase {
  if (!s) return { kind: 'none' };
  if (!s.timer) return { kind: 'company', session: s };
  const endedAt = timerEndsAt(s.timer);
  const total = s.timer.minutes * 60_000;
  // (never more than its length: a view whose clock last ticked just before the timer started read "6 minutes left")
  const remaining = Math.min(total, endedAt - now);
  if (remaining > 0) return { kind: 'timing', session: s, timer: s.timer, remaining, fraction: remaining / total };
  return { kind: 'timer-done', session: s, timer: s.timer, endedAt };
}

/** Whole minutes left, rounded up (the last minute is "1"). */
export const minutesLeft = (ms: number) => Math.max(0, Math.ceil(ms / 60_000));

/** Let go quietly: it started on another day, has run longer than SESSION_MAX_MS, or starts in the future. */
export function isStale(s: TogetherSession, today: DateKey, now: number): boolean {
  return s.day !== today || now - s.startedAt > SESSION_MAX_MS || s.startedAt - now > FUTURE_MS;
}

/** Asking to do `habitId` together: start one, show the one running for it, or (another task's runs) offer a switch. */
export function askFor(current: TogetherSession | null, habitId: string): 'start' | 'same' | 'other' {
  if (!current) return 'start';
  return current.habitId === habitId ? 'same' : 'other';
}

export type TogetherEnd = 'done' | 'tiny' | 'not-now';

/** What each way to finish does to the task. */
export function endOutcome(how: TogetherEnd): { check: boolean; lowEnergy: boolean } {
  if (how === 'done') return { check: true, lowEnergy: false };
  if (how === 'tiny') return { check: true, lowEnergy: true };
  return { check: false, lowEnergy: false };
}

/** The two finishing choices, first to last: on a low-energy day the tiny version comes first. */
export function finishOrder(lowEnergy: boolean): readonly TogetherEnd[] {
  return lowEnergy ? ['tiny', 'done'] : ['done', 'tiny'];
}

/** When the next line is due: `said` lines so far (the start line is the first), the last one at `lastAt` (ms). */
export function nextLineAt(lastAt: number, said: number): number {
  return lastAt + LINE_GAPS_MS[Math.max(0, said - 1) % LINE_GAPS_MS.length]!;
}

/**
 * What the next line is about: its own task (while its clip plays) and the company lines take turns; with no clip
 * (reduced motion, the seed), only company lines.
 */
export function lineKind(said: number, mimicking: boolean): 'mimic' | 'company' {
  return mimicking && said % 2 === 0 ? 'mimic' : 'company';
}
