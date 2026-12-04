/**
 * Tasks batch: the 8 starter routines (3–5 tasks each, in order, with a time of day), adding one from the calm sheet
 * (untick any, skip what's in the plan, one button, Undo), and the library page (search, shelves, one-tap Add with
 * Undo, write your own).
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { habitSticker } from '@/design-system/stickers/habits';
import { useToasts } from '@/design-system';
import {
  pickInput,
  resolvePick,
  ROUTINE_GROUPS,
  routineById,
  routineDaysLabel,
  routineInput,
  routineMinutes,
  routinePickId,
  ROUTINES,
  routineTasks,
  templateById,
} from '@/features/habits/library';
import { addTasks, firstShowing, removeAdded } from '@/features/habits/taskLibrary/addTasks';
import { RoutineSheet } from '@/features/habits/taskLibrary/RoutineSheet';
import { routineMeta } from '@/features/habits/taskLibrary/RoutineParts';
import HabitEditorScreen from '@/features/habits/HabitEditorScreen';
import { plantFirstHabits } from '@/features/onboarding/plant';
import { completeHabit } from '@/game/services/habitService';
import { useHabits } from '@/stores/habitStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';

const NAMES = ['Morning launch', 'Wind-down', 'Sensory reset', 'Body basics', '5-minute tidy', 'Focus warm-up', 'Social battery recharge', 'Sunday reset', 'Pet care', 'End of the workday', 'Admin half hour'];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-03T10:00:00Z')); // a Thursday
  useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0 });
  useHabits.getState().reset();
  useProgress.getState().reset();
  useProfile.setState({ goals: [] });
  useToasts.getState().clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const titles = () => useHabits.getState().habits.map((h) => h.title);

describe('starter routines', () => {
  it('are the eleven (the eight asked for, plus pets, work and admin from D-169), each 3–5 real tasks in order, with a time of day and a drawn icon', () => {
    expect(ROUTINES.map((r) => r.title).sort()).toEqual([...NAMES].sort());
    expect(new Set(ROUTINES.map((r) => r.id)).size).toBe(11);
    // nothing assumes meds: they stay one tap away in the library
    for (const r of ROUTINES) expect(r.tasks.filter((t) => t.startsWith('t-meds')), r.id).toEqual([]);
    for (const r of ROUTINES) {
      expect(r.tasks.length, r.id).toBeGreaterThanOrEqual(3);
      expect(r.tasks.length, r.id).toBeLessThanOrEqual(5);
      expect(new Set(r.tasks).size, r.id).toBe(r.tasks.length);
      expect(routineTasks(r).map((t) => t.id), r.id).toEqual([...r.tasks]);
      expect(['morning', 'afternoon', 'evening', 'anytime']).toContain(r.timeOfDay);
      expect(habitSticker(r.emoji), r.id).toBeDefined();
      expect(r.blurb.length, r.id).toBeLessThanOrEqual(60);
      expect(r.blurb).toMatch(/\.$/);
    }
  });

  it('show at most five at a time, in three plain groups', () => {
    expect(ROUTINE_GROUPS.map((g) => g.label)).toEqual(['Every day', 'When you need it', 'Once a week']);
    for (const g of ROUTINE_GROUPS) {
      const n = ROUTINES.filter((r) => r.group === g.id).length;
      expect(n, g.id).toBeGreaterThanOrEqual(1);
      expect(n, g.id).toBeLessThanOrEqual(5);
    }
  });

  it('say when, how many and about how long', () => {
    const tidy = routineById('r-tidy')!;
    expect(routineMinutes(tidy)).toBe(5);
    expect(routineMeta(tidy)).toBe('Evening · 3 tasks · about 5 min');
    expect(routineMeta(routineById('r-morning')!, ['t-water', 't-face'])).toBe('Morning · 2 tasks · about 3 min');
    expect(routineMeta(routineById('r-admin')!)).toMatch(/^Every Saturday · 4 tasks · about \d+ min$/);
    const sunday = routineById('r-sunday')!;
    expect(routineDaysLabel(sunday)).toBe('Every Sunday');
    expect(routineMeta(sunday)).toMatch(/^Every Sunday · 5 tasks · about \d+ min$/);
    expect(routineDaysLabel(tidy)).toBeNull();
  });

  it('plant every task at the routine’s time of day (and Sunday reset on Sundays only)', () => {
    const body = routineById('r-body')!;
    const water = templateById('t-water')!;
    expect(water.timeOfDay).toBe('morning');
    expect(routineInput(body, water)).toMatchObject({ title: water.title, timeOfDay: 'anytime', schedule: { kind: 'daily' } });
    expect(routineInput(routineById('r-sunday')!, templateById('t-laundry')!)).toMatchObject({ timeOfDay: 'anytime', schedule: { kind: 'days', days: [0] } });
  });

  it('as onboarding picks: "r-sunday/t-laundry" names one routine task; anything else is ignored', () => {
    expect(routinePickId('r-sunday', 't-laundry')).toBe('r-sunday/t-laundry');
    expect(resolvePick('r-sunday/t-laundry')).toMatchObject({ routine: { id: 'r-sunday' }, template: { id: 't-laundry' } });
    expect(resolvePick('t-keys')).toMatchObject({ routine: null, template: { id: 't-keys' } });
    expect(resolvePick('r-sunday/t-keys')).toBeNull(); // not one of its tasks
    expect(resolvePick('r-nope/t-keys')).toBeNull();
    expect(resolvePick('t-nope')).toBeNull();
    expect(pickInput('r-sunday/t-plants')).toMatchObject({ schedule: { kind: 'days', days: [0] } });
    expect(pickInput('t-plants')).toMatchObject({ schedule: { kind: 'daily' }, timeOfDay: 'morning' });
  });
});

describe('adding tasks and taking them back', () => {
  it('adds each task once, skipping titles already in the plan', () => {
    useHabits.getState().addHabit({ title: 'Wash my face', emoji: '🛁', category: 'personal-care', size: 'tiny', timeOfDay: 'morning', schedule: { kind: 'daily' } });
    const r = routineById('r-morning')!;
    const added = addTasks(routineTasks(r).map((t) => routineInput(r, t)));
    expect(added.map((h) => h.title)).toEqual(['Drink a glass of water', 'Brush my teeth in the morning', 'Get dressed for the day']);
    expect(addTasks([routineInput(r, templateById('t-water')!)])).toEqual([]);
    expect(titles()).toHaveLength(4);
  });

  it('Undo removes only what it added, and keeps anything already checked off', () => {
    const added = addTasks([pickInput('t-keys')!, pickInput('t-plants')!]);
    completeHabit(added[0]!.id);
    expect(removeAdded(added.map((h) => h.id))).toBe(1);
    expect(titles()).toEqual(['Put my keys in the bowl']);
  });

  it('says when a new habit first shows up', () => {
    const [daily] = addTasks([pickInput('t-keys')!]);
    const [sunday] = addTasks([pickInput('r-sunday/t-plants')!]);
    expect(firstShowing(daily!, '2026-12-03')).toBe('today');
    expect(firstShowing(sunday!, '2026-12-03')).toBe('on Sunday');
    expect(firstShowing(sunday!, '2026-12-05')).toBe('tomorrow');
  });

  it('onboarding plants a routine’s picks with its time and days, and never twice', () => {
    const planted = plantFirstHabits({ picks: ['r-sunday/t-laundry', 'r-sunday/t-plants', 't-plants', 'nonsense'], custom: '', replace: [] });
    expect(planted).toHaveLength(2);
    expect(useHabits.getState().habits.map((h) => [h.title, h.schedule.kind])).toEqual([
      ['Start a load of laundry', 'days'],
      ['Water the plants', 'days'],
    ]);
  });
});

/* -------------------------------------------------------------- the sheet */

describe('the "Add a routine" sheet', () => {
  it('lists the tasks ticked, skips what is in the plan, unticks, and adds with one button (and Undo)', () => {
    useHabits.getState().addHabit({ title: 'Brush teeth', emoji: '🪥', category: 'personal-care', size: 'tiny', timeOfDay: 'evening', schedule: { kind: 'daily' } });
    const onClose = vi.fn();
    render(<RoutineSheet routine={routineById('r-wind-down')!} open onClose={onClose} />);
    const dialog = screen.getByRole('dialog', { name: 'Wind-down' });
    expect(within(dialog).getByText('Already in your plan')).toBeInTheDocument();
    const boxes = within(dialog).getAllByRole('checkbox');
    expect(boxes).toHaveLength(3);
    expect(boxes.every((b) => b.getAttribute('aria-checked') === 'true')).toBe(true);
    fireEvent.click(within(dialog).getByRole('checkbox', { name: /Put my phone away before bed/ }));
    expect(within(dialog).getByRole('checkbox', { name: /Put my phone away before bed/ })).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add 2 tasks' }));
    expect(onClose).toHaveBeenCalled();
    expect(titles()).toEqual(['Brush teeth', 'Dim the lights', 'Put a glass of water by my bed']);
    expect(useHabits.getState().habits.slice(1).every((h) => h.timeOfDay === 'evening')).toBe(true);
    const toast = useToasts.getState().toasts.at(-1)!;
    expect(toast).toMatchObject({ title: 'Added 2 tasks', body: 'Wind-down is on today’s list.', actionLabel: 'Undo' });
    act(() => toast.onAction!());
    expect(titles()).toEqual(['Brush teeth']);
  });

  it('with nothing ticked, the button says what to do; with everything in the plan, it only closes', () => {
    const r = routineById('r-tidy')!;
    const { unmount } = render(<RoutineSheet routine={r} open onClose={() => {}} />);
    for (const box of screen.getAllByRole('checkbox')) fireEvent.click(box);
    expect(screen.getByRole('button', { name: 'Tick at least one task' })).toBeDisabled();
    unmount();
    addTasks(routineTasks(r).map((t) => routineInput(r, t)));
    render(<RoutineSheet routine={r} open onClose={() => {}} />);
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    expect(screen.getByText('All of these are already in your plan.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Back to the routines' })).toBeInTheDocument();
  });
});

/* -------------------------------------------------------------- the page */

function Where() {
  const l = useLocation();
  return <p data-testid="where">{`${l.pathname}${l.search}`}</p>;
}

function renderLibrary(path = '/habits/new') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/habits/new" element={<HabitEditorScreen />} />
        <Route path="*" element={null} />
      </Routes>
      <Where />
    </MemoryRouter>,
  );
}

describe('the task library page (/habits/new)', () => {
  it('opens on the Suggested shelf; Add puts a task in the plan at once, and Undo takes it out', () => {
    useProfile.setState({ goals: ['organized'] });
    renderLibrary();
    expect(screen.getByRole('heading', { name: 'Add a tiny habit' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Suggested', pressed: true })).toBeInTheDocument();
    expect(screen.getByText('A few gentle ideas to start with')).toBeInTheDocument();
    const cards = screen.getAllByRole('button', { name: /^Add / });
    expect(cards).toHaveLength(6);
    fireEvent.click(screen.getByRole('button', { name: 'Add Tidy one surface' }));
    expect(titles()).toEqual(['Tidy one surface']);
    // "Add" became "In your plan": focus stays on the card
    expect(screen.getByRole('button', { name: /^Tidy one surface/ })).toHaveFocus();
    // the card stays where it was and says so (nothing jumps)
    expect(screen.getByText('In your plan')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add Tidy one surface' })).toBeNull();
    const toast = useToasts.getState().toasts.at(-1)!;
    expect(toast).toMatchObject({ title: 'Added to your plan', actionLabel: 'Undo' });
    act(() => toast.onAction!());
    expect(titles()).toEqual([]);
    expect(screen.getByRole('button', { name: 'Add Tidy one surface' })).toBeInTheDocument();
  });

  it('every card shows when, how long and the tiny version; its header opens the steps', () => {
    renderLibrary();
    fireEvent.click(screen.getByRole('button', { name: 'Sensory & calm', pressed: false }));
    expect(screen.getByText(/Sensory & calm · 11 tasks/)).toBeInTheDocument();
    const card = screen.getByRole('button', { name: /^Dim the lights/, expanded: false }).closest('li')!;
    expect(card).toHaveTextContent('Evening · 1 min');
    expect(card).toHaveTextContent('Tiny version: Turn off one bright light');
    fireEvent.click(within(card).getByRole('button', { name: /^Dim the lights/ }));
    expect(within(card).getByRole('button', { name: /^Dim the lights/ })).toHaveAttribute('aria-expanded', 'true');
    expect(within(card).getByText('Turn off the big light')).toBeVisible();
    expect(within(card).getByRole('link', { name: 'Change it before adding' })).toHaveAttribute('href', '/habits/new?write=1&from=t-dim');
  });

  it('search finds a task by its words; no match offers to write it as your own', () => {
    renderLibrary();
    const search = screen.getByRole('searchbox', { name: 'Search tasks' });
    fireEvent.change(search, { target: { value: 'keys' } });
    expect(screen.getByText(/^\d+ (task matches|tasks match) “keys”$/)).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Shelves' })).toBeNull();
    fireEvent.click(screen.getAllByRole('button', { name: /^Add / })[0]!);
    expect(titles()).toEqual(['Put my keys in the bowl']);
    fireEvent.change(search, { target: { value: 'feed the cat' } });
    expect(screen.getByText('No tasks match “feed the cat”')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Write “feed the cat” as my own' }));
    expect(screen.getByTestId('where')).toHaveTextContent('/habits/new?write=1&title=feed%20the%20cat');
    expect(screen.getByLabelText('What’s the tiny habit?')).toHaveValue('feed the cat');
  });

  it('"Write my own" opens the editor, and "Change it before adding" fills it from the task', () => {
    renderLibrary();
    fireEvent.click(screen.getByRole('button', { name: 'Write my own' }));
    expect(screen.getByTestId('where')).toHaveTextContent('/habits/new?write=1');
    expect(screen.getByLabelText('What’s the tiny habit?')).toHaveValue('');
    cleanup();
    renderLibrary('/habits/new?write=1&from=t-keys');
    expect(screen.getByLabelText('What’s the tiny habit?')).toHaveValue('Put my keys in the bowl');
    expect(screen.getByLabelText('Tiny version (optional)')).toHaveValue('Put my keys by the door');
    expect(screen.getByLabelText('Step 1')).toHaveValue('Pick up my keys');
  });

  it('the Routines tab lists the routines in groups; each opens its sheet', () => {
    renderLibrary('/habits/new?tab=routines');
    for (const g of ['Every day', 'When you need it', 'Once a week']) expect(screen.getByRole('region', { name: g })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'See the 4 tasks in Morning launch' }));
    const dialog = screen.getByRole('dialog', { name: 'Morning launch' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add 4 tasks' }));
    expect(titles()).toEqual(['Drink a glass of water', 'Wash my face', 'Brush my teeth in the morning', 'Get dressed for the day']);
    expect(screen.getByRole('button', { name: 'All in your plan · See the tasks in Morning launch' })).toBeInTheDocument();
  });
});
