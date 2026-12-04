/**
 * Batch b7 (energy), on screen: how Today looks on a low day and what the answer does.
 * - Low: each task's tiny version is the task in the rows, the suggestion card, the peek and Simplified mode, with the
 *   full version a tap away; checking it saves `lowEnergy: true`, the full version saves `false`. A task without a tiny
 *   version stays as it is. Okay and Good days look as usual.
 * - Today's chip: hidden on the first day, "How’s your energy?" before an answer, "Energy: low" after; it opens the card,
 *   and an answer is saved at once, with Mallow's line as the card leaves.
 * - Good: one gentle offer, once a day (a bonus quest, only while the bonus quests are shown and kept).
 * - The mood journal shows the day's energy as a plain fact.
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { __resetLayers, useToasts } from '@/design-system';
import { TodayPanel } from '@/features/home/TodayPanel';
import { SimplifiedToday } from '@/features/home/SimplifiedToday';
import { HabitRow } from '@/features/home/HabitRow';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { ENERGY_LINES } from '@/features/home/lines/energy';
import { __resetDisclosure } from '@/features/disclosure/unlocks';
import { todayExtras } from '@/features/focus/todayTools';
import { gameEvents } from '@/game/core/events';
import { questKey } from '@/game/rules/quests';
import { useStage } from '@/game/scene/stageStore';
import { useEnergy } from '@/stores/energyStore';
import { completionKey, useHabits, type HabitInput } from '@/stores/habitStore';
import { useMood } from '@/stores/moodStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useQuests } from '@/stores/questStore';
import { useSettings } from '@/stores/settingsStore';

// motion runs exit animations on jsdom's own frames; a card that left simply leaves the DOM here.
vi.mock('motion/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('motion/react')>();
  return { ...actual, AnimatePresence: ({ children }: { children?: React.ReactNode }) => children };
});

const DAY = '2026-12-03';
const T0 = Date.parse(`${DAY}T10:00:00Z`);

beforeAll(() => {
  (Element.prototype as unknown as { scrollTo: () => void }).scrollTo = () => {};
  (Element.prototype as unknown as { scrollIntoView: () => void }).scrollIntoView = () => {};
});
beforeEach(async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(T0);
  localStorage.clear();
  gameEvents.clear();
  __resetLayers();
  __resetDisclosure({ all: true });
  useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0, motion: 'reduced' });
  useProgress.getState().reset();
  useProgress.getState().hatch();
  useProgress.setState({ deckSeed: 'energy-seed' });
  useHabits.getState().reset();
  useProfile.getState().reset();
  useProfile.setState({ onboarded: true, tutorialDone: true, petName: 'Mallow' });
  useQuests.getState().reset();
  useEnergy.getState().reset();
  useToasts.getState().clear();
  usePetLineStore.setState({ text: null, ambient: false });
  useStage.setState({ view: 'home', cinematic: null });
  document.documentElement.dataset.motion = 'reduced';
  await todayExtras.load();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const add = (title: string, timeOfDay: HabitInput['timeOfDay'], extra: Partial<HabitInput> = {}) =>
  useHabits.getState().addHabit({ title, emoji: '🌱', category: 'movement', size: 'small', timeOfDay, schedule: { kind: 'daily' }, ...extra });

function day() {
  add('Morning walk', 'morning', { lowEnergy: 'Step outside' });
  add('Drink a glass of water', 'morning', { size: 'tiny', category: 'hydration', lowEnergy: 'Take one sip' });
  add('Read a page', 'evening', { category: 'learning' }); // no tiny version
}
const ui = (node: React.ReactNode) => render(<MemoryRouter>{node}</MemoryRouter>);
const completion = (title: string) => {
  const h = useHabits.getState().habits.find((x) => x.title === title)!;
  return useHabits.getState().completions[completionKey(h.id, DAY)] ?? null;
};
const lowDay = () => useEnergy.getState().setEnergy(DAY, 'low');

describe('a low day: the tiny version is the task', () => {
  it('in the rows, with the full version a tap away; a check saves lowEnergy: true, the full one false', async () => {
    day();
    lowDay();
    ui(<TodayPanel />);
    const morning = screen.getByRole('region', { name: 'Morning routine' });
    expect(within(morning).getByText('Step outside')).toBeInTheDocument();
    expect(within(morning).getByText('Take one sip')).toBeInTheDocument();
    expect(within(morning).queryByText('Morning walk')).toBeNull();
    expect(within(morning).getAllByText('Tiny version')).toHaveLength(2);
    // a task without a tiny version stays itself
    expect(within(screen.getByRole('region', { name: 'Evening routine' })).getByText('Read a page')).toBeInTheDocument();
    // check the tiny one in its row
    fireEvent.click(within(morning).getByRole('button', { name: 'Complete Take one sip' }));
    expect(completion('Drink a glass of water')).toMatchObject({ lowEnergy: true });
    // the done row says what was done
    expect(within(morning).getByRole('button', { name: 'Uncheck Take one sip' })).toBeInTheDocument();
    // the full version from a row's options
    fireEvent.click(within(morning).getByRole('button', { name: 'Step outside, the tiny version of Morning walk — show options' }));
    fireEvent.click(await within(morning).findByRole('button', { name: 'Full version: Morning walk' }));
    expect(completion('Morning walk')).toMatchObject({ lowEnergy: false });
    expect(within(morning).getByRole('button', { name: 'Uncheck Morning walk' })).toBeInTheDocument();
  });

  it('on the suggestion card (“The tiny version of …”) and in the resting peek', () => {
    day();
    lowDay();
    const { unmount } = ui(<TodayPanel />);
    const card = screen.getByRole('region', { name: 'Your next tiny step' });
    expect(card).toHaveTextContent('Step outside');
    expect(card).toHaveTextContent('The tiny version of “Morning walk”');
    expect(within(card).getByRole('button', { name: /Full version: Morning walk/ })).toBeInTheDocument();
    fireEvent.click(within(card).getByRole('button', { name: 'Complete Step outside' }));
    expect(completion('Morning walk')).toMatchObject({ lowEnergy: true });
    unmount();
    ui(<TodayPanel peek />);
    const peek = screen.getByRole('region', { name: 'Your next tiny step' });
    expect(peek).toHaveTextContent('Take one sip');
    fireEvent.click(within(peek).getByRole('button', { name: 'Complete Take one sip' }));
    expect(completion('Drink a glass of water')).toMatchObject({ lowEnergy: true });
  });

  it('in Simplified mode: Done! is the tiny version, and Full version is beside it', () => {
    day();
    lowDay();
    ui(<SimplifiedToday />);
    const card = screen.getByRole('region', { name: 'Current tiny step' });
    expect(card).toHaveTextContent('Step outside');
    expect(card).toHaveTextContent('The tiny version of “Morning walk”');
    expect(card).toHaveTextContent('Full version: Morning walk');
    fireEvent.click(within(card).getByRole('button', { name: 'Done!' }));
    expect(completion('Morning walk')).toMatchObject({ lowEnergy: true });
    const next = screen.getByRole('region', { name: 'Current tiny step' });
    expect(next).toHaveTextContent('Take one sip');
    fireEvent.click(within(next).getByRole('button', { name: 'Full version' }));
    expect(completion('Drink a glass of water')).toMatchObject({ lowEnergy: false });
  });

  it('okay and good days, and days without an answer, look as usual', () => {
    day();
    for (const energy of [null, 'okay', 'good'] as const) {
      useEnergy.getState().setEnergy(DAY, energy);
      const { unmount } = ui(<TodayPanel />);
      const morning = screen.getByRole('region', { name: 'Morning routine' });
      expect(within(morning).getByText('Morning walk')).toBeInTheDocument();
      expect(within(morning).queryByText('Tiny version')).toBeNull();
      expect(screen.getByRole('region', { name: 'Your next tiny step' })).toHaveTextContent('Low energy? Tiny version: Step outside');
      unmount();
    }
  });

  it('a row on its own (HabitRow) reads the day it is given', () => {
    day();
    useEnergy.getState().setEnergy('2026-12-02', 'low');
    const walk = useHabits.getState().habits[0]!;
    ui(
      <ul>
        <HabitRow habit={walk} done={false} day="2026-12-02" />
        <HabitRow habit={walk} done={false} day={DAY} />
      </ul>,
    );
    expect(screen.getByText('Step outside')).toBeInTheDocument();
    expect(screen.getByText('Morning walk')).toBeInTheDocument();
  });
});

describe('Today’s chip and the card', () => {
  it('is hidden on the first day; asks before an answer; opens the card; an answer is saved and Mallow says its line', async () => {
    day();
    const { unmount } = ui(<TodayPanel />);
    expect(screen.queryByTestId('energy-chip')).toBeNull();
    unmount();
    useEnergy.setState({ since: DAY });
    const again = ui(<TodayPanel />);
    expect(screen.queryByTestId('energy-chip')).toBeNull(); // the day this device first knew the question
    again.unmount();
    useEnergy.setState({ since: '2026-12-02' });
    ui(<TodayPanel />);
    const chip = await screen.findByRole('button', { name: 'How’s your energy?' });
    expect(chip).toHaveTextContent('How’s your energy?');
    // Escape closes it and saves nothing
    fireEvent.click(chip);
    await screen.findByRole('alertdialog', { name: 'How’s your energy today?' });
    act(() => void fireEvent.keyDown(window, { key: 'Escape' }));
    expect(screen.queryByRole('alertdialog', { name: 'How’s your energy today?' })).toBeNull();
    expect(useEnergy.getState().days).toEqual({});
    fireEvent.click(chip);
    const dialog = await screen.findByRole('alertdialog', { name: 'How’s your energy today?' });
    expect(within(dialog).getByRole('group', { name: 'Your energy today' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Close' })).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Low energy' }));
    expect(useEnergy.getState()).toMatchObject({ days: { [DAY]: 'low' }, asked: DAY });
    await act(async () => void vi.advanceTimersByTime(500));
    expect(ENERGY_LINES.low).toContain(usePetLineStore.getState().text);
    // the rows follow at once, and the chip says it
    expect(within(screen.getByRole('region', { name: 'Morning routine' })).getByText('Step outside')).toBeInTheDocument();
    const said = screen.getByRole('button', { name: 'Energy: low. Change today’s energy' });
    expect(said).toHaveTextContent('Energy: low');
    // change it: the current answer is marked
    fireEvent.click(said);
    const card = await screen.findByRole('alertdialog', { name: 'How’s your energy today?' });
    expect(within(card).getByRole('button', { name: 'Low energy' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(within(card).getByRole('button', { name: 'Okay energy' }));
    expect(useEnergy.getState().days[DAY]).toBe('okay');
    expect(within(screen.getByRole('region', { name: 'Morning routine' })).getByText('Morning walk')).toBeInTheDocument();
  });

  it('a good day brings one gentle offer, once a day: one of today’s bonus quests, shown where it is done', async () => {
    day();
    useEnergy.setState({ since: '2026-12-02' });
    ui(<TodayPanel />);
    fireEvent.click(await screen.findByRole('button', { name: 'How’s your energy?' }));
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Good energy' }));
    const offer = await screen.findByRole('alertdialog', { name: 'One extra, if you like' });
    expect(within(offer).getByTestId('energy-offer')).toHaveTextContent('A good day. Here’s one bonus quest, about a minute:');
    expect(useEnergy.getState()).toMatchObject({ days: { [DAY]: 'good' }, offered: DAY });
    const quest = within(offer).getByTestId('energy-offer').querySelectorAll('p')[1]!.textContent!;
    const credited = () => Object.keys(useProgress.getState().awards).filter((k) => k.startsWith(questKey(DAY, '')));
    // (b7 audit) no "Done" that counts a quest nobody has done: the offer shows it in Today, where it is done
    expect(within(offer).queryByRole('button', { name: 'Done' })).toBeNull();
    const opened = vi.fn();
    window.addEventListener('tc:today-open', opened);
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 }); // (a phone: the Today sheet opens)
    try {
      fireEvent.click(within(offer).getByRole('button', { name: 'Show it in Today' }));
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 });
      window.removeEventListener('tc:today-open', opened);
    }
    expect(screen.queryByRole('alertdialog', { name: 'One extra, if you like' })).toBeNull();
    expect(credited()).toEqual([]);
    expect(useToasts.getState().toasts).toEqual([]);
    expect(opened).toHaveBeenCalledTimes(1);
    expect(useQuests.getState().open).toBe(true);
    // the quest's own check in Today's Bonus quests, in reach: focus moves to it
    const check = await screen.findByRole('button', { name: `Mark done: ${quest}` });
    await act(async () => void vi.advanceTimersByTime(1200));
    expect(document.activeElement).toBe(check);
    expect(credited()).toEqual([]);
    // it counts once the person checks it there, as every bonus quest does
    fireEvent.click(check);
    expect(credited()).toHaveLength(1);
    expect(useToasts.getState().toasts.at(-1)).toMatchObject({ title: expect.stringMatching(/Bonus quest done$/), actionLabel: 'Undo' });
    // never more: Good again the same day just closes
    fireEvent.click(screen.getByRole('button', { name: 'Energy: good. Change today’s energy' }));
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Low energy' }));
    fireEvent.click(screen.getByRole('button', { name: 'Energy: low. Change today’s energy' }));
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Good energy' }));
    await act(async () => void vi.advanceTimersByTime(400));
    expect(screen.queryByRole('alertdialog', { name: 'One extra, if you like' })).toBeNull();
  });

  it('no offer when the bonus quests are hidden or not shown yet', async () => {
    day();
    useEnergy.setState({ since: '2026-12-02' });
    useQuests.getState().setHidden(true);
    ui(<TodayPanel />);
    fireEvent.click(await screen.findByRole('button', { name: 'How’s your energy?' }));
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Good energy' }));
    await act(async () => void vi.advanceTimersByTime(400));
    expect(screen.queryByRole('alertdialog', { name: 'One extra, if you like' })).toBeNull();
    expect(useEnergy.getState().offered).toBeNull();
    act(() => {
      useQuests.getState().setHidden(false);
      __resetDisclosure({ origin: 'new' }); // a new garden's first days: bonus quests aren't shown yet
      useEnergy.getState().setEnergy(DAY, null);
    });
    fireEvent.click(screen.getByRole('button', { name: 'How’s your energy?' }));
    fireEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Good energy' }));
    await act(async () => void vi.advanceTimersByTime(400));
    expect(screen.queryByRole('alertdialog', { name: 'One extra, if you like' })).toBeNull();
  });

  it('Simplified mode has the chip under its title', async () => {
    day();
    useEnergy.setState({ since: '2026-12-02', days: { [DAY]: 'low' } });
    ui(<SimplifiedToday />);
    expect(await screen.findByRole('button', { name: 'Energy: low. Change today’s energy' })).toBeInTheDocument();
  });
});

describe('the mood journal', () => {
  it('shows the day’s energy beside its check-ins, as a plain fact', async () => {
    const { default: MoodScreen } = await import('@/features/mood/MoodScreen');
    useMood.setState({
      entries: [
        { id: 'm1', mood: 'calm', intensity: 2, note: '', at: '2026-12-02T15:00:00.000Z', dateKey: '2026-12-02' },
        { id: 'm2', mood: 'tired', intensity: 2, note: '', at: '2026-12-01T15:00:00.000Z', dateKey: '2026-12-01' },
      ],
    } as never);
    useEnergy.setState({ days: { '2026-12-02': 'low' } });
    ui(<MoodScreen />);
    fireEvent.click(screen.getByRole('radio', { name: 'My mood garden' }));
    const energy = await screen.findAllByTestId('mood-energy');
    expect(energy).toHaveLength(1);
    expect(energy[0]).toHaveTextContent('Energy: low');
    expect(screen.getByRole('button', { name: '2026-12-02: Calm, energy: low' })).toBeInTheDocument();
  });
});
