/**
 * Focus batch, on screen: Today's header and list helpers (brain dump, "Pick one for me", Now / Next / Later with the
 * list exactly as before by default), the pick card under reduced motion and Calm mode's low stimulation (no
 * drum-roll, a calm highlight, softer sounds), "Step by step" with the tiny-version finish, the quick timer's sheet
 * through to its end, and the brain dump's inline Undo.
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { TodayPanel } from '@/features/home/TodayPanel';
import { SimplifiedToday } from '@/features/home/SimplifiedToday';
import { TodayToolsHost } from '@/features/focus/TodaySlots';
import { openTool, todayExtras, todayTools, useTodayTools } from '@/features/focus/todayTools';
import { startPick } from '@/features/focus/toolActions';
import { toolSound } from '@/features/focus/toolsShared';
import { useHabits, type HabitInput } from '@/stores/habitStore';
import { useProgress } from '@/stores/progressStore';
import { useProfile } from '@/stores/profileStore';
import { useSettings } from '@/stores/settingsStore';
import { useFocus } from '@/stores/focusStore';
import { useBrainDump } from '@/stores/brainDumpStore';
import { useStage } from '@/game/scene/stageStore';
import { gameEvents } from '@/game/core/events';
import { useToasts, __resetLayers } from '@/design-system';
import { sound } from '@/sound/soundEngine';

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
  useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0, motion: 'reduced' });
  useSettings.setState({ calm: undefined } as never);
  useProgress.getState().reset();
  useProgress.getState().hatch();
  useHabits.getState().reset();
  useProfile.getState().reset();
  useProfile.setState({ onboarded: true, tutorialDone: true, petName: 'Mallow' });
  useFocus.setState({ active: null, sessions: [], quick: undefined, headsUp: undefined });
  useBrainDump.getState().reset();
  useTodayTools.setState({ open: null, pick: null, picked: null, front: null, editing: null });
  useToasts.getState().clear();
  useStage.setState({ view: 'home', cinematic: null });
  document.documentElement.dataset.motion = 'reduced';
  await todayExtras.load();
  await todayTools.load();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const add = (title: string, timeOfDay: HabitInput['timeOfDay'], extra: Partial<HabitInput> = {}) =>
  useHabits.getState().addHabit({ title, emoji: '🌱', category: 'household', size: 'small', timeOfDay, schedule: { kind: 'daily' }, ...extra });

const day = () => {
  add('Drink water', 'morning', { size: 'tiny' });
  add('Make the bed', 'morning');
  add('Empty the dishwasher', 'morning', { steps: ['Open the dishwasher', 'Put the cups away', 'Put the plates away'] });
  add('Walk', 'afternoon');
  add('Tidy', 'evening');
  add('Breathe', 'anytime', { size: 'tiny' });
};

const home = (ui: React.ReactNode) =>
  render(
    <MemoryRouter>
      {ui}
      <TodayToolsHost where="home" />
    </MemoryRouter>,
  );

describe('Today: the header and the list’s helpers', () => {
  it('has the brain dump beside "+", and the list exactly as before until a segment is chosen', async () => {
    day();
    home(<TodayPanel />);
    expect(screen.getByRole('button', { name: 'Brain dump: write down what’s in your head' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Today' })).toBeInTheDocument();
    const bar = await screen.findByRole('radiogroup', { name: 'Show tasks for' });
    expect(within(bar).getByRole('radio', { name: 'All of today' })).toHaveAttribute('aria-checked', 'true');
    for (const part of ['Morning', 'Afternoon', 'Evening', 'Anytime']) expect(screen.getByRole('region', { name: `${part} routine` })).toBeInTheDocument();
    fireEvent.click(within(bar).getByRole('radio', { name: 'Later today: 1 to do' }));
    expect(screen.getByRole('region', { name: 'Evening routine' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Morning routine' })).toBeNull();
    fireEvent.click(within(bar).getByRole('radio', { name: 'All of today' }));
    expect(screen.getByRole('region', { name: 'Morning routine' })).toBeInTheDocument();
  });

  it('offers "Pick one for me" only when there is a choice to make', async () => {
    add('Drink water', 'morning');
    home(<TodayPanel />);
    await act(async () => {});
    expect(screen.queryByRole('button', { name: 'Pick one for me' })).toBeNull();
    expect(screen.queryByRole('radiogroup', { name: 'Show tasks for' })).toBeNull(); // one task: no segments either
    act(() => void add('Make the bed', 'morning'));
    expect(await screen.findByRole('button', { name: 'Pick one for me' })).toBeInTheDocument();
  });

  it('an open row offers its steps (or Add steps) and a 2 / 5 / 10-minute timer', async () => {
    day();
    home(<TodayPanel />);
    fireEvent.click(screen.getAllByRole('button', { name: /^Make the bed — show options/ })[0]!);
    expect(await screen.findByRole('button', { name: 'Add steps to Make the bed' })).toBeInTheDocument();
    for (const m of [2, 5, 10]) expect(screen.getByRole('button', { name: `Start a ${m}-minute timer for Make the bed` })).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /^Empty the dishwasher — show options/ })[0]!);
    expect(await screen.findByRole('button', { name: 'Step by step: Empty the dishwasher' })).toBeInTheDocument();
  });

  it('Simplified mode keeps one card and shows what is up next', async () => {
    day();
    home(<SimplifiedToday />);
    expect(screen.getByRole('region', { name: 'Current tiny step' })).toHaveTextContent('Drink water');
    expect(await screen.findByText('Up next:')).toBeInTheDocument();
    expect(screen.getByText('Up next:').parentElement).toHaveTextContent('Make the bed');
    expect(screen.getByRole('button', { name: 'Start a 2-minute timer for Drink water' })).toBeInTheDocument();
  });
});

describe('"Pick one for me" on screen', () => {
  it('reduced motion: no drum-roll, the pick is simply there, with Start / Another one / Not now (two re-picks)', async () => {
    day();
    home(<TodayPanel />);
    const trigger = vi.spyOn(useStage.getState(), 'trigger');
    act(() => startPick());
    const card = await screen.findByRole('region', { name: 'Picked for you' });
    expect(within(card).getByText('Let’s do this one:')).toBeInTheDocument();
    expect(trigger).not.toHaveBeenCalledWith('excited');
    const titles = new Set<string>();
    const title = () => card.querySelector('p.font-display')!.textContent!;
    titles.add(title());
    fireEvent.click(within(card).getByRole('button', { name: 'Another one' }));
    titles.add(title());
    fireEvent.click(within(card).getByRole('button', { name: 'Another one' }));
    titles.add(title());
    expect(titles.size).toBe(3);
    for (const t of titles) expect(['Drink water', 'Make the bed', 'Empty the dishwasher']).toContain(t);
    expect(within(card).queryByRole('button', { name: 'Another one' })).toBeNull();
    fireEvent.click(within(card).getByRole('button', { name: 'Not now' }));
    expect(screen.queryByRole('region', { name: 'Picked for you' })).toBeNull();
    expect(Object.keys(useHabits.getState().completions)).toHaveLength(0);
  });

  it('full motion: a short drum-roll (a bounce here and on the 3D companion), then the pick', async () => {
    day();
    useSettings.getState().set({ motion: 'full' });
    document.documentElement.dataset.motion = 'full';
    const trigger = vi.spyOn(useStage.getState(), 'trigger');
    home(<TodayPanel />);
    act(() => startPick());
    const card = await screen.findByRole('region', { name: 'Picked for you' });
    expect(within(card).getByText('Mallow is choosing…')).toBeInTheDocument();
    expect(trigger).toHaveBeenCalledWith('excited');
    await act(async () => void vi.advanceTimersByTime(1000));
    expect(within(card).getByText('Let’s do this one:')).toBeInTheDocument();
  });

  it('Calm mode’s low stimulation: a calm highlight only (no drum-roll, no bounce, no drum sounds)', async () => {
    day();
    useSettings.getState().set({ motion: 'full' });
    document.documentElement.dataset.motion = 'full';
    useSettings.setState({ calm: { lowStim: true, fewerSurprises: false } } as never);
    const trigger = vi.spyOn(useStage.getState(), 'trigger');
    const play = vi.spyOn(sound, 'play');
    home(<TodayPanel />);
    act(() => startPick());
    const card = await screen.findByRole('region', { name: 'Picked for you' });
    expect(within(card).getByText('Let’s do this one:')).toBeInTheDocument();
    expect(trigger).not.toHaveBeenCalledWith('excited');
    expect(play.mock.calls.filter(([k]) => k === 'ui_tap_soft' || k === 'ui_tap_confirm')).toHaveLength(0);
    expect(card.className).not.toMatch(/shadow-\[/);
  });

  it('the helpers’ sounds are softer and shorter in low stimulation', () => {
    const play = vi.spyOn(sound, 'play').mockImplementation(() => {});
    toolSound('end');
    expect(play).toHaveBeenLastCalledWith('focus_complete', { volume: 0.8 });
    useSettings.setState({ calm: { lowStim: true, fewerSurprises: false } } as never);
    toolSound('end');
    expect(play).toHaveBeenLastCalledWith('success_soft_chime', { volume: 0.45 });
    play.mockClear();
    toolSound('roll');
    expect(play).not.toHaveBeenCalled();
  });
});

describe('"Step by step" on screen', () => {
  it('shows the first step large; after it, "That’s enough for now" finishes as the tiny version', async () => {
    day();
    const dish = useHabits.getState().habits.find((h) => h.title === 'Empty the dishwasher')!;
    home(<TodayPanel />);
    act(() => openTool({ kind: 'steps', habitId: dish.id }));
    const sheet = await screen.findByRole('dialog', { name: 'Step by step' });
    expect(sheet).toHaveTextContent('First:');
    expect(sheet).toHaveTextContent('Open the dishwasher');
    expect(within(sheet).queryByRole('button', { name: 'That’s enough for now' })).toBeNull();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Done, next step' }));
    expect(sheet).toHaveTextContent('Step 2 of 3');
    // the next step comes in at once (the done one fades away beside it)
    expect(within(sheet).getByText('Put the cups away')).toBeInTheDocument();
    expect(within(sheet).getByText('Next:')).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole('button', { name: 'That’s enough for now' }));
    const c = useHabits.getState().completions[`habit:${dish.id}:${DAY}`];
    expect(c).toMatchObject({ lowEnergy: true, xp: 5 });
    expect(useTodayTools.getState().open).toBeNull();
  });
});

describe('the quick timer’s sheet', () => {
  it('choose 2 minutes, see it count down, then the end with Add 2 minutes, Done and Stop', async () => {
    day();
    const water = useHabits.getState().habits.find((h) => h.title === 'Drink water')!;
    home(<TodayPanel />);
    act(() => openTool({ kind: 'timer', habitId: water.id }));
    const sheet = await screen.findByRole('dialog', { name: 'Timer for Drink water' });
    expect(sheet).toHaveTextContent('How long?');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Start a 2-minute timer' }));
    expect(await within(sheet).findByRole('timer', { name: '2 minutes left' })).toBeInTheDocument();
    expect(useFocus.getState().quick?.habitId).toBe(water.id);
    await act(async () => void vi.advanceTimersByTime(61_000));
    expect(within(sheet).getByRole('timer', { name: '1 minute left' })).toBeInTheDocument();
    expect(sheet).toHaveTextContent('One minute left.');
    await act(async () => void vi.advanceTimersByTime(61_000));
    expect(sheet).toHaveTextContent('Your 2 minutes are done.');
    expect(within(sheet).getByRole('button', { name: 'Stop' })).toBeInTheDocument();
    expect(useFocus.getState().sessions).toHaveLength(1);
    fireEvent.click(within(sheet).getByRole('button', { name: 'Add 2 minutes' }));
    expect(within(sheet).getByRole('timer', { name: '2 minutes left' })).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Done: check off Drink water' }));
    expect(useHabits.getState().completions[`habit:${water.id}:${DAY}`]).toBeTruthy();
    expect(useFocus.getState().quick).toBeUndefined();
    expect(useFocus.getState().active).toBeNull();
  });

  it('Calm mode’s fewer surprises: the end waits behind the pill instead of opening by itself', async () => {
    day();
    const water = useHabits.getState().habits.find((h) => h.title === 'Drink water')!;
    useSettings.setState({ calm: { lowStim: false, fewerSurprises: true } } as never);
    home(<TodayPanel />);
    act(() => openTool({ kind: 'timer', habitId: water.id }));
    const sheet = await screen.findByRole('dialog', { name: 'Timer for Drink water' });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Start a 2-minute timer' }));
    fireEvent.click(await within(sheet).findByRole('button', { name: 'Close. The timer keeps running' }));
    await act(async () => void vi.advanceTimersByTime(125_000));
    // nothing opened by itself (the closed sheet only finishes sliding away)
    expect(useTodayTools.getState().open).toBeNull();
    expect(useFocus.getState().sessions).toHaveLength(1);
    expect(useFocus.getState().quick?.habitId).toBe(water.id); // still waiting for an answer
  });
});

describe('the brain dump on screen', () => {
  it('writes thoughts with Enter, keeps one, and lets one go with an Undo inside the pad', async () => {
    home(<TodayPanel />);
    act(() => openTool({ kind: 'dump' }));
    const pad = await screen.findByRole('dialog', { name: 'Brain dump' });
    expect(pad).toHaveTextContent('Write down what’s in your head. You can sort it later.');
    const field = within(pad).getByLabelText('A thought (one per line)');
    fireEvent.change(field, { target: { value: 'Buy oat milk\nCall the dentist' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(useBrainDump.getState().items.map((x) => x.text)).toEqual(['Buy oat milk', 'Call the dentist']);
    fireEvent.click(within(pad).getByRole('button', { name: 'Keep: Buy oat milk' }));
    expect(within(pad).getByRole('region', { name: 'Kept' })).toHaveTextContent('Buy oat milk');
    fireEvent.click(within(pad).getByRole('button', { name: 'Let it go: Call the dentist' }));
    expect(useBrainDump.getState().items.map((x) => x.text)).toEqual(['Buy oat milk']);
    fireEvent.click(within(pad).getByRole('button', { name: 'Undo: bring back “Call the dentist”' }));
    expect(useBrainDump.getState().items.map((x) => x.text)).toEqual(['Buy oat milk', 'Call the dentist']);
  });
});
