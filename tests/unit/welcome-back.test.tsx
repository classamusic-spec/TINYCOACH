/** QW3: a warm welcome back — a small fixed gift after a short break, a fresh start after a long one. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { WelcomeBack } from '@/features/home/WelcomeBack';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useHabits } from '@/stores/habitStore';
import { useSettings } from '@/stores/settingsStore';
import { gameEvents } from '@/game/core/events';
import { plannedSteps, sunbeamGoalToday, todayKey } from '@/game/services/progression';
import { WELCOME_GIFT_DEW } from '@/game/rules/economy';
import { addDays } from '@/utils/time';

beforeEach(() => {
  localStorage.clear();
  gameEvents.clear();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0 });
  useProgress.getState().reset();
  useProgress.getState().hatch();
  useHabits.getState().reset();
  useProfile.getState().reset();
  useProfile.setState({ onboarded: true, tutorialDone: true, petName: 'Mallow' });
  document.documentElement.dataset.motion = 'reduced';
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const show = () =>
  render(
    <MemoryRouter>
      <WelcomeBack />
    </MemoryRouter>,
  );

it('after a 3-day break: one small gift, then never twice in a week', () => {
  const today = todayKey();
  useProfile.setState({ lastActiveDay: addDays(today, -3) });
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Open' }));
  expect(useProgress.getState().dew).toBe(WELCOME_GIFT_DEW);
  expect(useProfile.getState().welcomedOn).toBe(today);
  expect(useProfile.getState().lastActiveDay).toBe(today);
  cleanup();
  // Another break two days later within the same week: a wave and a hello, but no second gift.
  useProfile.setState({ lastActiveDay: addDays(today, -2) });
  show();
  expect(screen.queryByRole('button', { name: 'Open' })).toBeNull();
});

it('yesterday counts as no break at all', () => {
  useProfile.setState({ lastActiveDay: addDays(todayKey(), -1) });
  show();
  expect(screen.queryByRole('button', { name: 'Open' })).toBeNull();
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

it('after a long break: a fresh start, and a gentle week makes one step fill the Sunbeam', () => {
  const today = todayKey();
  for (const t of ['Water', 'Stretch', 'Read']) {
    useHabits.getState().addHabit({ title: t, emoji: '🌱', category: 'other', size: 'small', timeOfDay: 'anytime', schedule: { kind: 'daily' } });
  }
  expect(sunbeamGoalToday(today)).toBe(3);
  useProfile.setState({ lastActiveDay: addDays(today, -12) });
  show();
  expect(screen.getByRole('alertdialog')).toBeTruthy();
  act(() => {
    fireEvent.click(screen.getByRole('button', { name: 'Start gentle this week' }));
  });
  expect(useProfile.getState().gentleUntil).toBe(addDays(today, 6));
  expect(plannedSteps(today)).toBe(1);
  expect(sunbeamGoalToday(today)).toBe(1);
  expect(useProgress.getState().dew).toBe(WELCOME_GIFT_DEW);
});
