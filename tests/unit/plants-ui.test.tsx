/**
 * Habit plants on screen (plants batch): the Today row's chip (a spoken name, no numbers, the row's taps unchanged),
 * the habit page's header (its plant, days done stated literally, Show me on the island → Home's camera), the Plants
 * page's waiting and resting groups, and Mallow's tend lines (VOICE.md: literal, short, the real counts; stage lines
 * always, others now and then, Calm mode fewer; never over another line).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { HabitRow } from '@/features/home/HabitRow';
import { PlantHeader } from '@/features/plants/PlantHeader';
import { lineForTend, PlantTendLines, tendSpeaks } from '@/features/plants/PlantTendLines';
import { publishTended, type Tended } from '@/features/plants/tendState';
import { RootedHabits } from '@/features/garden/RootedHabits';
import { stageUpLine, tendLine, ISLET_LINES, ISLETS_LINE, ROOTED_MANY_LINE, bloomLine, rootedLine } from '@/features/home/lines/islands';
import { BLOOM_PARTS, PLANT_SPOTS, PLANT_STAGES, type PlantSpecies } from '@/game/rules/rooted';
import { useIslandFocus } from '@/game/scene/islandFocus';
import { useHabits, type Habit, type HabitInput } from '@/stores/habitStore';
import { useIslands } from '@/stores/islandStore';
import { useSettings } from '@/stores/settingsStore';
import { addDays } from '@/utils/time';

const days = (n: number, last: string) => Array.from({ length: n }, (_, i) => addDays(last, -(n - 1 - i)));
const input = (title: string, over: Partial<HabitInput> = {}): HabitInput => ({ title, emoji: '🚶', category: 'movement', size: 'small', timeOfDay: 'anytime', schedule: { kind: 'daily' }, ...over });
function doneDays(h: Habit, n: number) {
  for (const d of days(n, '2026-12-02')) useHabits.getState().setCompletion(`habit:${h.id}:${d}`, { key: `habit:${h.id}:${d}`, habitId: h.id, dateKey: d, at: '', xp: 5, lowEnergy: false });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-03T10:00:00Z'));
  useHabits.setState({ habits: [], completions: {}, stepChecks: {}, restDays: [] });
  useIslands.setState({ islets: [], plants: [], young: [] });
  useSettings.setState({ calm: { lowStim: false, fewerSurprises: false } });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('the Today row’s plant', () => {
  it('shows its stage by name, with no numbers, and leaves the row’s check exactly as it was', async () => {
    const h = useHabits.getState().addHabit(input('Morning walk'));
    doneDays(h, 9);
    render(
      <ul>
        <HabitRow habit={useHabits.getState().habits[0]!} done={false} day="2026-12-03" />
      </ul>,
    );
    const chip = await screen.findByRole('img', { name: 'Its plant: young birch, leafy' });
    expect(chip.textContent).not.toMatch(/\d/);
    expect(chip).toHaveClass('pointer-events-none');
    expect(screen.getByRole('button', { name: 'Complete Morning walk' })).toBeInTheDocument();
  });
});

describe('the habit page’s plant', () => {
  const page = (h: Habit) =>
    render(
      <MemoryRouter initialEntries={[`/habits/${h.id}/edit`]}>
        <Routes>
          <Route path="/habits/:id/edit" element={<PlantHeader habit={h} />} />
          <Route path="/" element={<p>Home</p>} />
        </Routes>
      </MemoryRouter>,
    );

  it('names it, states the days done, and Show me on the island asks Home’s camera to frame it', () => {
    const h = useHabits.getState().addHabit(input('Morning walk'));
    doneDays(h, 9);
    page(useHabits.getState().habits[0]!);
    expect(screen.getByRole('heading', { name: 'Its plant: young birch · leafy' })).toBeInTheDocument();
    expect(screen.getByText('9 days done')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show me on the island' }));
    expect(useIslandFocus.getState().focus).toEqual({ kind: 'plant', id: h.id });
    expect(screen.getByText('Home')).toBeInTheDocument();
  });

  it('says when a plant not done yet was planted; a waiting or resting plant says so (no Show me)', () => {
    const habits = Array.from({ length: PLANT_SPOTS + 1 }, (_, i) => useHabits.getState().addHabit(input(`Habit ${i}`)));
    const last = useHabits.getState().habits.at(-1)!;
    page(last);
    expect(screen.getByText(/^Planted /)).toBeInTheDocument();
    expect(screen.getByText('Every spot on the island is taken. It goes there when one is free.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Show me on the island' })).toBeNull();
    cleanup();
    useHabits.getState().archiveHabit(habits[0]!.id);
    page(useHabits.getState().habits[0]!);
    expect(screen.getByText('It rests off the island while this habit is archived. Restore the habit to plant it again.')).toBeInTheDocument();
  });
});

describe('the Plants page', () => {
  it('lists the plants waiting for a spot and the resting ones after the island, plainly', () => {
    // twelve habits, one archived: ten on the island, one waiting for a spot, one resting
    const habits = Array.from({ length: PLANT_SPOTS + 2 }, (_, i) => useHabits.getState().addHabit(input(`Habit ${i}`)));
    doneDays(habits[2]!, 3);
    useHabits.getState().archiveHabit(habits[2]!.id);
    render(
      <MemoryRouter>
        <RootedHabits />
      </MemoryRouter>,
    );
    expect(within(screen.getByRole('region', { name: 'On the island' })).getAllByRole('listitem')).toHaveLength(PLANT_SPOTS);
    const waiting = screen.getByRole('region', { name: 'Waiting for a spot' });
    expect(within(waiting).getByRole('listitem')).toHaveTextContent('Habit 11');
    expect(within(waiting).queryByRole('button')).toBeNull(); // nothing to show on the island yet
    const resting = screen.getByRole('region', { name: 'Resting' });
    expect(within(resting).getByRole('listitem')).toHaveTextContent('Habit 2');
    expect(within(resting).getByRole('listitem')).toHaveTextContent('young birch · seedling · 3 days done · its habit is archived');
    expect(screen.queryByText(/missed|streak/i)).toBeNull();
  });
});

describe('Mallow’s lines about plants (VOICE.md)', () => {
  const species: PlantSpecies[] = ['reeds', 'birch', 'lavender', 'moonflower', 'berry', 'shrub'];
  const all = () => [
    ...Object.values(ISLET_LINES),
    ISLETS_LINE,
    ROOTED_MANY_LINE,
    ...species.flatMap((s) => [rootedLine('Drink water', s), stageUpLine(s, 'leafy')!, stageUpLine(s, 'bud')!, ...PLANT_STAGES.flatMap((st) => [0, 1, 2].map((k) => tendLine(s, st, k)))]),
    bloomLine('Drink water'),
  ];

  it('are short, plain and calm: under 60 characters, at most one exclamation mark, no hype or guilt words', () => {
    for (const line of all()) {
      expect(line.length, line).toBeLessThanOrEqual(60);
      expect((line.match(/!/g) ?? []).length, line).toBeLessThanOrEqual(1);
      expect(line, line).not.toMatch(/amazing|proud|deserve|journey|self-care|streak|missed|don’t forget|crush/i);
    }
  });

  it('quote the real counts the island draws (a bloom’s catkins, stems, flowers and berries)', () => {
    expect(tendLine('birch', 'bloom', 0)).toBe('The birch has seven catkins. I counted twice.');
    expect(tendLine('berry', 'bloom', 0)).toBe('The berry bush has eleven berries. I did not eat any.');
    expect(BLOOM_PARTS).toEqual({ reeds: 1, birch: 7, lavender: 9, moonflower: 3, berry: 11, shrub: 5 });
    expect(stageUpLine('lavender', 'leafy')).toBe('The lavender has five leaves now. I counted.');
    expect(stageUpLine('reeds', 'rooted')).toBeNull(); // rooting and blooming have their own cards
  });

  it('a new stage always gets its line; an ordinary tend now and then; Calm mode keeps only the stage lines', () => {
    const t = (o: Partial<Tended>): Tended => ({ n: 1, habitId: 'h', species: 'birch', stage: 'leafy', stageUp: false, walked: true, ...o });
    expect(lineForTend(t({ stageUp: true }), true)).toBe('The birch has five leaves now. I counted.');
    const ordinary = Array.from({ length: 30 }, (_, n) => t({ n }));
    const said = ordinary.filter((x) => lineForTend(x, false) !== null);
    expect(said.length).toBeGreaterThan(4);
    expect(said.length).toBeLessThan(20);
    expect(said.every((x) => tendSpeaks(x))).toBe(true);
    expect(ordinary.every((x) => lineForTend(x, true) === null)).toBe(true);
    // the plant only sparkled (no walk): nothing to say unless it reached a new stage
    expect(ordinary.every((x) => lineForTend({ ...x, walked: false }, false) === null)).toBe(true);
  });

  it('wait for another line to end before speaking, and never cut it off', () => {
    vi.useFakeTimers();
    const say = vi.fn();
    let busy = true;
    render(<PlantTendLines say={say} lineBusy={() => busy} />);
    act(() => publishTended({ habitId: 'h', species: 'birch', stage: 'bud', stageUp: true, walked: true }));
    act(() => void vi.advanceTimersByTime(2000));
    expect(say).not.toHaveBeenCalled();
    busy = false;
    act(() => void vi.advanceTimersByTime(300));
    expect(say).toHaveBeenCalledWith('There is a bud on the birch. It is still closed.');
  });
});
