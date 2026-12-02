/**
 * Focus sessions: start / pause / resume / complete / end early / breaks.
 * Rewards go through `grant` with key `focus:<sessionId>`, so a session can
 * never pay twice, and `focusXp()` enforces per-session and daily caps.
 *
 * A session belongs to the moment it ended: a timer that ran out while Focus
 * wasn't open is dated when it ran out (start + time paused + its length), not
 * when Focus is next opened, and `settleFocus()` completes it at app start
 * (data audit 2026-11-30). A break never replaces a running focus session.
 */
import { gameEvents } from '@/game/core/events';
import { FOCUS_MIN_MINUTES_FOR_REWARD, focusXp, focusDew } from '@/game/rules/economy';
import { useStage } from '@/game/scene/stageStore';
import { sound } from '@/sound/soundEngine';
import { useFocus, type ActiveFocus, type FocusSession } from '@/stores/focusStore';
import { useProgress } from '@/stores/progressStore';
import { persistTogether } from '@/stores/safeStorage';
import { uid } from '@/utils/id';
import { grant, todayKey } from './progression';

export const FOCUS_PRESETS = [2, 5, 10, 25] as const;
export const MAX_FOCUS_MINUTES = 90;
export const MAX_BREAK_MINUTES = 30;

export function elapsedMs(a: ActiveFocus, now: number = Date.now()): number {
  const pausedNow = a.pausedAt !== null ? now - a.pausedAt : 0;
  return Math.max(0, Math.min(a.plannedMs, now - a.startedAt - a.pausedTotalMs - pausedNow));
}

export function remainingMs(a: ActiveFocus, now: number = Date.now()): number {
  return Math.max(0, a.plannedMs - elapsedMs(a, now));
}

/** When the timer runs out by itself: start + time paused + its length. A paused timer never runs out (null). */
export function naturalEnd(a: ActiveFocus): number | null {
  return a.pausedAt === null ? a.startedAt + a.pausedTotalMs + a.plannedMs : null;
}

/** The timer has run out (it isn't paused and its time is up). */
export function hasRunOut(a: ActiveFocus, now: number = Date.now()): boolean {
  const end = naturalEnd(a);
  return end !== null && now >= end;
}

/**
 * Start a focus session. A quick timer from Today passes `remember: false` (the Focus screen keeps its own last
 * length) and, in Calm mode, a softer start sound (`volume`).
 */
export function startFocus(
  task: string,
  minutes: number,
  now: number = Date.now(),
  { remember = true, volume = 1 }: { remember?: boolean; volume?: number } = {},
): ActiveFocus {
  const mins = Math.max(1, Math.min(MAX_FOCUS_MINUTES, Math.round(minutes)));
  const active: ActiveFocus = {
    id: uid('focus'),
    kind: 'focus',
    task: task.trim().slice(0, 120),
    plannedMs: mins * 60_000,
    startedAt: now,
    pausedAt: null,
    pausedTotalMs: 0,
  };
  useFocus.getState().setActive(active);
  if (remember) useFocus.getState().setPrefs({ lastMinutes: mins });
  sound.play('focus_start', { volume });
  gameEvents.emit('focus:started', { minutes: mins });
  useStage.getState().trigger('focus');
  return active;
}

/**
 * Start a break. Returns null — and changes nothing — while a focus session is still running: a break never throws
 * one away (data audit 2026-11-30: the Coach's "Start a 5-minute break" did). End it first with
 * `finishFocusEarly()` (its minutes count). A focus session whose time already ran out is credited first.
 */
export function startBreak(minutes: number, now: number = Date.now()): ActiveFocus | null {
  const current = useFocus.getState().active;
  if (current?.kind === 'focus') {
    if (!hasRunOut(current, now)) return null;
    settleFocus(now);
  }
  const mins = Math.max(1, Math.min(MAX_BREAK_MINUTES, Math.round(minutes)));
  const active: ActiveFocus = {
    id: uid('break'),
    kind: 'break',
    task: 'Break',
    plannedMs: mins * 60_000,
    startedAt: now,
    pausedAt: null,
    pausedTotalMs: 0,
  };
  useFocus.getState().setActive(active);
  sound.play('break_start');
  useStage.getState().trigger('yawn');
  return active;
}

export function pauseFocus(now: number = Date.now()): void {
  const a = useFocus.getState().active;
  if (!a || a.pausedAt !== null) return;
  useFocus.getState().setActive({ ...a, pausedAt: now });
  sound.play('ui_toggle_off');
}

export function resumeFocus(now: number = Date.now()): void {
  const a = useFocus.getState().active;
  if (!a || a.pausedAt === null) return;
  useFocus.getState().setActive({ ...a, pausedTotalMs: a.pausedTotalMs + (now - a.pausedAt), pausedAt: null });
  sound.play('ui_toggle_on');
}

/** Discard the active timer without recording anything. */
export function cancelFocus(): void {
  useFocus.getState().setActive(null);
  sound.play('ui_back_soft');
}

export function finishBreak(): void {
  const a = useFocus.getState().active;
  if (!a || a.kind !== 'break') return;
  useFocus.getState().setActive(null);
  sound.play('success_soft_chime');
  useStage.getState().trigger('wave');
}

/**
 * Complete (timer reached zero) or end early. Ending early still counts the
 * minutes actually focused — progress over perfection — once they pass the
 * minimum. Returns the recorded session, or null if nothing was recorded.
 *
 * A session whose time already ran out is dated when it ran out, whenever this
 * is called (an "early" end after that is simply a completed session).
 * `quiet` skips the sound and the companion's celebration (settling at start).
 */
export function completeFocus(
  { now = Date.now(), early = false, quiet = false }: { now?: number; early?: boolean; quiet?: boolean } = {},
): FocusSession | null {
  return persistTogether(() => {
    const store = useFocus.getState();
    const a = store.active;
    if (!a || a.kind !== 'focus') return null;
    const existing = store.sessions.find((s) => s.id === a.id);
    if (existing) {
      store.setActive(null);
      return existing;
    }
    const end = naturalEnd(a);
    const ranOut = end !== null && now >= end;
    const endedEarly = early && !ranOut;
    const endedAt = end !== null && ranOut ? end : now;
    const focused = endedEarly ? elapsedMs(a, now) : a.plannedMs;
    const focusedMinutes = Math.floor(focused / 60_000);
    const plannedMinutes = Math.round(a.plannedMs / 60_000);
    if (endedEarly && focusedMinutes < FOCUS_MIN_MINUTES_FOR_REWARD) {
      store.setActive(null);
      if (!quiet) sound.play('ui_back_soft');
      return null;
    }
    // The day it ended counts (caps, the Sunbeam ray, the day you showed up), not the day Focus was reopened.
    const dateKey = todayKey(new Date(endedAt));
    const progress = useProgress.getState();
    const already = progress.xpEarnedToday(dateKey, 'focus');
    const xp = focusXp(focusedMinutes, already);
    const dew = xp > 0 ? focusDew(focusedMinutes, progress.dewEarnedToday(dateKey, 'focus')) : 0;
    // Focus adds at most one ray to the day's Sunbeam, however many sessions you run.
    const focusRayToday = (progress.sunbeam[dateKey]?.keys ?? []).some((k) => k.startsWith('focus:'));
    if (xp > 0 || dew > 0) grant(`focus:${a.id}`, { xp, dew, reason: 'focus', dateKey, sunbeam: !focusRayToday });
    const session: FocusSession = {
      id: a.id,
      task: a.task,
      plannedMinutes,
      focusedMinutes,
      startedAt: new Date(a.startedAt).toISOString(),
      endedAt: new Date(endedAt).toISOString(),
      status: endedEarly ? 'ended-early' : 'completed',
      xp,
      dew,
      dateKey,
    };
    store.addSession(session);
    store.setActive(null);
    if (!quiet) sound.play('focus_complete');
    gameEvents.emit('focus:completed', { minutes: focusedMinutes, xp });
    if (!quiet) useStage.getState().trigger('celebrate');
    return session;
  });
}

/**
 * End the running focus session now and keep its minutes (the Coach's "take a break", the Focus screen's "I'm
 * done"): credited by the time actually focused, under the usual per-session and daily caps. Returns the recorded
 * session, or null when no focus session was running or it was too short to count (it ends either way).
 */
export function finishFocusEarly(now: number = Date.now()): FocusSession | null {
  return completeFocus({ now, early: true });
}

/**
 * A timer that ran out while Focus wasn't open (app start, back into view): a focus session is credited to the
 * moment it ended, quietly; a break that ended is simply over. Returns the recorded session, if any.
 */
export function settleFocus(now: number = Date.now()): FocusSession | null {
  const a = useFocus.getState().active;
  if (!a || !hasRunOut(a, now)) return null;
  if (a.kind === 'break') {
    useFocus.getState().setActive(null);
    return null;
  }
  return completeFocus({ now, quiet: true });
}

export function focusMinutesToday(dateKey: string = todayKey()): number {
  return useFocus
    .getState()
    .sessions.filter((s) => s.dateKey === dateKey)
    .reduce((sum, s) => sum + s.focusedMinutes, 0);
}

export function formatClock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
