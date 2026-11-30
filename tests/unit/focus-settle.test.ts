/**
 * Data audit 2026-11-30 — focus:
 * - a break never throws away a running focus session; `finishFocusEarly()` ends one and keeps its minutes (bug 6);
 * - a session that ran out while Focus wasn't open belongs to the moment it ended — its XP, its Sunbeam ray and its
 *   "day showed up" — and is credited at app start, not when Focus is next opened (bug 7).
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { useFocus } from '@/stores/focusStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { useProfile } from '@/stores/profileStore';
import { gameEvents } from '@/game/core/events';
import {
  completeFocus,
  finishFocusEarly,
  hasRunOut,
  naturalEnd,
  pauseFocus,
  resumeFocus,
  settleFocus,
  startBreak,
  startFocus,
} from '@/game/services/focusService';
import { installLifecycle } from '@/game/services/lifecycle';
import { FOCUS_XP_SESSION_CAP } from '@/game/rules/economy';

const MIN = 60_000;
const TUE_2350_NY = Date.parse('2026-12-02T04:50:00Z'); // Tue 1 Dec, 23:50 in New York
const FRI_0900_NY = Date.parse('2026-12-04T14:00:00Z');

beforeEach(() => {
  localStorage.clear();
  gameEvents.clear();
  useProgress.getState().reset();
  useFocus.setState({ active: null, sessions: [] });
  useSettings.getState().set({ timeZone: 'America/New_York', dayStartHour: 0 });
  useProfile.getState().reset();
  useProgress.getState().hatch();
});

describe('a break never throws away a running focus session (bug 6)', () => {
  it('startBreak refuses while focusing and changes nothing', () => {
    const t0 = Date.parse('2026-06-01T10:00:00Z');
    const focus = startFocus('Write the report', 25, t0);
    expect(startBreak(5, t0 + 12 * MIN)).toBeNull();
    expect(useFocus.getState().active).toEqual(focus);
    expect(useFocus.getState().sessions).toHaveLength(0);
  });

  it('finishFocusEarly keeps the minutes focused so far (under the usual caps), then the break can start', () => {
    const t0 = Date.parse('2026-06-01T10:00:00Z');
    startFocus('Write the report', 25, t0);
    const s = finishFocusEarly(t0 + 12 * MIN + 20_000)!;
    expect(s).toMatchObject({ status: 'ended-early', focusedMinutes: 12, xp: 12, plannedMinutes: 25 });
    expect(useProgress.getState().xpTotal).toBe(12);
    expect(useFocus.getState().active).toBeNull();
    expect(startBreak(5, t0 + 13 * MIN)?.kind).toBe('break');
  });

  it('a session too short to count ends without a reward; the caps still apply to long ones', () => {
    const t0 = Date.parse('2026-06-01T10:00:00Z');
    startFocus('Oops', 25, t0);
    expect(finishFocusEarly(t0 + 30_000)).toBeNull();
    expect(useFocus.getState().active).toBeNull();
    startFocus('Long', 90, t0 + MIN);
    expect(finishFocusEarly(t0 + 80 * MIN)!.xp).toBe(FOCUS_XP_SESSION_CAP);
  });

  it('a focus session that already ran out is credited before the break starts', () => {
    const t0 = Date.parse('2026-06-01T10:00:00Z');
    startFocus('Done already', 10, t0);
    expect(startBreak(5, t0 + 15 * MIN)?.kind).toBe('break');
    expect(useFocus.getState().sessions[0]).toMatchObject({ status: 'completed', focusedMinutes: 10, endedAt: new Date(t0 + 10 * MIN).toISOString() });
  });
});

describe('a session belongs to the moment it ended (bug 7)', () => {
  it('started Tue 23:50, Focus reopened Fri 09:00: dated Tuesday — its XP, ray and day showed up too', () => {
    startFocus('Late night', 5, TUE_2350_NY);
    const s = completeFocus({ now: FRI_0900_NY })!; // what the Focus screen does when opened on Friday
    expect(s).toMatchObject({ dateKey: '2026-12-01', status: 'completed', focusedMinutes: 5, endedAt: '2026-12-02T04:55:00.000Z' });
    const p = useProgress.getState();
    expect(p.awards[`focus:${s.id}`]!.dateKey).toBe('2026-12-01');
    expect(p.sunbeam['2026-12-01']?.keys).toContain(`focus:${s.id}`);
    expect(p.sunbeam['2026-12-04']).toBeUndefined();
    expect(p.showedUpDays).toEqual(['2026-12-01']);
  });

  it('time spent paused moves the end later; a paused timer never runs out', () => {
    startFocus('Paused', 10, TUE_2350_NY);
    pauseFocus(TUE_2350_NY + 2 * MIN);
    let a = useFocus.getState().active!;
    expect(naturalEnd(a)).toBeNull();
    expect(hasRunOut(a, FRI_0900_NY)).toBe(false);
    resumeFocus(TUE_2350_NY + 32 * MIN); // 30 minutes paused
    a = useFocus.getState().active!;
    expect(naturalEnd(a)).toBe(TUE_2350_NY + 40 * MIN);
    const s = settleFocus(FRI_0900_NY)!;
    expect(s.endedAt).toBe(new Date(TUE_2350_NY + 40 * MIN).toISOString());
    expect(s.dateKey).toBe('2026-12-02'); // 00:30 Wednesday in New York
  });

  it('app start credits a session that ran out while the app was closed (quietly), and clears an ended break', () => {
    startFocus('While away', 5, TUE_2350_NY);
    const off = installLifecycle({ now: () => new Date(FRI_0900_NY), pathname: () => '/', visible: () => true });
    off();
    expect(useFocus.getState().active).toBeNull();
    expect(useFocus.getState().sessions[0]).toMatchObject({ dateKey: '2026-12-01', status: 'completed' });
    startBreak(5, FRI_0900_NY);
    const off2 = installLifecycle({ now: () => new Date(FRI_0900_NY + 6 * MIN), pathname: () => '/', visible: () => true });
    off2();
    expect(useFocus.getState().active).toBeNull();
    expect(useFocus.getState().sessions).toHaveLength(1);
  });

  it('app start on the Focus screen leaves it to Focus (which shows its result card)', () => {
    startFocus('On screen', 5, TUE_2350_NY);
    const off = installLifecycle({ now: () => new Date(FRI_0900_NY), pathname: () => '/focus', visible: () => true });
    off();
    expect(useFocus.getState().active?.kind).toBe('focus');
  });

  it('a running session is left alone', () => {
    startFocus('Still going', 25, FRI_0900_NY);
    expect(settleFocus(FRI_0900_NY + 10 * MIN)).toBeNull();
    expect(useFocus.getState().active?.kind).toBe('focus');
  });
});
