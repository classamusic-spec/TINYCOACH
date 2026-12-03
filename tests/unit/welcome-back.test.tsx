/**
 * QW3 + moments (2026-12-01): a warm welcome back. A gift you can see (a pressed flower, at most once a week) after a
 * short break; a weekly rhythm (7–13 days) gets the same hello and gift, never "A fresh start?"; after 14+ days a fresh
 * start, at most once every 30 days.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { WelcomeBack } from '@/features/home/WelcomeBack';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useHabits } from '@/stores/habitStore';
import { useSettings } from '@/stores/settingsStore';
import { gameEvents } from '@/game/core/events';
import { plannedSteps, sunbeamGoalToday, todayKey } from '@/game/services/progression';
import { PRESSED_FLOWERS } from '@/game/rules/pressedFlowers';
import { addDays } from '@/utils/time';
// moment batch: one celebration at a time — a later visit starts after the first one's calm gap
import { __resetSequence as laterVisit } from '@/features/home/moments/sequence';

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
/** The opened gift is drawn by a lazy module (FlowerGift.tsx): let it land. */
const flowerLoaded = () =>
  act(async () => {
    await import('@/features/home/FlowerGift');
    for (let i = 0; i < 5; i += 1) await Promise.resolve();
  });

it('after a 3-day break: a pressed flower you can see, then never twice in a week', async () => {
  const today = todayKey();
  const dew = useProgress.getState().dew;
  useProfile.setState({ lastActiveDay: addDays(today, -3) });
  show();
  expect(screen.getByRole('status').textContent).toMatch(/Mallow pressed a flower for you/);
  await flowerLoaded();
  fireEvent.click(screen.getByRole('button', { name: 'Open' }));
  expect(useProfile.getState().pressedFlowers).toEqual([{ id: 'forget-me-not', day: today }]);
  expect(screen.getByTestId('welcome-flower').textContent).toMatch(/A pressed forget-me-not.*Kept in your Island journal/);
  expect(useProgress.getState().dew).toBe(dew); // no currency: the gift is the flower
  expect(useProfile.getState().welcomedOn).toBe(today);
  expect(useProfile.getState().lastActiveDay).toBe(today);
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByTestId('welcome-flower')).toBeNull();
  cleanup();
  // Another break two days later within the same week: a wave and a hello, but no second gift.
  useProfile.setState({ lastActiveDay: addDays(today, -2) });
  show();
  expect(screen.queryByRole('button', { name: 'Open' })).toBeNull();
  expect(useProfile.getState().pressedFlowers).toHaveLength(1);
});

it('yesterday counts as no break at all', () => {
  useProfile.setState({ lastActiveDay: addDays(todayKey(), -1) });
  show();
  expect(screen.queryByRole('button', { name: 'Open' })).toBeNull();
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

it('a 9-day break is a weekly rhythm: the hello and the flower, never "A fresh start?"', () => {
  const today = todayKey();
  useProfile.setState({ lastActiveDay: addDays(today, -9) });
  show();
  expect(screen.queryByRole('alertdialog')).toBeNull();
  expect(useProfile.getState().lastActiveDay).toBe(addDays(today, -9)); // kept until the gift is opened
  fireEvent.click(screen.getByRole('button', { name: 'Open' }));
  expect(useProfile.getState().pressedFlowers).toHaveLength(1);
  expect(useProfile.getState().freshStartOn).toBeNull();
  expect(useProfile.getState().lastActiveDay).toBe(today);
});

it('after a long break: a fresh start with the flower, and a gentle week makes one step fill the Sunbeam', () => {
  const today = todayKey();
  for (const t of ['Water', 'Stretch', 'Read']) {
    useHabits.getState().addHabit({ title: t, emoji: '🌱', category: 'other', size: 'small', timeOfDay: 'anytime', schedule: { kind: 'daily' } });
  }
  expect(sunbeamGoalToday(today)).toBe(3);
  useProfile.setState({ lastActiveDay: addDays(today, -20) });
  show();
  const dialog = screen.getByRole('alertdialog');
  expect(dialog.textContent).toMatch(/pressed a flower for your book/);
  expect(dialog.textContent).not.toMatch(/days|week ago|missed|while/i);
  act(() => {
    fireEvent.click(screen.getByRole('button', { name: 'Start gentle this week' }));
  });
  expect(useProfile.getState().gentleUntil).toBe(addDays(today, 6));
  expect(plannedSteps(today)).toBe(1);
  expect(sunbeamGoalToday(today)).toBe(1);
  expect(useProfile.getState().pressedFlowers).toEqual([{ id: 'forget-me-not', day: today }]);
  expect(useProfile.getState().freshStartOn).toBe(today);
});

it('a fresh start comes at most once in 30 days; another long break gets the gentle path', () => {
  const today = todayKey();
  useProfile.setState({ lastActiveDay: addDays(today, -15), freshStartOn: addDays(today, -16) }); // asked 16 days ago
  show();
  expect(screen.queryByRole('alertdialog')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Open' }));
  expect(useProfile.getState().freshStartOn).toBe(addDays(today, -16));
  cleanup();
  laterVisit();
  // 30 days after the last one, a long break may ask again.
  useProfile.setState({ lastActiveDay: addDays(today, -15), freshStartOn: addDays(today, -30), welcomedOn: addDays(today, -31) });
  show();
  expect(screen.getByRole('alertdialog', { name: /A fresh start/ })).toBeTruthy();
});

it('one flower per gift, in a fixed order, never more for a longer break', () => {
  const today = todayKey();
  useProfile.setState({ lastActiveDay: addDays(today, -60) });
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Keep my plan' }));
  expect(useProfile.getState().pressedFlowers.map((f) => f.id)).toEqual([PRESSED_FLOWERS[0]]);
  // the same day again presses nothing new
  expect(useProfile.getState().pressFlower(today)).toBe(PRESSED_FLOWERS[0]);
  expect(useProfile.getState().pressedFlowers).toHaveLength(1);
  expect(useProfile.getState().pressFlower(addDays(today, 8))).toBe(PRESSED_FLOWERS[1]);
});
