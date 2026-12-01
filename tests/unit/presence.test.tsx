/**
 * Data audit 2026-11-30 — "last active day" (bug 5), both directions:
 * - a daily user whose Home stays mounted (an installed app resumed every day) never sees "Welcome back" or
 *   "A fresh start?": doing something, the app coming back into view and a new day all keep the day current;
 * - a real return after a gap still gets its welcome, read from the day *before* the return — on a cold start, when
 *   the app is resumed with Home still mounted, and when the first thing done is a step on another screen.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WelcomeBack } from '@/features/home/WelcomeBack';
import { weekCardDecision } from '@/features/memories/recap';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useHabits } from '@/stores/habitStore';
import { useSettings } from '@/stores/settingsStore';
import { useMemories } from '@/stores/memoryStore';
import { gameEvents } from '@/game/core/events';
import { completeHabit } from '@/game/services/habitService';
import { installLifecycle } from '@/game/services/lifecycle';
import { touchActiveDay } from '@/game/services/presence';
import { todayKey } from '@/game/services/progression';

const DAY = 86_400_000;
const START = new Date('2026-12-01T09:00:00Z'); // Tue 1 Dec

let visible = true;
let off: (() => void) | null = null;
const setVisible = (v: boolean) => {
  visible = v;
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
};
const show = () =>
  render(
    <MemoryRouter>
      <WelcomeBack />
    </MemoryRouter>,
  );
const welcomeShown = () => !!screen.queryByRole('button', { name: 'Open' }) || !!screen.queryByRole('alertdialog');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(START);
  localStorage.clear();
  gameEvents.clear();
  visible = true;
  useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0 });
  useProgress.getState().reset();
  useProgress.getState().hatch();
  useHabits.getState().reset();
  useProfile.getState().reset();
  useProfile.setState({ onboarded: true, tutorialDone: true, petName: 'Mallow', lastActiveDay: '2026-12-01' });
  useMemories.getState().reset();
  for (const t of ['Water', 'Stretch', 'Read']) {
    useHabits.getState().addHabit({ title: t, emoji: '🌱', category: 'other', size: 'small', timeOfDay: 'anytime', schedule: { kind: 'daily' } });
  }
  document.documentElement.dataset.motion = 'reduced';
});
afterEach(() => {
  off?.();
  off = null;
  cleanup();
  vi.useRealTimers();
});

const lifecycle = () => (off = installLifecycle({ visible: () => visible, pathname: () => '/', tickMs: 60_000 }));

describe('a daily user never looks like a returning one', () => {
  it('Home kept mounted for a week, one step a day: no "Welcome back", no fresh start, today is the last active day', () => {
    lifecycle();
    show();
    for (let d = 0; d < 7; d += 1) {
      // Morning: the app comes back into view, a step is done, then it goes to the background again.
      setVisible(true);
      act(() => {
        completeHabit(useHabits.getState().habits[0]!.id);
      });
      expect(useProfile.getState().lastActiveDay).toBe(todayKey());
      expect(welcomeShown()).toBe(false);
      setVisible(false);
      act(() => {
        vi.setSystemTime(Date.now() + DAY);
      });
    }
    setVisible(true);
    // Home is opened again (another screen and back): still nothing to welcome back from.
    cleanup();
    show();
    act(() => vi.advanceTimersByTime(1500));
    expect(welcomeShown()).toBe(false);
    expect(useProfile.getState().lastActiveDay).toBe('2026-12-08');
    expect(useProgress.getState().dew).not.toBe(0); // steps paid…
    expect(useProfile.getState().welcomedOn).toBeNull(); // …but no welcome gift
  });

  it('the app left open on screen across midnight counts the new day too', () => {
    lifecycle();
    vi.setSystemTime(new Date('2026-12-01T23:59:30Z'));
    act(() => vi.advanceTimersByTime(60_000)); // a minute later it's Wednesday
    expect(useProfile.getState().lastActiveDay).toBe('2026-12-02');
  });

  it('a hidden tab never counts days by itself (a return after a gap is still a return)', () => {
    lifecycle();
    setVisible(false);
    act(() => vi.advanceTimersByTime(3 * DAY));
    expect(useProfile.getState().lastActiveDay).toBe('2026-12-01');
  });

  it('a check-in or a step yesterday-to-today moves the day; a clock or zone going backwards never does', () => {
    vi.setSystemTime(new Date('2026-12-02T10:00:00Z'));
    expect(touchActiveDay()).toBe(true);
    expect(useProfile.getState().lastActiveDay).toBe('2026-12-02');
    vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));
    expect(touchActiveDay()).toBe(false);
    expect(useProfile.getState().lastActiveDay).toBe('2026-12-02');
  });
});

describe('a real return after a gap still gets its welcome', () => {
  it('cold start after 3 days: the lifecycle leaves the day alone, Home reads it, the gift is waiting', () => {
    vi.setSystemTime(new Date(START.getTime() + 3 * DAY));
    lifecycle();
    expect(useProfile.getState().lastActiveDay).toBe('2026-12-01');
    // Week in bloom reads the same day at mount (before Welcome back answers): a gift card is up, so it waits.
    expect(
      weekCardDecision({ today: todayKey(), seenWeek: null, hatchDay: '2026-11-20', lastActiveDay: useProfile.getState().lastActiveDay, welcomedOn: null }),
    ).toBe('wait');
    show();
    act(() => vi.advanceTimersByTime(1500));
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(useProfile.getState().pressedFlowers).toEqual([{ id: 'forget-me-not', day: '2026-12-04' }]); // the gift you can see
    expect(useProfile.getState().lastActiveDay).toBe('2026-12-04');
  });

  it('resumed with Home still mounted after 16 days: the fresh start appears without a remount', () => {
    lifecycle();
    show();
    setVisible(false);
    act(() => {
      vi.setSystemTime(START.getTime() + 16 * DAY);
    });
    expect(welcomeShown()).toBe(false);
    setVisible(true);
    act(() => vi.advanceTimersByTime(1500));
    expect(screen.getByRole('alertdialog')).toBeTruthy();
    expect(useProfile.getState().lastActiveDay).toBe('2026-12-01'); // kept until it's answered
    fireEvent.click(screen.getByRole('button', { name: 'Keep my plan' }));
    expect(useProfile.getState().lastActiveDay).toBe('2026-12-17');
    expect(useProfile.getState().freshStartOn).toBe('2026-12-17');
  });

  it('resumed with Home still mounted after 9 days (a weekly rhythm): the hello and its gift, no fresh start', () => {
    lifecycle();
    show();
    setVisible(false);
    act(() => {
      vi.setSystemTime(START.getTime() + 9 * DAY);
    });
    setVisible(true);
    act(() => vi.advanceTimersByTime(1500));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(useProfile.getState().lastActiveDay).toBe('2026-12-10');
    expect(useProfile.getState().pressedFlowers).toHaveLength(1);
  });

  it('a step done on another screen first doesn’t swallow the welcome', () => {
    vi.setSystemTime(new Date(START.getTime() + 3 * DAY));
    lifecycle();
    completeHabit(useHabits.getState().habits[0]!.id);
    expect(useProfile.getState().lastActiveDay).toBe('2026-12-01');
    show();
    act(() => vi.advanceTimersByTime(1500));
    expect(screen.getByRole('button', { name: 'Open' })).toBeTruthy();
  });

  it('coming back into view twice in a row doesn’t start the welcome over', () => {
    lifecycle();
    show();
    setVisible(false);
    act(() => {
      vi.setSystemTime(START.getTime() + 3 * DAY);
    });
    setVisible(true);
    act(() => vi.advanceTimersByTime(1500));
    const card = screen.getByRole('button', { name: 'Open' });
    setVisible(false);
    setVisible(true);
    expect(screen.getByRole('button', { name: 'Open' })).toBe(card);
  });
});
