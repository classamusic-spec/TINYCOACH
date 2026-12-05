/**
 * b9 routine, "One at a time", on screen: the way in on a routine's header (two or more tasks not done, its name says
 * which routine, no count); the sheet's sections in their fixed order (the title and Close, the strip with every name
 * and its place for screen readers, Now with its tiny version and steps, Next or "Last one.", Done / Tiny version /
 * Timer / Later); focus on the current task's heading; Done checks it off the way Today does, the sheet rests low with
 * "Done: …" and Undo while the moment plays (holding the moment until it has rested, on phones), then comes back on
 * the next task with focus on its heading and a polite "Now: …"; Later; the end card with Mallow's line; Close keeps
 * everything and a new run starts at the first task not done; a low-energy day's tiny version is the task; the steps
 * checklist; Timer hands over to the quick timer's sheet and the run comes back after; Escape closes.
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { TodayPanel } from '@/features/home/TodayPanel';
import { TodayToolsHost } from '@/features/focus/TodaySlots';
import { todayExtras, todayTools, useTodayTools } from '@/features/focus/todayTools';
import { routineSheet, useRoutineRun } from '@/features/routine/runStore';
import { REST } from '@/features/routine/rules';
import { allRoutineLines, ROUTINE_LINES } from '@/features/home/lines/routine';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { completionKey, useHabits, type HabitInput } from '@/stores/habitStore';
import { useProgress } from '@/stores/progressStore';
import { useProfile } from '@/stores/profileStore';
import { useSettings } from '@/stores/settingsStore';
import { useFocus } from '@/stores/focusStore';
import { useEnergy } from '@/stores/energyStore';
import { useTogether } from '@/stores/togetherStore';
import { useStage } from '@/game/scene/stageStore';
import { gameEvents } from '@/game/core/events';
import { completeHabit } from '@/game/services/habitService';
import { startQuickTimer } from '@/features/focus/quickTimer';
import { useToasts, __resetLayers } from '@/design-system';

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
  useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0, motion: 'reduced', experience: 'standard' });
  useSettings.setState({ calm: undefined } as never);
  useProgress.getState().reset();
  useProgress.getState().hatch();
  useHabits.getState().reset();
  useProfile.getState().reset();
  useProfile.setState({ onboarded: true, tutorialDone: true, petName: 'Mallow' });
  useFocus.setState({ active: null, sessions: [], quick: undefined, headsUp: undefined });
  useTogether.setState({ session: null });
  useEnergy.setState({ days: {} });
  useTodayTools.setState({ open: null, pick: null, picked: null, front: null, editing: null });
  useRoutineRun.setState({ run: null });
  useToasts.getState().clear();
  usePetLineStore.setState({ text: null, ambient: false });
  useStage.setState({ view: 'home', cinematic: null, stepping: false, stepHold: 0 });
  document.documentElement.dataset.motion = 'reduced';
  await todayExtras.load();
  await todayTools.load();
  await routineSheet.load();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const add = (title: string, extra: Partial<HabitInput> = {}) =>
  useHabits.getState().addHabit({ title, emoji: '🌱', category: 'personal-care', size: 'small', timeOfDay: 'morning', schedule: { kind: 'daily' }, ...extra });

/** A morning routine of four (one with a tiny version, one with steps) and an evening task. */
const morning = () => {
  add('Brush teeth', { lowEnergy: 'Brush the front teeth' });
  add('Wash face');
  add('Get dressed', { steps: ['Put on a shirt', 'Put on socks'] });
  add('Take vitamins', { category: 'nourish' });
  add('Tidy one surface', { timeOfDay: 'evening', category: 'household' });
};

const home = () =>
  render(
    <MemoryRouter>
      <TodayPanel />
      <TodayToolsHost where="home" />
    </MemoryRouter>,
  );

const idOf = (title: string) => useHabits.getState().habits.find((h) => h.title === title)!.id;
const doneOf = (title: string) => useHabits.getState().completions[completionKey(idOf(title), DAY)];

async function openMorning() {
  fireEvent.click(screen.getByRole('button', { name: 'Go through Morning one at a time' }));
  const sheet = await screen.findByRole('dialog', { name: 'Morning, one at a time' });
  await act(async () => void vi.advanceTimersByTime(50));
  return sheet;
}

/** The moment's rest: let go of the hold, then the moment's beat, then focus lands (30 ms). */
async function restOut() {
  await act(async () => void vi.advanceTimersByTime(REST.release + 50));
  await act(async () => void vi.advanceTimersByTime(REST.beat + 250));
  await act(async () => void vi.advanceTimersByTime(50));
}

const strip = (sheet: HTMLElement) =>
  within(within(sheet).getByRole('list', { name: 'Morning routine, in order' }))
    .getAllByRole('listitem')
    .map((li) => li.textContent);

describe('the way in, on a routine’s header', () => {
  it('shows with two or more tasks not done, names its routine, and adds no count', () => {
    morning();
    home();
    const btn = screen.getByRole('button', { name: 'Go through Morning one at a time' });
    expect(btn).toHaveTextContent('One at a time');
    expect(within(screen.getByRole('region', { name: 'Morning routine' })).getByRole('button', { name: 'Go through Morning one at a time' })).toBe(btn);
    // the evening routine has one task: no way in there
    expect(screen.queryByRole('button', { name: 'Go through Evening one at a time' })).toBeNull();
    // the header's visible text has no count (screen readers keep theirs)
    const header = btn.parentElement!.cloneNode(true) as HTMLElement;
    header.querySelectorAll('.sr-only').forEach((e) => e.remove());
    expect(header.textContent).not.toMatch(/\d/);
  });

  it('goes once fewer than two are left', () => {
    morning();
    home();
    act(() => {
      for (const t of ['Brush teeth', 'Wash face', 'Get dressed']) useHabits.getState().setCompletion(completionKey(idOf(t), DAY), { key: completionKey(idOf(t), DAY), habitId: idOf(t), dateKey: DAY, at: new Date(T0).toISOString(), xp: 5, lowEnergy: false });
    });
    expect(screen.queryByRole('button', { name: 'Go through Morning one at a time' })).toBeNull();
  });
});

describe('the sheet', () => {
  it('always the same layout: title and Close, the strip, Now, Next, then Done / Tiny version / Timer / Later', async () => {
    morning();
    home();
    const sheet = await openMorning();
    expect(useRoutineRun.getState().run).toMatchObject({ part: 'morning', later: [] });
    const title = within(sheet).getByRole('heading', { level: 2, name: 'Morning, one at a time' });
    const close = within(sheet).getByRole('button', { name: 'Close. Everything you did is kept' });
    const list = within(sheet).getByRole('list', { name: 'Morning routine, in order' });
    const now = within(sheet).getByRole('heading', { level: 3, name: 'Now: Brush teeth' });
    const done = within(sheet).getByRole('button', { name: 'Done: Brush teeth' });
    const tiny = within(sheet).getByRole('button', { name: 'Tiny version: Brush the front teeth' });
    const timer = within(sheet).getByRole('button', { name: 'Timer for Brush teeth' });
    const later = within(sheet).getByRole('button', { name: 'Later: Brush teeth goes to the end' });
    const order = [title, close, list, now, done, tiny, timer, later];
    for (let i = 1; i < order.length; i += 1) expect(order[i - 1]!.compareDocumentPosition(order[i]!) & Node.DOCUMENT_POSITION_FOLLOWING, `${i}`).toBeTruthy();
    // every name and its place for screen readers, in the routine's order
    expect(strip(sheet)).toEqual(['Brush teeth: now', 'Wash face: next', 'Get dressed: to do', 'Take vitamins: to do']);
    expect(sheet).toHaveTextContent('Tiny version: Brush the front teeth');
    expect(sheet).toHaveTextContent('Next:Wash face');
    expect(done).toHaveTextContent('Done');
    expect(tiny).toHaveTextContent('Tiny version');
    expect(timer).toHaveTextContent('Timer');
    expect(later).toHaveTextContent('Later');
    // focus on the current task's heading; no text field anywhere; nothing counts
    expect(now).toHaveFocus();
    expect(sheet.querySelector('input, textarea, select')).toBeNull();
    expect(sheet.textContent).not.toMatch(/\bof \d|\d of\b|skip|missed|behind/i);
  });

  it('Done checks it off the way Today does; the sheet rests low with “Done: …” while the moment plays, then lands on the next task', async () => {
    morning();
    home();
    const sheet = await openMorning();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Done: Brush teeth' }));
    expect(doneOf('Brush teeth')).toMatchObject({ lowEnergy: false });
    // the toast and Mallow's line, as from Today
    expect(useToasts.getState().toasts.at(-1)).toMatchObject({ body: 'Brush teeth', actionLabel: 'Undo' });
    // resting: the title and the strip stay; Now, Next and the buttons fold away; the moment waits for it (phones)
    expect(sheet).toHaveAttribute('data-rest');
    expect(useStage.getState().stepHold).toBeGreaterThan(0);
    expect(within(sheet).queryByRole('button', { name: /^Done:/ })).toBeNull();
    expect(within(sheet).getByRole('heading', { level: 2, name: 'Morning, one at a time' })).toBeInTheDocument();
    expect(strip(sheet)).toEqual(['Brush teeth: done', 'Wash face: now', 'Get dressed: next', 'Take vitamins: to do']);
    const line = within(sheet).getByText('Done: Brush teeth.');
    expect(within(sheet).getByRole('button', { name: 'Undo: Brush teeth' })).toBeInTheDocument();
    await act(async () => void vi.advanceTimersByTime(50));
    expect(line).toHaveFocus();
    // the sheet has rested: the moment is let go
    await act(async () => void vi.advanceTimersByTime(REST.release + 50));
    expect(useStage.getState().stepHold).toBe(0);
    expect(sheet).toHaveAttribute('data-rest');
    // the moment is over: the next task, focus on its heading, a polite status
    await act(async () => void vi.advanceTimersByTime(REST.beat + 250));
    await act(async () => void vi.advanceTimersByTime(50));
    expect(sheet).not.toHaveAttribute('data-rest');
    const now = within(sheet).getByRole('heading', { level: 3, name: 'Now: Wash face' });
    expect(now).toHaveFocus();
    expect(within(sheet).getByRole('status')).toHaveTextContent('Now: Wash face.');
  });

  it('waits while the world still plays the moment (not for ever)', async () => {
    morning();
    home();
    const sheet = await openMorning();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Done: Brush teeth' }));
    useStage.setState({ stepping: true });
    await restOut();
    expect(sheet).toHaveAttribute('data-rest');
    useStage.setState({ stepping: false });
    await act(async () => void vi.advanceTimersByTime(250));
    expect(within(sheet).getByRole('heading', { level: 3, name: 'Now: Wash face' })).toBeInTheDocument();
  });

  it('Undo while it rests takes the check back and lands on that task again', async () => {
    morning();
    home();
    const sheet = await openMorning();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Done: Brush teeth' }));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Undo: Brush teeth' }));
    expect(doneOf('Brush teeth')).toBeUndefined();
    expect(useStage.getState().stepHold).toBe(0);
    await act(async () => void vi.advanceTimersByTime(50));
    expect(within(sheet).getByRole('heading', { level: 3, name: 'Now: Brush teeth' })).toHaveFocus();
    expect(within(sheet).getByRole('status')).toHaveTextContent('Now: Brush teeth.');
  });

  it('“Tiny version” counts the same, like Today’s tiny check', async () => {
    morning();
    home();
    const sheet = await openMorning();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Tiny version: Brush the front teeth' }));
    expect(doneOf('Brush teeth')).toMatchObject({ lowEnergy: true });
    expect(within(sheet).getByText('Done: Brush the front teeth.')).toBeInTheDocument();
  });

  it('Later moves the task to the end of the run; the next one is now, with focus and a status', async () => {
    morning();
    home();
    const sheet = await openMorning();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Later: Brush teeth goes to the end' }));
    await act(async () => void vi.advanceTimersByTime(50));
    expect(strip(sheet)).toEqual(['Wash face: now', 'Get dressed: next', 'Take vitamins: to do', 'Brush teeth: to do']);
    expect(within(sheet).getByRole('heading', { level: 3, name: 'Now: Wash face' })).toHaveFocus();
    expect(within(sheet).getByRole('status')).toHaveTextContent('Now: Wash face.');
    expect(doneOf('Brush teeth')).toBeUndefined();
  });

  it('on the last task: “Last one.” and no Later; then the end card with Mallow’s line, and Close', async () => {
    morning();
    home();
    act(() => {
      for (const t of ['Brush teeth', 'Wash face', 'Get dressed']) useHabits.getState().setCompletion(completionKey(idOf(t), DAY), { key: completionKey(idOf(t), DAY), habitId: idOf(t), dateKey: DAY, at: new Date(T0).toISOString(), xp: 5, lowEnergy: false });
      useRoutineRun.setState({ run: { part: 'morning', later: [], startedAt: Date.now() } });
    });
    const sheet = await screen.findByRole('dialog', { name: 'Morning, one at a time' });
    expect(sheet).toHaveTextContent('Last one.');
    expect(within(sheet).queryByRole('button', { name: /^Later:/ })).toBeNull();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Done: Take vitamins' }));
    await restOut();
    const end = within(sheet).getByRole('heading', { level: 3, name: 'That’s the morning.' });
    expect(end).toHaveFocus();
    expect(within(sheet).getByRole('status')).toHaveTextContent('That’s the morning.');
    expect(ROUTINE_LINES.end.some((l) => sheet.textContent!.includes(l))).toBe(true);
    expect(sheet).toHaveTextContent('Mallow says:');
    expect(strip(sheet)).toEqual(['Brush teeth: done', 'Wash face: done', 'Get dressed: done', 'Take vitamins: done']);
    // nothing else to press there but Close (no reward of its own)
    expect(within(sheet).queryByRole('button', { name: /^Done|^Timer|^Later/ })).toBeNull();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
    expect(useRoutineRun.getState().run).toBeNull();
  });

  it('Close keeps every check; opening it again starts at the first task not done, in the routine’s order', async () => {
    morning();
    home();
    let sheet = await openMorning();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Later: Brush teeth goes to the end' }));
    fireEvent.click(within(sheet).getByRole('button', { name: 'Done: Wash face' }));
    await restOut();
    expect(within(sheet).getByRole('heading', { level: 3, name: 'Now: Get dressed' })).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Close. Everything you did is kept' }));
    expect(useRoutineRun.getState().run).toBeNull();
    expect(doneOf('Wash face')).toBeTruthy();
    await act(async () => void vi.advanceTimersByTime(50));
    expect(screen.queryByRole('dialog', { name: 'Morning, one at a time' })).toBeNull();
    // focus goes back to the way in
    expect(screen.getByRole('button', { name: 'Go through Morning one at a time' })).toHaveFocus();
    sheet = await openMorning();
    expect(within(sheet).getByRole('heading', { level: 3, name: 'Now: Brush teeth' })).toBeInTheDocument();
    expect(strip(sheet)).toEqual(['Brush teeth: now', 'Wash face: done', 'Get dressed: next', 'Take vitamins: to do']);
  });

  it('Escape closes it, keeping everything', async () => {
    morning();
    home();
    await openMorning();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useRoutineRun.getState().run).toBeNull();
  });

  it('a low-energy day: the tiny version is the task (Done saves it as one), the full one a tap away', async () => {
    morning();
    useEnergy.setState({ days: { [DAY]: 'low' } });
    home();
    const sheet = await openMorning();
    expect(within(sheet).getByRole('heading', { level: 3, name: 'Now: Brush the front teeth' })).toBeInTheDocument();
    expect(sheet).toHaveTextContent('The tiny version of “Brush teeth”');
    expect(within(sheet).queryByRole('button', { name: /^Tiny version/ })).toBeNull();
    expect(within(sheet).getByRole('button', { name: 'Full version: Brush teeth' })).toBeInTheDocument();
    expect(strip(sheet)[0]).toBe('Brush the front teeth: now');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Done: Brush the front teeth' }));
    expect(doneOf('Brush teeth')).toMatchObject({ lowEnergy: true });
  });

  it('shows a task’s steps as a short checklist (a check each, the first not done named); the last one ticked checks the task off', async () => {
    morning();
    home();
    act(() => {
      for (const t of ['Brush teeth', 'Wash face']) useHabits.getState().setCompletion(completionKey(idOf(t), DAY), { key: completionKey(idOf(t), DAY), habitId: idOf(t), dateKey: DAY, at: new Date(T0).toISOString(), xp: 5, lowEnergy: false });
    });
    const sheet = await openMorning();
    const steps = within(sheet).getByRole('group', { name: 'Steps for Get dressed' });
    const [shirt, socks] = within(steps).getAllByRole('button');
    expect(shirt).toHaveAccessibleName('Put on a shirt');
    expect(socks).toHaveAccessibleName('Put on socks');
    expect(shirt).toHaveAttribute('aria-pressed', 'false');
    expect(steps).toHaveTextContent('Put on a shirt');
    fireEvent.click(shirt!);
    expect(shirt).toHaveAttribute('aria-pressed', 'true');
    // (the next step not done is the one named)
    expect(steps).toHaveTextContent('Put on socks');
    expect(steps).not.toHaveTextContent('Put on a shirt');
    expect(doneOf('Get dressed')).toBeUndefined();
    fireEvent.click(socks!);
    expect(doneOf('Get dressed')).toMatchObject({ lowEnergy: false });
    expect(sheet).toHaveAttribute('data-rest');
  });

  // (the quick timer's own sheet belongs to the focus helpers, and b9's "time" track redraws it: these two tests drive
  // it through its contract — `useTodayTools.open`, the focus store, and a check that ends in `habit:completed` — never
  // through its button labels)
  it('Timer hands over to the quick timer’s sheet for this task; the run comes back when it closes, resting if it checked the task', async () => {
    morning();
    home();
    const sheet = await openMorning();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Timer for Brush teeth' }));
    expect(useTodayTools.getState().open).toEqual({ kind: 'timer', habitId: idOf('Brush teeth') });
    expect(await screen.findByRole('dialog', { name: /Brush teeth/ })).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Morning, one at a time' })).toBeNull();
    expect(useRoutineRun.getState().run).not.toBeNull();
    // closed without a check: the run comes back on the same task
    act(() => useTodayTools.setState({ open: null }));
    let back = await screen.findByRole('dialog', { name: 'Morning, one at a time' });
    expect(back).not.toHaveAttribute('data-rest');
    await act(async () => void vi.advanceTimersByTime(50));
    expect(within(back).getByRole('heading', { level: 3, name: 'Now: Brush teeth' })).toHaveFocus();
    // again, and this time its Done checks the task off (as the timer sheet does: the check, then it closes)
    fireEvent.click(within(back).getByRole('button', { name: 'Timer for Brush teeth' }));
    act(() => {
      completeHabit(idOf('Brush teeth'));
      useTodayTools.setState({ open: null });
    });
    expect(doneOf('Brush teeth')).toBeTruthy();
    back = await screen.findByRole('dialog', { name: 'Morning, one at a time' });
    expect(back).toHaveAttribute('data-rest');
    // (the moment wasn't held: this sheet wasn't up when it began)
    expect(useStage.getState().stepHold).toBe(0);
    await restOut();
    expect(within(back).getByRole('heading', { level: 3, name: 'Now: Wash face' })).toHaveFocus();
  });

  it('a timer left running for the task ends when the run checks it off (its minutes count, as the timer sheet’s Done)', async () => {
    morning();
    home();
    const sheet = await openMorning();
    act(() => void startQuickTimer(idOf('Brush teeth'), 2));
    expect(useFocus.getState().quick).toMatchObject({ habitId: idOf('Brush teeth') });
    expect(useFocus.getState().active).not.toBeNull();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Done: Brush teeth' }));
    expect(doneOf('Brush teeth')).toBeTruthy();
    expect(useFocus.getState().quick ?? null).toBeNull();
    expect(useFocus.getState().active).toBeNull();
  });

  it('Mallow says one line as the run starts (from its own pool)', async () => {
    morning();
    home();
    await openMorning();
    expect(allRoutineLines()).toContain(usePetLineStore.getState().text);
    expect(ROUTINE_LINES.start).toContain(usePetLineStore.getState().text as (typeof ROUTINE_LINES.start)[number]);
  });

  it('with full motion too: the fold slides away, the moment is let go once it has, and the next task comes back', async () => {
    useSettings.getState().set({ motion: 'full' });
    document.documentElement.dataset.motion = 'full';
    morning();
    home();
    const sheet = await openMorning();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Done: Brush teeth' }));
    expect(useStage.getState().stepHold).toBeGreaterThan(0);
    await restOut();
    expect(useStage.getState().stepHold).toBe(0);
    expect(await within(sheet).findByRole('heading', { level: 3, name: 'Now: Wash face' })).toBeInTheDocument();
  });
});
