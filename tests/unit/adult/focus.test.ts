import { beforeEach, describe, expect, it } from 'vitest';
import { useFocus } from '@/stores/focusStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { gameEvents } from '@/game/core/events';
import {
  completeFocus,
  elapsedMs,
  pauseFocus,
  remainingMs,
  resumeFocus,
  startBreak,
  startFocus,
  finishBreak,
  formatClock,
} from '@/game/services/focusService';
import { FOCUS_DEW, FOCUS_DEW_DAILY_CAP, FOCUS_XP_DAILY_CAP, FOCUS_XP_SESSION_CAP, focusDew } from '@/game/rules/economy';

const T0 = Date.parse('2026-06-01T10:00:00Z');

beforeEach(() => {
  localStorage.clear();
  gameEvents.clear();
  useProgress.getState().reset();
  useFocus.setState({ active: null, sessions: [] });
  useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0 });
  useProgress.getState().hatch();
});

describe('focus timer (wall-clock)', () => {
  it('counts down from wall-clock time and excludes paused time', () => {
    startFocus('Write intro', 10, T0);
    pauseFocus(T0 + 60_000);
    let a = useFocus.getState().active!;
    expect(elapsedMs(a, T0 + 5 * 60_000)).toBe(60_000); // frozen while paused
    resumeFocus(T0 + 5 * 60_000);
    a = useFocus.getState().active!;
    expect(remainingMs(a, T0 + 6 * 60_000)).toBe(8 * 60_000);
  });

  it('formats a clock', () => {
    expect(formatClock(125_000)).toBe('02:05');
    expect(formatClock(0)).toBe('00:00');
  });
});

describe('focus rewards', () => {
  it('grants minute-based XP once per session (idempotent)', () => {
    startFocus('Deep work', 10, T0);
    const s = completeFocus({ now: T0 + 10 * 60_000 })!;
    expect(s.xp).toBe(10);
    expect(s.dew).toBe(2); // 10–24 minutes
    expect(useProgress.getState().xpTotal).toBe(10);
    // Completing again with no active session is a no-op.
    expect(completeFocus({ now: T0 + 11 * 60_000 })).toBeNull();
    expect(useProgress.getState().xpTotal).toBe(10);
    expect(useFocus.getState().sessions).toHaveLength(1);
  });

  it('caps XP per session and per day', () => {
    startFocus('Long', 60, T0);
    expect(completeFocus({ now: T0 + 60 * 60_000 })!.xp).toBe(FOCUS_XP_SESSION_CAP);
    startFocus('Long 2', 60, T0 + 61 * 60_000);
    expect(completeFocus({ now: T0 + 121 * 60_000 })!.xp).toBe(FOCUS_XP_DAILY_CAP - FOCUS_XP_SESSION_CAP);
    startFocus('Long 3', 25, T0 + 122 * 60_000);
    const third = completeFocus({ now: T0 + 147 * 60_000 })!;
    expect(third.xp).toBe(0);
    expect(third.dew).toBe(0);
    expect(useProgress.getState().xpEarnedToday('2026-06-01', 'focus')).toBe(FOCUS_XP_DAILY_CAP);
  });

  it('two-minute sessions can no longer farm Dewdrops or the Sunbeam (QW housekeeping)', () => {
    let t = T0;
    let dew = 0;
    for (let i = 0; i < 10; i += 1) {
      startFocus(`Tiny ${i}`, 2, t);
      dew += completeFocus({ now: t + 2 * 60_000 })!.dew;
      t += 3 * 60_000;
    }
    expect(dew).toBe(FOCUS_DEW_DAILY_CAP);
    const rays = (useProgress.getState().sunbeam['2026-06-01']?.keys ?? []).filter((k) => k.startsWith('focus:'));
    expect(rays).toHaveLength(1);
    expect(focusDew(30, 0)).toBe(FOCUS_DEW);
    expect(focusDew(1, 0)).toBe(0);
  });

  it('ending early still counts minutes focused past the minimum', () => {
    startFocus('Try', 25, T0);
    const s = completeFocus({ now: T0 + 7 * 60_000 + 30_000, early: true })!;
    expect(s.status).toBe('ended-early');
    expect(s.focusedMinutes).toBe(7);
    expect(s.xp).toBe(7);
  });

  it('ending very early records nothing and grants nothing', () => {
    startFocus('Oops', 25, T0);
    expect(completeFocus({ now: T0 + 30_000, early: true })).toBeNull();
    expect(useProgress.getState().xpTotal).toBe(0);
    expect(useFocus.getState().active).toBeNull();
  });

  it('breaks never grant rewards', () => {
    startBreak(5, T0);
    expect(useFocus.getState().active?.kind).toBe('break');
    expect(completeFocus({ now: T0 + 5 * 60_000 })).toBeNull();
    finishBreak();
    expect(useFocus.getState().active).toBeNull();
    expect(useProgress.getState().xpTotal).toBe(0);
  });

  it('emits focus events for the companion', () => {
    const seen: string[] = [];
    gameEvents.on('focus:started', () => seen.push('start'));
    gameEvents.on('focus:completed', (p) => seen.push(`done:${p.minutes}`));
    startFocus('x', 5, T0);
    completeFocus({ now: T0 + 5 * 60_000 });
    expect(seen).toEqual(['start', 'done:5']);
  });
});
