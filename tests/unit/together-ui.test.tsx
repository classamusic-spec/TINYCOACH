/**
 * b7 together, on screen: "Do it together" from a Today row (first among the row's helpers), from Simplified mode and
 * from the pick card; the session's sheet (what Mallow is doing, the gentle timer, the steps one at a time, We did it /
 * Just the tiny version / Not now, the tiny version first on a low-energy day); closing it (Close or Escape) keeps the
 * session going with a pill in the HUD, which brings the sheet back; one session at a time ("Switch to …").
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { TodayPanel } from '@/features/home/TodayPanel';
import { SimplifiedToday } from '@/features/home/SimplifiedToday';
import { TimerPillSlot, TodayToolsHost } from '@/features/focus/TodaySlots';
import { todayExtras, todayTools, useTodayTools } from '@/features/focus/todayTools';
import { startPick } from '@/features/focus/toolActions';
import { completionKey, useHabits, type HabitInput } from '@/stores/habitStore';
import { useProgress } from '@/stores/progressStore';
import { useProfile } from '@/stores/profileStore';
import { useSettings } from '@/stores/settingsStore';
import { useFocus } from '@/stores/focusStore';
import { useTogether } from '@/stores/togetherStore';
import { useEnergy } from '@/stores/energyStore';
import { usePet } from '@/stores/petStore';
import { useStage } from '@/game/scene/stageStore';
import { gameEvents } from '@/game/core/events';
import { useToasts, __resetLayers } from '@/design-system';
import { __resetTogether } from '@/features/together/actions';

const DAY = '2026-12-03';
const T0 = Date.parse(`${DAY}T10:00:00Z`);

beforeAll(() => {
  (Element.prototype as unknown as { scrollTo: () => void }).scrollTo = () => {};
  (Element.prototype as unknown as { scrollIntoView: () => void }).scrollIntoView = () => {};
  // (jsdom has no Web Animations: the check's little burst uses them with full motion)
  (Element.prototype as unknown as { animate: () => unknown }).animate = () => ({ onfinish: null, cancel: () => {}, finished: Promise.resolve() });
});
beforeEach(async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(T0);
  localStorage.clear();
  gameEvents.clear();
  __resetLayers();
  __resetTogether();
  useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0, motion: 'full', experience: 'standard' });
  useSettings.setState({ calm: undefined } as never);
  useProgress.getState().reset();
  useProgress.getState().hatch();
  useHabits.getState().reset();
  useProfile.getState().reset();
  useProfile.setState({ onboarded: true, tutorialDone: true, petName: 'Mallow' });
  usePet.setState({ asleep: false, wokeAt: 0 });
  useFocus.setState({ active: null, sessions: [], quick: undefined, headsUp: undefined });
  useTogether.setState({ session: null });
  useEnergy.setState({ days: {} });
  useTodayTools.setState({ open: null, pick: null, picked: null, front: null, editing: null });
  useToasts.getState().clear();
  useStage.setState({ view: 'home', cinematic: null });
  document.documentElement.dataset.motion = 'full';
  await todayExtras.load();
  await todayTools.load();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const add = (title: string, extra: Partial<HabitInput> = {}) =>
  useHabits.getState().addHabit({ title, emoji: '🌱', category: 'household', size: 'small', timeOfDay: 'morning', schedule: { kind: 'daily' }, ...extra });

const day = () => {
  add('Drink water', { category: 'hydration', size: 'tiny', lowEnergy: 'Take one sip' });
  add('Make the bed', { lowEnergy: 'Straighten the pillow' });
  add('Empty the dishwasher', { steps: ['Open the dishwasher', 'Put the cups away', 'Put the plates away'] });
};

const home = (ui: React.ReactNode) =>
  render(
    <MemoryRouter>
      <TimerPillSlot />
      {ui}
      <TodayToolsHost where="home" />
    </MemoryRouter>,
  );

async function together(title: string) {
  fireEvent.click(screen.getAllByRole('button', { name: new RegExp(`^${title} — show options`) })[0]!);
  fireEvent.click(await screen.findByRole('button', { name: `Do it together: ${title}` }));
  return screen.findByRole('dialog', { name: `Doing ${title} together` });
}

const done = (title: string) => {
  const h = useHabits.getState().habits.find((x) => x.title === title)!;
  return useHabits.getState().completions[completionKey(h.id, DAY)];
};

describe('"Do it together" from a Today row', () => {
  it('is the first of an open row’s helpers, before its steps and the timer', async () => {
    day();
    home(<TodayPanel />);
    fireEvent.click(screen.getAllByRole('button', { name: /^Make the bed — show options/ })[0]!);
    const first = await screen.findByRole('button', { name: 'Do it together: Make the bed' });
    const steps = screen.getByRole('button', { name: 'Add steps to Make the bed' });
    expect(first.compareDocumentPosition(steps) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(first).toHaveTextContent('Do it together');
  });

  it('starts at once: the sheet says what Mallow is doing, with “Just company” chosen and three ways to finish', async () => {
    day();
    home(<TodayPanel />);
    const sheet = await together('Drink water');
    expect(useTogether.getState().session).toMatchObject({ day: DAY, timer: null });
    expect(useTogether.getState().session!.startedAt - T0).toBeLessThan(5_000);
    expect(sheet).toHaveTextContent('Doing it together');
    expect(sheet).toHaveTextContent('Mallow is sipping dew from a little cup.');
    expect(within(sheet).getByRole('button', { name: 'No timer, just company' })).toHaveAttribute('aria-pressed', 'true');
    for (const m of [2, 5, 10, 25]) expect(within(sheet).getByRole('button', { name: `A ${m}-minute timer` })).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: 'We did it: check off Drink water' })).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: 'Just the tiny version: Take one sip' })).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: 'Not now: stop doing it together' })).toBeInTheDocument();
  });

  it('under reduced motion Mallow keeps you company (no clip, so the sheet doesn’t claim one)', async () => {
    useSettings.getState().set({ motion: 'reduced' });
    day();
    home(<TodayPanel />);
    const sheet = await together('Make the bed');
    expect(sheet).toHaveTextContent('Mallow is keeping you company.');
  });

  it('a gentle timer counts down, can be stopped, and its end leaves the session going', async () => {
    day();
    home(<TodayPanel />);
    const sheet = await together('Make the bed');
    fireEvent.click(within(sheet).getByRole('button', { name: 'A 5-minute timer' }));
    expect(within(sheet).getByRole('timer')).toHaveAccessibleName('5 minutes left');
    await act(async () => void vi.advanceTimersByTime(61_000));
    expect(within(sheet).getByRole('timer')).toHaveAccessibleName('4 minutes left');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Stop the timer' }));
    expect(within(sheet).getByRole('button', { name: 'No timer, just company' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(within(sheet).getByRole('button', { name: 'A 2-minute timer' }));
    await act(async () => void vi.advanceTimersByTime(125_000));
    expect(sheet).toHaveTextContent('The timer is done. Mallow is still here.');
    expect(useTogether.getState().session).not.toBeNull();
  });

  it('Close and Escape only close the sheet: the session goes on, with a pill in the HUD that brings it back', async () => {
    day();
    home(<TodayPanel />);
    const sheet = await together('Make the bed');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Close. Mallow keeps you company' }));
    expect(useTodayTools.getState().open).toBeNull();
    expect(useTogether.getState().session).not.toBeNull();
    const pill = await screen.findByRole('button', { name: 'Doing Make the bed together with Mallow. Open' });
    fireEvent.click(pill);
    expect(useTodayTools.getState().open).toEqual({ kind: 'together', habitId: null });
    expect(await screen.findByRole('dialog', { name: 'Doing Make the bed together' })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useTodayTools.getState().open).toBeNull();
    expect(useTogether.getState().session).not.toBeNull();
    // the pill counts down with the gentle timer
    act(() => useTogether.getState().setSession({ ...useTogether.getState().session!, timer: { minutes: 10, startedAt: Date.now() } }));
    expect(await screen.findByRole('button', { name: 'Doing Make the bed together with Mallow: 10 minutes left. Open' })).toHaveTextContent('Together · 10 min');
  });

  it('“We did it” checks the task off (the full version) and ends the session', async () => {
    day();
    home(<TodayPanel />);
    const sheet = await together('Drink water');
    fireEvent.click(within(sheet).getByRole('button', { name: 'We did it: check off Drink water' }));
    expect(done('Drink water')).toMatchObject({ lowEnergy: false });
    expect(useTogether.getState().session).toBeNull();
    expect(useTodayTools.getState().open).toBeNull();
    expect(screen.queryByRole('button', { name: /together with Mallow/ })).toBeNull();
  });

  it('“Just the tiny version” checks off its tiny version; “Not now” changes nothing', async () => {
    day();
    home(<TodayPanel />);
    let sheet = await together('Drink water');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Just the tiny version: Take one sip' }));
    expect(done('Drink water')).toMatchObject({ lowEnergy: true });
    await act(async () => void vi.advanceTimersByTime(600));
    sheet = await together('Make the bed');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Not now: stop doing it together' }));
    expect(done('Make the bed')).toBeUndefined();
    expect(useTogether.getState().session).toBeNull();
  });

  it('on a low-energy day the tiny version comes first', async () => {
    useEnergy.getState().setEnergy(DAY, 'low');
    day();
    home(<TodayPanel />);
    // (b7 energy: on a low day the row is the tiny version, so it opens by that name; the session still names the habit)
    fireEvent.click(screen.getAllByRole('button', { name: /^Straighten the pillow, the tiny version of Make the bed — show options/ })[0]!);
    fireEvent.click(await screen.findByRole('button', { name: 'Do it together: Make the bed' }));
    const sheet = await screen.findByRole('dialog', { name: 'Doing Make the bed together' });
    const tiny = within(sheet).getByRole('button', { name: 'Just the tiny version: Straighten the pillow' });
    const full = within(sheet).getByRole('button', { name: 'We did it: check off Make the bed' });
    expect(tiny.compareDocumentPosition(full) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows the task’s steps one at a time; the last one is “We did it”', async () => {
    day();
    home(<TodayPanel />);
    const sheet = await together('Empty the dishwasher');
    expect(sheet).toHaveTextContent('First · step 1 of 3');
    expect(sheet).toHaveTextContent('Open the dishwasher');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Done, next step' }));
    expect(sheet).toHaveTextContent('Put the cups away');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Done, next step' }));
    expect(sheet).toHaveTextContent('Last · step 3 of 3');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Done, that was the last step' }));
    expect(done('Empty the dishwasher')).toMatchObject({ lowEnergy: false });
    expect(useTogether.getState().session).toBeNull();
  });

  it('one at a time: another task shows the running session, with “Switch to …”', async () => {
    day();
    home(<TodayPanel />);
    const first = await together('Drink water');
    fireEvent.click(within(first).getByRole('button', { name: 'Close. Mallow keeps you company' }));
    await act(async () => void vi.advanceTimersByTime(600));
    fireEvent.click(screen.getAllByRole('button', { name: /^Make the bed — show options/ })[0]!);
    fireEvent.click(await screen.findByRole('button', { name: 'Do it together: Make the bed' }));
    const sheet = await screen.findByRole('dialog', { name: 'Doing Drink water together' });
    expect(useTogether.getState().session?.habitId).toBe(useHabits.getState().habits.find((h) => h.title === 'Drink water')!.id);
    expect(sheet).toHaveTextContent('One at a time. This one is still going.');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Switch to Make the bed' }));
    expect(await screen.findByRole('dialog', { name: 'Doing Make the bed together' })).toBeInTheDocument();
    expect(done('Drink water')).toBeUndefined();
  });
});

describe('"Do it together" from the pick card and Simplified mode', () => {
  it('the pick card’s Start offers it too', async () => {
    useSettings.getState().set({ motion: 'reduced' });
    day();
    home(<TodayPanel />);
    act(() => startPick());
    const card = await screen.findByRole('region', { name: 'Picked for you' });
    const btn = within(card).getByRole('button', { name: /^Do it together: / });
    const title = btn.getAttribute('aria-label')!.replace('Do it together: ', '');
    fireEvent.click(btn);
    expect(await screen.findByRole('dialog', { name: `Doing ${title} together` })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Picked for you' })).toBeNull();
  });

  it('Simplified mode offers it under its one card', async () => {
    day();
    home(<SimplifiedToday />);
    fireEvent.click(await screen.findByRole('button', { name: 'Do it together: Drink water' }));
    expect(await screen.findByRole('dialog', { name: 'Doing Drink water together' })).toBeInTheDocument();
  });
});
