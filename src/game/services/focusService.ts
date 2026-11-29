/**
 * Focus sessions: start / pause / resume / complete / end early / breaks.
 * Rewards go through `grant` with key `focus:<sessionId>`, so a session can
 * never pay twice, and `focusXp()` enforces per-session and daily caps.
 */
import { gameEvents } from '@/game/core/events';
import { FOCUS_MIN_MINUTES_FOR_REWARD, focusXp, focusDew } from '@/game/rules/economy';
import { useStage } from '@/game/scene/stageStore';
import { sound } from '@/sound/soundEngine';
import { useFocus, type ActiveFocus, type FocusSession } from '@/stores/focusStore';
import { useProgress } from '@/stores/progressStore';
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

export function startFocus(task: string, minutes: number, now: number = Date.now()): ActiveFocus {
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
  useFocus.getState().setPrefs({ lastMinutes: mins });
  sound.play('focus_start');
  gameEvents.emit('focus:started', { minutes: mins });
  useStage.getState().trigger('focus');
  return active;
}

export function startBreak(minutes: number, now: number = Date.now()): ActiveFocus {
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
 */
export function completeFocus(
  { now = Date.now(), early = false }: { now?: number; early?: boolean } = {},
): FocusSession | null {
  const store = useFocus.getState();
  const a = store.active;
  if (!a || a.kind !== 'focus') return null;
  const existing = store.sessions.find((s) => s.id === a.id);
  if (existing) {
    store.setActive(null);
    return existing;
  }
  const focused = early ? elapsedMs(a, now) : a.plannedMs;
  const focusedMinutes = Math.floor(focused / 60_000);
  const plannedMinutes = Math.round(a.plannedMs / 60_000);
  if (early && focusedMinutes < FOCUS_MIN_MINUTES_FOR_REWARD) {
    store.setActive(null);
    sound.play('ui_back_soft');
    return null;
  }
  const dateKey = todayKey(new Date(now));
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
    endedAt: new Date(now).toISOString(),
    status: early ? 'ended-early' : 'completed',
    xp,
    dew,
    dateKey,
  };
  store.addSession(session);
  store.setActive(null);
  sound.play('focus_complete');
  gameEvents.emit('focus:completed', { minutes: focusedMinutes, xp });
  useStage.getState().trigger('celebrate');
  return session;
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
