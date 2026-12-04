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
import { grewLine, stageUpLine, tendLine, ISLET_LINES, ISLETS_LINE, ROOTED_MANY_LINE, bloomLine, rootedLine, SPOKEN_CAP } from '@/features/home/lines/islands';
import { PLANT_SPOTS, PLANT_STAGES, type PlantSpecies } from '@/game/rules/rooted';
import { GROWN_DAYS, hasText, plantHas } from '@/game/rules/growth';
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

describe('the habit page without the 3D world', () => {
  it('still names the plant, and offers no Show me (there is no island to show)', async () => {
    const { useWorldStatus } = await import('@/app/worldStatus');
    const h = useHabits.getState().addHabit(input('Walk'));
    useWorldStatus.getState().markFailed();
    render(
      <MemoryRouter>
        <PlantHeader habit={useHabits.getState().habits.find((x) => x.id === h.id)!} />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Its plant: young birch · seedling' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Show me on the island' })).toBeNull();
    useWorldStatus.setState({ failed: false });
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
    expect(within(waiting).queryByRole('button', { name: /^Show me/ })).toBeNull(); // nothing to show on the island yet
    // (b8 stories) every row, waiting or resting too, opens its plant's story
    expect(within(waiting).getByRole('button', { name: 'The story of “Habit 11”' })).toBeInTheDocument();
    const resting = screen.getByRole('region', { name: 'Resting' });
    expect(within(resting).getByRole('listitem')).toHaveTextContent('Habit 2');
    expect(within(resting).getByRole('listitem')).toHaveTextContent('young birch · seedling · 3 days done · its habit is archived');
    expect(screen.queryByText(/missed|streak/i)).toBeNull();
  });
});

describe('Mallow’s lines about plants (VOICE.md)', () => {
  const species: PlantSpecies[] = ['reeds', 'birch', 'lavender', 'moonflower', 'berry', 'shrub'];
  // a typical name, a long one, and one with a straight apostrophe (people type them)
  const NAMES = ['Drink a glass of water', 'Put the clean laundry away before dinner, one basket', 'Call Mom\'s friend'];
  const all = () => [
    ...Object.values(ISLET_LINES),
    ISLETS_LINE,
    ROOTED_MANY_LINE,
    ...NAMES.flatMap((n) =>
      species.flatMap((s) => [rootedLine(n, s), bloomLine(n, s), stageUpLine(n, s, 'leafy')!, stageUpLine(n, s, 'bud')!, ...PLANT_STAGES.flatMap((st) => [0, 1, 2].map((k) => tendLine(n, s, st, k)))]),
    ),
    // b8: what each done day grew, for every kind and every day up to the bloom (and the counts after)
    ...NAMES.flatMap((n) => species.flatMap((s) => Array.from({ length: GROWN_DAYS + 3 }, (_, d) => grewLine(n, s, d)).filter((l): l is string => !!l))),
    ...NAMES.flatMap((n) => species.flatMap((s) => [0, 3, 9, 13].map((d) => tendLine(n, s, d < 7 ? 'seedling' : 'leafy', 0, d, false)))),
  ];

  it('fit the speech chip for any name: at most 56 characters (most 45 or fewer), one “!”, typographic quotes', () => {
    const lines = all();
    for (const line of lines) {
      expect(line.length, line).toBeLessThanOrEqual(SPOKEN_CAP);
      expect((line.match(/!/g) ?? []).length, line).toBeLessThanOrEqual(1);
      expect(line, line).not.toMatch(/['"]/);
      expect(line, line).toMatch(/[.!?…”]$/);
      expect(line, line).not.toMatch(/\bMallow\b/);
    }
    // the lines without a name are short (45 or fewer); a template's own words are about 30 characters plus the name
    for (const line of [...Object.values(ISLET_LINES), ISLETS_LINE, ROOTED_MANY_LINE]) expect(line.length, line).toBeLessThanOrEqual(45);
    const templates = species.flatMap((s) => [
      rootedLine('X', s),
      bloomLine('X', s),
      stageUpLine('X', s, 'leafy')!,
      stageUpLine('X', s, 'bud')!,
      ...PLANT_STAGES.flatMap((st) => [0, 1, 2].map((k) => tendLine('X', s, st, k))),
      ...Array.from({ length: GROWN_DAYS }, (_, d) => grewLine('X', s, d + 1)).filter((l): l is string => !!l),
    ]);
    for (const line of templates) expect(line.length - '“X”'.length, line).toBeLessThanOrEqual(32);
  });

  it('never use hype, guilt, therapy-speak or ask the person to do something', () => {
    for (const line of all()) {
      expect(line, line).not.toMatch(/amazing|proud|deserve|journey|self-?care|streak|miss|lost|forg[eo]t|cheer|wilt|you should|don’t forget|\?/i);
    }
  });

  it('name the plant after its habit, in quotes; a name too long for the chip falls back to the plant’s kind', () => {
    expect(stageUpLine('Morning walk', 'birch', 'leafy')).toBe('“Morning walk” has five leaves now.');
    expect(rootedLine('Drink a glass of water', 'reeds')).toBe('“Drink a glass of water” has roots now.');
    expect(tendLine('Put the clean laundry away before dinner, one basket', 'berry', 'bloom', 0)).toBe('I counted 22 berries on the berry bush.');
    expect(stageUpLine('Call Mom\'s friend', 'shrub', 'bud')).toBe('“Call Mom’s friend” has a bud now. It is closed.');
  });

  it('quote the real counts the island draws (a bloom’s catkins, stems, flowers and berries; b8: every bud it grew)', () => {
    expect(tendLine('Walk', 'birch', 'bloom', 0)).toBe('I counted 22 catkins on “Walk”.');
    expect(hasText(plantHas('birch', 66)[0]!)).toBe('22 golden catkins');
    expect(tendLine('Breathe', 'lavender', 'bloom', 0)).toBe(`I counted ${plantHas('lavender', 66)[0]!.n} stems on “Breathe”.`);
    expect(tendLine('Moon', 'moonflower', 'bloom', 0)).toBe('I counted twelve flowers on “Moon”.');
    expect(tendLine('Pond', 'reeds', 'bloom', 1)).toBe('Done. I told “Pond”.');
    expect(tendLine('Pond', 'reeds', 'bloom', 0)).toBe('“Pond” has six lilies open.');
    expect(stageUpLine('Breathe', 'lavender', 'leafy')).toBe('“Breathe” has five leaves now.');
    expect(stageUpLine('Drink water', 'reeds', 'rooted')).toBeNull(); // rooting and blooming have their own cards
  });

  it('(b8) say the one thing the plant grew that day, with its real count; nothing for a plant waiting for its card', () => {
    expect(grewLine('Read', 'birch', 4)).toBe('New leaf on “Read”. The fourth one.');
    expect(grewLine('Read', 'birch', 10)).toBe('New leaf on “Read”. The eighth one.');
    expect(grewLine('Read', 'birch', 3)).toBe('“Read” is a little taller today.');
    expect(grewLine('Read', 'birch', 17)).toBe('The bud on “Read” is bigger today.');
    expect(grewLine('Breathe', 'lavender', 23)).toBe('A new stem on “Breathe”. Six now.');
    expect(grewLine('Breathe', 'lavender', 24)).toBe('New leaves on “Breathe”. Very small.');
    expect(grewLine('Drink water', 'reeds', 22)).toBe('A new reed on “Drink water”. Five now.');
    expect(grewLine('Drink water', 'reeds', 23)).toBe('A new lily pad on “Drink water”. It floats.');
    expect(grewLine('Eat fruit', 'berry', 23)).toBe('One more green berry on “Eat fruit”.');
    // a stage's first day has its own line or card; nothing grows after the bloom
    for (const d of [0, 7, 14, 21, 66, 80]) expect(grewLine('Read', 'birch', d)).toBeNull();
    // a check that didn't grow it (held for its card) says a stage line, with the real count
    expect(tendLine('Read', 'birch', 'leafy', 0, 12, false)).toBe('I counted the leaves on “Read”. Ten.');
    const t = (o: Partial<Tended>): Tended => ({ n: 3, habitId: 'h', name: 'Read', species: 'birch', stage: 'seedling', stageUp: false, walked: true, days: 4, grew: true, ...o });
    const speaking = Array.from({ length: 30 }, (_, n) => t({ n })).find((x) => lineForTend(x, false));
    expect(lineForTend(speaking!, false)).toBe('New leaf on “Read”. The fourth one.');
    expect(lineForTend({ ...speaking!, grew: false }, false)).not.toMatch(/new leaf/);
  });

  it('a new stage always gets its line; an ordinary tend now and then; Calm mode keeps only the stage lines', () => {
    const t = (o: Partial<Tended>): Tended => ({ n: 1, habitId: 'h', name: 'Morning walk', species: 'birch', stage: 'leafy', stageUp: false, walked: true, ...o });
    expect(lineForTend(t({ stageUp: true }), true)).toBe('“Morning walk” has five leaves now.');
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
    act(() => publishTended({ habitId: 'h', name: 'Morning walk', species: 'birch', stage: 'bud', stageUp: true, walked: true }));
    act(() => void vi.advanceTimersByTime(2000));
    expect(say).not.toHaveBeenCalled();
    busy = false;
    act(() => void vi.advanceTimersByTime(300));
    expect(say).toHaveBeenCalledWith('“Morning walk” has a bud now. It is closed.');
  });

  it('a line only held by a toast or a card uses none of the patience; a stale one is skipped (b4 round 2)', () => {
    vi.useFakeTimers();
    const say = vi.fn();
    let busy = true;
    let held = true;
    render(<PlantTendLines say={say} lineBusy={() => busy} lineHeld={() => held} />);
    act(() => publishTended({ habitId: 'h', name: 'Morning walk', species: 'birch', stage: 'leafy', stageUp: true, walked: true }));
    // 40 s of the other line held (toasts, the bag's card), then 10 s of it showing: still waiting, not skipped
    act(() => void vi.advanceTimersByTime(40_000));
    held = false;
    act(() => void vi.advanceTimersByTime(10_000));
    expect(say).not.toHaveBeenCalled();
    busy = false;
    act(() => void vi.advanceTimersByTime(300));
    expect(say).toHaveBeenCalledWith('“Morning walk” has five leaves now.');
    // a line still waiting after 2 minutes is stale: skipped
    say.mockClear();
    busy = true;
    held = true;
    act(() => publishTended({ habitId: 'h', name: 'Morning walk', species: 'birch', stage: 'bud', stageUp: true, walked: true }));
    act(() => void vi.advanceTimersByTime(125_000));
    busy = false;
    act(() => void vi.advanceTimersByTime(1_000));
    expect(say).not.toHaveBeenCalled();
  });
});
