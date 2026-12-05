/**
 * Bond moments, the Memory Jar + monthly Memory Book, and the Monday "Week in bloom" card.
 * Rules: the bond never decreases; milestones unlock small things; the favorite is the most-used care;
 * notes stay on this device and the tuck-in offer comes at most once a day; the month book only counts;
 * the week card shows once a week and never alongside the welcome back.
 */
import { createElement, type ReactNode } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { gameEvents } from '@/game/core/events';
import {
  ALL_BOND_LINES,
  BOND_MILESTONES,
  BOND_TRICKS,
  CARE_ACTIONS,
  CARE_CLIP_MS,
  FAVORITE_LINES,
  HAPPY_MEMORY_LINE,
  bondLevel,
  emptyBond,
  favoriteAction,
  mergeBond,
  recordCare,
  type BondSnapshot,
} from '@/game/rules/bond';
import type { CareAction } from '@/game/rules/care';
import { ACTION_NAMES } from '@/game/pet/PetRig';
import { useStage } from '@/game/scene/stageStore';
import { bondIdleTick, installBond } from '@/game/services/bond';
import { todayKey } from '@/game/services/progression';
import { useToasts } from '@/design-system';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { CareDock } from '@/features/home/CareDock';
import { WelcomeBack } from '@/features/home/WelcomeBack';
import { WeekCard } from '@/features/home/WeekCard';
import { MemoryBook } from '@/features/memories/MemoryBook';
import {
  WEEK_THEMES,
  bookMonths,
  bookShareText,
  fewNotes,
  monthBook,
  showedUpLine,
  weekCardDecision,
  weekRecap,
  type WeekCardInput,
} from '@/features/memories/recap';
import { BOND_STORE_KEY, useBond } from '@/stores/bondStore';
import { completionKey, useHabits, type Completion } from '@/stores/habitStore';
import { MEMORY_STORE_KEY, pickHappyMemory, tuckNoteDue, useMemories, weekStartOf, type MemoryNote } from '@/stores/memoryStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { addDays } from '@/utils/time';
import { seededRandom } from '@/utils/id';
// moment batch: one celebration at a time — a later visit starts after the first one's calm gap
import { __resetSequence as laterVisit } from '@/features/home/moments/sequence';

const HOUR = 3_600_000;
const NOON = Date.parse('2026-11-30T12:00:00Z');

function resetAll() {
  localStorage.clear();
  gameEvents.clear();
  useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0, motion: 'full' });
  useBond.getState().reset();
  useMemories.getState().reset();
  useToasts.getState().clear();
  usePetLineStore.setState({ text: null });
  usePet.getState().reset();
  useHabits.getState().reset();
  useProgress.getState().reset();
  useProfile.getState().reset();
  useProfile.setState({ onboarded: true, tutorialDone: true, petName: 'Mallow' });
  useStage.setState({ view: 'home', cinematic: null, queued: [] });
}

const sum = (c: Record<CareAction, number>) => CARE_ACTIONS.reduce((n, a) => n + c[a], 0);

/** `n` care moments of one kind, each a full cooldown apart (so each grows the bond). */
function careTimes(s: BondSnapshot, action: CareAction, n: number, start: number, gapMs = 5 * HOUR) {
  let state = s;
  let t = start;
  const steps = [];
  for (let i = 0; i < n; i += 1) {
    const step = recordCare(state, action, true, t);
    steps.push(step);
    state = step.next;
    t += gapMs;
  }
  return { state, steps, t };
}

// ------------------------------------------------------------------ bond rules

describe('bond rules', () => {
  it('never decreases, whatever happens', () => {
    const rand = seededRandom(7);
    let s = emptyBond();
    let t = NOON;
    for (let i = 0; i < 600; i += 1) {
      const action = CARE_ACTIONS[Math.floor(rand() * CARE_ACTIONS.length)]!;
      t += Math.floor(rand() * 3 * HOUR);
      const { next } = recordCare(s, action, rand() < 0.8, t);
      expect(next.points).toBeGreaterThanOrEqual(s.points);
      for (const a of CARE_ACTIONS) expect(next.counts[a]).toBeGreaterThanOrEqual(s.counts[a]);
      expect(sum(next.counts)).toBe(sum(s.counts) + 1);
      for (const m of s.milestones) expect(next.milestones).toContain(m);
      for (const tr of s.tricks) expect(next.tricks).toContain(tr);
      s = next;
    }
    expect(s.points).toBeGreaterThan(50);
  });

  it('grows once per care cooldown, however fast the taps come', () => {
    let s = emptyBond();
    for (let i = 0; i < 20; i += 1) s = recordCare(s, 'pat', true, NOON + i * 1000).next; // 20 pats in 20 seconds
    expect(s.counts.pat).toBe(20);
    expect(s.points).toBe(1);
    s = recordCare(s, 'pat', true, NOON + 11 * 60_000).next; // pat's cooldown is 10 minutes
    expect(s.points).toBe(2);
    s = recordCare(s, 'water', false, NOON + 2 * HOUR).next; // a repeat the pet store didn't reward
    expect(s.points).toBe(2);
  });

  it('unlocks one small, lovely thing per milestone', () => {
    const { state, steps } = careTimes(emptyBond(), 'water', 200, NOON);
    const reachedAt = steps.flatMap((st) => st.reached.map((m) => [st.next.points, m] as const));
    expect(reachedAt.map(([p]) => p)).toEqual([10, 25, 50, 100, 200]);
    expect(BOND_MILESTONES.map((m) => m.at)).toEqual([10, 25, 50, 100, 200]);
    // 10: the favorite care's special reaction (the heart hug); then a new trick each time
    expect(reachedAt[0]![1].unlock).toEqual({ kind: 'favorite' });
    expect(reachedAt.slice(1).map(([, m]) => (m.unlock.kind === 'trick' ? m.unlock.trick : null))).toEqual(['twirl', 'peekaboo', 'sniff', 'bow']);
    expect(state.tricks).toEqual(['adore', 'twirl', 'peekaboo', 'sniff', 'bow']);
    expect(state.milestones).toEqual([10, 25, 50, 100, 200]);
    // each moment happens once
    const again = recordCare(state, 'water', true, NOON + 10_000 * HOUR);
    expect(again.reached).toEqual([]);
  });

  it('the favorite is the most-used care, and a tie keeps the current favorite', () => {
    expect(favoriteAction({})).toBeNull();
    expect(favoriteAction({ water: 2, play: 5, pat: 1 })).toBe('play');
    expect(favoriteAction({ water: 3, play: 3 }, 'play')).toBe('play');
    expect(favoriteAction({ water: 3, play: 3 }, null)).toBe('water');
    let s = emptyBond();
    for (let i = 0; i < 3; i += 1) s = recordCare(s, 'sunlight', true, NOON + i * 3 * HOUR).next;
    for (let i = 0; i < 3; i += 1) s = recordCare(s, 'play', true, NOON + i * 3 * HOUR).next;
    expect(s.favorite).toBe('sunlight');
    s = recordCare(s, 'play', true, NOON + 20 * HOUR).next;
    expect(s.favorite).toBe('play');
  });

  it('merging an older copy (another tab, storage) never shrinks it', () => {
    const big = careTimes(emptyBond(), 'water', 30, NOON).state;
    const small = careTimes(emptyBond(), 'pat', 4, NOON).state;
    const merged = mergeBond(big, small);
    expect(merged.points).toBe(30);
    expect(merged.counts.water).toBe(30);
    expect(merged.counts.pat).toBe(4);
    expect(merged.milestones).toEqual([10, 25]);
    expect(merged.tricks).toEqual(['adore', 'twirl']);
    expect(mergeBond(big, 'garbage').points).toBe(30);
    expect(mergeBond(big, { points: -5, milestones: [999], tricks: ['nope'] })).toEqual(mergeBond(big, {}));
  });

  it('a stale copy read back from storage never lowers the store', async () => {
    resetAll();
    for (let i = 0; i < 12; i += 1) useBond.getState().record('water', true, NOON + i * 2 * HOUR);
    expect(useBond.getState().points).toBe(12);
    localStorage.setItem(BOND_STORE_KEY, JSON.stringify({ state: { ...emptyBond(), points: 3 }, version: 1 }));
    await useBond.persist.rehydrate();
    expect(useBond.getState().points).toBe(12);
    expect(useBond.getState().milestones).toEqual([10]);
  });

  it('names the bond by its last milestone and fills toward the next one', () => {
    expect(bondLevel(0)).toMatchObject({ name: 'New friends', ratio: 0 });
    expect(bondLevel(10).name).toBe('Good friends');
    expect(bondLevel(30)).toMatchObject({ name: 'Cozy buddies', next: expect.objectContaining({ at: 50 }) });
    expect(bondLevel(30).ratio).toBeCloseTo(5 / 25);
    expect(bondLevel(500)).toMatchObject({ name: 'Forever friends', next: null, ratio: 1, overall: 1 });
    // the bar drawn from `overall` only ever fills, even across a milestone
    let prev = -1;
    for (let p = 0; p <= 260; p += 1) {
      const { overall } = bondLevel(p);
      expect(overall).toBeGreaterThanOrEqual(prev);
      prev = overall;
    }
    expect(bondLevel(10).overall).toBeCloseTo(1 / 5);
    expect(bondLevel(100).overall).toBeCloseTo(4 / 5);
  });

  it('every trick is a real clip on the companion rig', () => {
    for (const t of BOND_TRICKS) expect(ACTION_NAMES as readonly string[]).toContain(t);
  });

  it('copy stays gentle: no guilt, no streaks, no misses', () => {
    const banned = /\bmiss|streak|fail|lonely|\bsad\b|guilt|behind|lost|forgot|hungry|sick|don['’]t break/i;
    const copy = [...ALL_BOND_LINES, ...WEEK_THEMES.map((t) => t.label)];
    for (const line of copy) expect(line).not.toMatch(banned);
    expect(copy.length).toBeGreaterThan(30);
  });
});

// ------------------------------------------------------------------ bond service

describe('bond service', () => {
  let clock = NOON;
  let path = '/';
  let uninstall: (() => void) | null = null;

  beforeEach(() => {
    resetAll();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
    clock = NOON;
    path = '/';
    uninstall = installBond({ now: () => clock, pathname: () => path, random: () => 0, idle: false });
  });
  afterEach(() => {
    uninstall?.();
    vi.useRealTimers();
  });

  const care = (action: CareAction, times = 1, gapMs = 5 * HOUR) => {
    for (let i = 0; i < times; i += 1) {
      clock += gapMs;
      gameEvents.emit('care:done', { action, rewarded: true });
    }
  };
  const toastTitles = () => useToasts.getState().toasts.map((t) => t.title);

  it('care moments grow the bond; a milestone gets a toast, its trick and a new line', () => {
    care('water', 9);
    expect(useBond.getState().points).toBe(9);
    expect(toastTitles()).toEqual([]);
    care('water');
    expect(useBond.getState().points).toBe(10);
    expect(toastTitles()).toContain('Good friends!');
    expect(useToasts.getState().toasts.at(-1)?.body).toBe('Mallow has a favorite kind of care now: water. Watch for little hearts.');
    // the heart hug waits for the watering animation to finish
    expect(useStage.getState().queued).toEqual([]);
    act(() => vi.advanceTimersByTime(CARE_CLIP_MS.water));
    expect(useStage.getState().queued).toContain('adore');
    expect(usePetLineStore.getState().text).toBe(BOND_MILESTONES[0]!.line);
  });

  it('after the first milestone, the favorite care gets a heart hug and a favorite line', () => {
    care('water', 10);
    act(() => vi.advanceTimersByTime(5000));
    useStage.setState({ queued: [] });
    care('water');
    act(() => vi.advanceTimersByTime(CARE_CLIP_MS.water));
    expect(useStage.getState().queued).toEqual(['adore']);
    expect(FAVORITE_LINES.water).toContain(usePetLineStore.getState().text);
    // another kind of care is just care
    useStage.setState({ queued: [] });
    care('sunlight');
    act(() => vi.advanceTimersByTime(5000));
    expect(useStage.getState().queued).toEqual([]);
  });

  it('a tuck-in reaction plays right away (before sleep), never as a wake-up later', () => {
    care('tuck', 10);
    expect(useStage.getState().queued).toEqual(['adore']);
  });

  it('a reaction never wakes a sleeping companion or interrupts a cinematic', () => {
    care('water', 9);
    care('water');
    usePet.getState().setAsleep(true);
    act(() => vi.advanceTimersByTime(CARE_CLIP_MS.water));
    expect(useStage.getState().queued).toEqual([]);
  });

  it('shows unlocked idle tricks only on Home, awake, and never with reduced motion', () => {
    useBond.setState({ points: 30, milestones: [10, 25], tricks: ['adore', 'twirl'], favorite: 'water' });
    clock += 200_000;
    act(() => bondIdleTick());
    expect(useStage.getState().queued).toEqual(['twirl']); // the heart hug is the favorite's, not an idle trick
    useStage.setState({ queued: [] });
    usePetLineStore.setState({ text: null });
    clock += 200_000;
    useSettings.getState().set({ motion: 'reduced' });
    act(() => bondIdleTick());
    expect(useStage.getState().queued).toEqual([]);
    expect(usePetLineStore.getState().text).toBeTruthy(); // a line instead
    useSettings.getState().set({ motion: 'full' });
    useStage.setState({ view: 'focus', queued: [] });
    clock += 200_000;
    act(() => bondIdleTick());
    expect(useStage.getState().queued).toEqual([]);
  });

  it('a heavy check-in offers a happy memory once a day, only when the jar has one', () => {
    gameEvents.emit('mood:logged', { mood: 'sad' });
    act(() => vi.advanceTimersByTime(3000));
    expect(toastTitles()).toEqual([]); // empty jar: nothing to offer
    const today = todayKey(new Date(clock));
    useMemories.getState().addNote(addDays(today, -3), 'Pancakes in the sun with Mallow.');
    gameEvents.emit('mood:logged', { mood: 'happy' });
    act(() => vi.advanceTimersByTime(3000));
    expect(toastTitles()).toEqual([]); // only heavier moods
    gameEvents.emit('mood:logged', { mood: 'anxious' });
    act(() => vi.advanceTimersByTime(3000));
    expect(toastTitles()).toEqual(['Want to read a happy memory?']);
    expect(usePetLineStore.getState().text).toBe(HAPPY_MEMORY_LINE);
    act(() => useToasts.getState().toasts[0]!.onAction!());
    expect(useToasts.getState().toasts.at(-1)?.body).toBe('“Pancakes in the sun with Mallow.”');
    useToasts.getState().clear();
    gameEvents.emit('mood:logged', { mood: 'tired' });
    act(() => vi.advanceTimersByTime(3000));
    expect(toastTitles()).toEqual([]); // once a day
  });

  it('the offer waits for Home: never over the mood screen, never over another dialog', () => {
    useMemories.getState().addNote(addDays(todayKey(new Date(clock)), -2), 'Sunlight on the kitchen floor.');
    useStage.setState({ view: 'hidden' }); // the mood screen has no 3D world
    gameEvents.emit('mood:logged', { mood: 'overwhelmed' });
    act(() => vi.advanceTimersByTime(10_000));
    expect(toastTitles()).toEqual([]);
    const modal = document.createElement('div');
    modal.setAttribute('aria-modal', 'true');
    document.body.appendChild(modal);
    act(() => useStage.setState({ view: 'home' }));
    act(() => vi.advanceTimersByTime(5000));
    expect(toastTitles()).toEqual([]);
    modal.remove();
    useProgress.setState({ pendingEvolution: 3 }); // an evolution is about to play (it clears toasts)
    act(() => vi.advanceTimersByTime(6000));
    expect(toastTitles()).toEqual([]);
    useProgress.setState({ pendingEvolution: null });
    act(() => vi.advanceTimersByTime(2100));
    expect(toastTitles()).toEqual(['Want to read a happy memory?']);
    expect(useMemories.getState().happyOfferedOn).toBe(todayKey(new Date(clock)));
  });
});

// ------------------------------------------------------------------ memory jar

describe('memory jar', () => {
  // (b4/home: the tuck-in note's chunk, warmed once, as the care buttons fetch it once Home has settled)
  beforeAll(async () => {
    await import('@/features/memories/TuckNoteOffer');
  }, 20_000);
  beforeEach(() => {
    resetAll();
    // A fixed afternoon: the companion is awake (the tests failed every evening once bedtime came round).
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
    vi.setSystemTime(new Date('2026-11-12T15:00:00Z'));
    // (b10: where Mallow sleeps is already chosen, so a tuck-in goes ahead at once; the one-time "Where should Mallow
    // sleep?" before the first tuck-in is tests/unit/house-app.test.tsx's)
    useSettings.setState({ timeZone: 'UTC', bedtimeHour: 22, wakeHour: 7, sleepPlace: 'outside' });
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('keeps one line per day, on this device only', () => {
    const day = '2026-11-12';
    const note = useMemories.getState().addNote(day, '  Saw   a heron\nby the pond.  ');
    expect(note?.text).toBe('Saw a heron by the pond.');
    expect(localStorage.getItem(MEMORY_STORE_KEY)).toContain('Saw a heron by the pond.');
    useMemories.getState().addNote(day, 'A second thought the same day');
    expect(useMemories.getState().notes.map((n) => n.text)).toEqual(['A second thought the same day']);
    expect(useMemories.getState().addNote(day, '   ')).toBeNull();
    expect(useMemories.getState().addNote('2026-11-13', 'x'.repeat(400))?.text.length).toBe(140);
  });

  it('offers the tuck-in note at most once a day', () => {
    const day = '2026-11-12';
    expect(tuckNoteDue(useMemories.getState(), day)).toBe(true);
    useMemories.getState().markNoteOffered(day);
    expect(tuckNoteDue(useMemories.getState(), day)).toBe(false);
    expect(tuckNoteDue(useMemories.getState(), '2026-11-13')).toBe(true);
    useMemories.getState().addNote('2026-11-13', 'Written from the jar');
    expect(tuckNoteDue(useMemories.getState(), '2026-11-13')).toBe(false);
  });

  it('picks an earlier memory when there is one', () => {
    const notes: MemoryNote[] = [
      { id: 'a', day: '2026-11-01', text: 'old', at: '' },
      { id: 'b', day: '2026-11-12', text: 'today', at: '' },
    ];
    expect(pickHappyMemory(notes, '2026-11-12')?.id).toBe('a');
    expect(pickHappyMemory([notes[1]!], '2026-11-12')?.id).toBe('b');
    expect(pickHappyMemory([], '2026-11-12')).toBeNull();
  });

  const dock = () => render(createElement(MemoryRouter, null, createElement(CareDock)));
  // (b4/home: the note rides in its own chunk, fetched with the snack tray once Home has settled, or as the offer comes:
  // the offer's moment lets that import land before the card is looked for)
  const landed = async () => {
    for (let i = 0; i < 6; i += 1) await act(async () => void (await Promise.resolve()));
  };

  it('tucking in happens first; then one tiny line is offered, kept, and not offered again today', async () => {
    dock();
    fireEvent.click(screen.getByRole('button', { name: 'Tuck in Mallow' }));
    expect(usePet.getState().asleep).toBe(true); // the tuck is never held up
    expect(screen.queryByLabelText('One tiny line about today?')).toBeNull();
    act(() => vi.advanceTimersByTime(2000));
    await landed();
    const input = screen.getByLabelText('One tiny line about today?');
    expect(useMemories.getState().noteOfferedOn).toBe(todayKey());
    fireEvent.change(input, { target: { value: 'We watched the rain together.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Keep it' }));
    expect(useMemories.getState().notes.map((n) => n.text)).toEqual(['We watched the rain together.']);
    expect(localStorage.getItem(MEMORY_STORE_KEY)).toContain('We watched the rain together.');
    expect(useToasts.getState().toasts.at(-1)?.title).toBe('Kept in your Memory Jar');
    cleanup();
    // wake and tuck in again the same day: no second offer
    usePet.getState().setAsleep(false);
    useToasts.getState().clear();
    dock();
    fireEvent.click(screen.getByRole('button', { name: 'Tuck in Mallow' }));
    act(() => vi.advanceTimersByTime(8000));
    expect(screen.queryByLabelText('One tiny line about today?')).toBeNull();
  });

  it('Skip lets it go for the day without keeping anything', async () => {
    dock();
    fireEvent.click(screen.getByRole('button', { name: 'Tuck in Mallow' }));
    act(() => vi.advanceTimersByTime(2000));
    await landed();
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    expect(useMemories.getState().notes).toEqual([]);
    expect(tuckNoteDue(useMemories.getState(), todayKey())).toBe(false);
  });

  it('waking it before the offer appears lets the moment pass (it can come with the next tuck)', () => {
    dock();
    fireEvent.click(screen.getByRole('button', { name: 'Tuck in Mallow' }));
    fireEvent.click(screen.getByRole('button', { name: 'Wake Mallow' }));
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.queryByLabelText('One tiny line about today?')).toBeNull();
    expect(tuckNoteDue(useMemories.getState(), todayKey())).toBe(true);
  });
});

// ------------------------------------------------------------------ memory book

describe('memory book', () => {
  const novDays = Array.from({ length: 19 }, (_, i) => `2026-11-${String(i + 3).padStart(2, '0')}`);
  const notes: MemoryNote[] = ['01', '06', '14', '20', '27'].map((d, i) => ({ id: `n${i}`, day: `2026-11-${d}`, text: `Note ${d}`, at: '' }));
  const input = {
    month: '2026-11',
    today: '2026-11-29',
    showedUpDays: ['2026-10-30', '2026-10-31', ...novDays],
    evolution: [
      { stage: 1, day: '2026-11-03' },
      { stage: 2, day: '2026-11-05' },
      { stage: 3, day: '2026-11-12' },
    ],
    postcards: [
      { id: 'pc-acorn', dateKey: '2026-10-31' },
      { id: 'pc-snail', dateKey: '2026-11-04' },
      { id: 'pc-clover', dateKey: '2026-11-15' },
    ],
    notes: [{ id: 'oct', day: '2026-10-31', text: 'October line', at: '' }, ...notes],
    themes: [{ week: '2026-11-23', label: 'Cozy' }],
    currentStage: 3,
  };

  it('counts the month: days showed up, forms reached, postcards, a few notes', () => {
    const book = monthBook(input);
    expect(book.days).toBe(19);
    expect(showedUpLine(book)).toBe('In November you showed up 19 days.');
    expect(book.forms.map((f) => [f.name, f.hatched])).toEqual([
      ['Sprout', true],
      ['Budling', false],
      ['Blossom', false],
    ]);
    expect(book.postcards.map((p) => p.id)).toEqual(['pc-snail', 'pc-clover']);
    expect(book.notes).toHaveLength(5);
    expect(fewNotes(book.notes).map((n) => n.day)).toEqual(['2026-11-01', '2026-11-14', '2026-11-27']);
    expect(book.themes).toEqual(['Cozy']);
    expect(book.stage).toBe(3);
    const oct = monthBook({ ...input, month: '2026-10' });
    expect(oct.days).toBe(2);
    expect(oct.stage).toBe(0); // before hatching
    expect(showedUpLine({ name: 'December', days: 0 })).toBeNull(); // no count to tell: say nothing
  });

  it('only months with something in them have a page (plus this month)', () => {
    expect(bookMonths(input)).toEqual(['2026-10', '2026-11']);
    expect(bookMonths({ ...input, today: '2027-01-04' })).toEqual(['2026-10', '2026-11', '2027-01']);
  });

  it('sharing is counts only; notes stay out unless switched on', () => {
    const book = monthBook(input);
    const text = bookShareText(book, 'Mallow', false);
    expect(text).toContain('My November with Mallow');
    expect(text).toContain('I showed up 19 days.');
    expect(text).toContain('Mallow grew into a Blossom.');
    expect(text).toContain('2 Sunbeam postcards arrived');
    expect(text).not.toContain('Note 14');
    expect(bookShareText(book, 'Mallow', true)).toContain('“Note 14”');
  });

  it('renders the page with the portrait and the count', () => {
    resetAll();
    const today = todayKey();
    const month = today.slice(0, 7);
    useProgress.setState({
      hatched: true,
      stage: 2,
      showedUpDays: [`${month}-01`, `${month}-02`, `${month}-03`].filter((d) => d <= today),
      evolutionHistory: [{ stage: 1, at: `${month}-01T12:00:00.000Z`, xp: 0 }],
    });
    useMemories.getState().addNote(`${month}-01`, 'A first little paper');
    const days = useProgress.getState().showedUpDays.length;
    render(createElement(MemoryRouter, null, createElement(MemoryBook, { month, onMonth: () => undefined })));
    expect(screen.getByRole('img', { name: 'Mallow the Budling' })).toBeTruthy();
    expect(screen.getByText(new RegExp(`you showed up ${days} day`))).toBeTruthy();
    expect(screen.getByText('A first little paper')).toBeTruthy();
    expect(screen.getByRole('switch', { name: /Include my notes/ })).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByRole('button', { name: 'Share this page' })).toBeTruthy();
    cleanup();
  });
});

// ------------------------------------------------------------------ week card

describe('week card', () => {
  const base: WeekCardInput = { today: '2026-11-30', seenWeek: '2026-11-23', hatchDay: '2026-11-18', lastActiveDay: '2026-11-29', welcomedOn: null };

  it('decides once per week, from Monday on', () => {
    expect(weekStartOf('2026-11-30')).toBe('2026-11-30'); // a Monday
    expect(weekStartOf('2026-11-29')).toBe('2026-11-23'); // a Sunday
    expect(weekCardDecision(base)).toBe('show');
    expect(weekCardDecision({ ...base, today: '2026-12-02', lastActiveDay: '2026-12-01' })).toBe('show'); // first Home visit is a Wednesday: still this week's card
    expect(weekCardDecision({ ...base, seenWeek: '2026-11-30' })).toBe('none');
    expect(weekCardDecision({ ...base, hatchDay: null })).toBe('none');
  });

  it('never on the day the companion hatched or the day after', () => {
    expect(weekCardDecision({ ...base, hatchDay: '2026-11-30' })).toBe('skip'); // hatched this week: nothing to look back on
    expect(weekCardDecision({ ...base, hatchDay: '2026-11-29' })).toBe('wait'); // hatched yesterday
    expect(weekCardDecision({ ...base, today: '2026-12-01', hatchDay: '2026-11-29', lastActiveDay: '2026-11-30' })).toBe('show');
  });

  it('never stacked with the welcome back', () => {
    expect(weekCardDecision({ ...base, lastActiveDay: '2026-11-14' })).toBe('skip'); // 16 days: the fresh start shows instead
    expect(weekCardDecision({ ...base, lastActiveDay: '2026-11-27' })).toBe('wait'); // a short break: its gift card is up
    expect(weekCardDecision({ ...base, lastActiveDay: '2026-11-27', welcomedOn: '2026-11-26' })).toBe('show'); // just a wave
  });

  it('a weekly rhythm (7–13 days away) is never treated as lapsed: the card shows, Monday or not', () => {
    expect(weekCardDecision({ ...base, lastActiveDay: '2026-11-21' })).toBe('show'); // Monday, 9 days
    expect(weekCardDecision({ ...base, today: '2026-12-02', lastActiveDay: '2026-11-23' })).toBe('show'); // Wednesday, 9 days
    expect(weekCardDecision({ ...base, today: '2026-12-02', lastActiveDay: '2026-11-19' })).toBe('show'); // Wednesday, 13 days
    // 14+ days: a fresh start sets it aside, unless one was answered in the last 30 days (then the gentle path).
    expect(weekCardDecision({ ...base, lastActiveDay: '2026-11-16' })).toBe('skip');
    expect(weekCardDecision({ ...base, lastActiveDay: '2026-11-16', freshStartOn: '2026-11-05' })).toBe('show');
    expect(weekCardDecision({ ...base, lastActiveDay: '2026-11-16', freshStartOn: '2026-10-31' })).toBe('skip');
  });

  it('recaps last week in counts only', () => {
    const done = (d: string): [string, Pick<Completion, 'dateKey'>] => [`habit:h:${d}`, { dateKey: d }];
    const r = weekRecap('2026-11-30', {
      showedUpDays: ['2026-11-22', '2026-11-23', '2026-11-25', '2026-11-29', '2026-11-30'],
      postcards: [{ dateKey: '2026-11-25' }, { dateKey: '2026-11-30' }],
      completions: Object.fromEntries([done('2026-11-23'), done('2026-11-24'), done('2026-11-29'), done('2026-11-30')]),
    });
    expect(r).toEqual({ from: '2026-11-23', to: '2026-11-29', days: 3, postcards: 1, steps: 3 });
  });

  describe('on Home', () => {
    let today = '';
    let thisWeek = '';
    beforeEach(() => {
      resetAll();
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
      document.documentElement.dataset.motion = 'reduced';
      today = todayKey();
      thisWeek = weekStartOf(today);
      const lastWeek = addDays(thisWeek, -7);
      const hatchDay = addDays(thisWeek, -5);
      const habit = useHabits.getState().addHabit({ title: 'Water', emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'anytime', schedule: { kind: 'daily' } });
      const completions: Record<string, Completion> = {};
      for (const d of [lastWeek, addDays(lastWeek, 2), addDays(lastWeek, 3), addDays(lastWeek, 6)]) {
        completions[completionKey(habit.id, d)] = { key: completionKey(habit.id, d), habitId: habit.id, dateKey: d, at: `${d}T09:00:00.000Z`, xp: 10, lowEnergy: false };
      }
      useHabits.setState({ completions });
      useProgress.setState({
        hatched: true,
        stage: 2,
        evolutionHistory: [{ stage: 1, at: `${hatchDay}T12:00:00.000Z`, xp: 0 }],
        showedUpDays: [hatchDay, addDays(lastWeek, 3), addDays(lastWeek, 6)].sort(),
        postcards: [{ id: 'pc-acorn', at: `${lastWeek}T10:00:00.000Z`, dateKey: addDays(lastWeek, 3) }],
      });
      useProfile.setState({ lastActiveDay: addDays(today, -1) });
    });
    afterEach(() => {
      cleanup();
      vi.useRealTimers();
    });

    const home = (...children: ReactNode[]) => render(createElement(MemoryRouter, null, ...children));

    it('shows once a week, with last week in counts', () => {
      home(createElement(WeekCard));
      expect(screen.queryByRole('alertdialog')).toBeNull(); // a calm moment first
      act(() => vi.advanceTimersByTime(800));
      expect(screen.getByRole('alertdialog', { name: 'Week in bloom' })).toBeTruthy();
      expect(screen.getByText('3 days you showed up')).toBeTruthy();
      expect(screen.getByText('1 postcard')).toBeTruthy();
      expect(screen.getByText('4 tiny steps')).toBeTruthy();
      expect(useMemories.getState().weekCardWeek).toBe(thisWeek);
      fireEvent.click(screen.getByRole('button', { name: 'Keep my plan' }));
      cleanup();
      home(createElement(WeekCard));
      act(() => vi.advanceTimersByTime(30_000));
      expect(screen.queryByRole('alertdialog', { name: 'Week in bloom' })).toBeNull();
    });

    it('a seed for the week: start gentle, or a little theme', () => {
      home(createElement(WeekCard));
      act(() => vi.advanceTimersByTime(800));
      fireEvent.click(screen.getByRole('button', { name: 'Start gentle' }));
      expect(useProfile.getState().gentleUntil).toBe(addDays(today, 6));
      cleanup();
      useMemories.setState({ weekCardWeek: null });
      laterVisit();
      home(createElement(WeekCard));
      act(() => vi.advanceTimersByTime(800));
      fireEvent.click(screen.getByRole('button', { name: 'Pick a little theme' }));
      fireEvent.click(screen.getByRole('button', { name: /Fresh air/ }));
      expect(useMemories.getState().themes).toEqual([{ week: thisWeek, label: 'Fresh air' }]);
    });

    it('leaves zeros out', () => {
      useProgress.setState({ postcards: [] });
      home(createElement(WeekCard));
      act(() => vi.advanceTimersByTime(800));
      expect(screen.queryByText(/postcard/)).toBeNull();
      expect(screen.getByText('3 days you showed up')).toBeTruthy();
    });

    it('a fresh-start welcome back sets the week aside: never both', () => {
      useProfile.setState({ lastActiveDay: addDays(today, -20) });
      home(createElement(WelcomeBack), createElement(WeekCard));
      act(() => vi.advanceTimersByTime(30_000));
      expect(screen.getByRole('alertdialog', { name: /A fresh start/ })).toBeTruthy();
      expect(screen.queryByRole('alertdialog', { name: 'Week in bloom' })).toBeNull();
      expect(useMemories.getState().weekCardWeek).toBe(thisWeek);
      cleanup();
      home(createElement(WelcomeBack), createElement(WeekCard));
      act(() => vi.advanceTimersByTime(30_000));
      expect(screen.queryByRole('alertdialog', { name: 'Week in bloom' })).toBeNull();
    });

    it('waits while the welcome-back gift card is up, then comes on the next visit', () => {
      useProfile.setState({ lastActiveDay: addDays(today, -3), welcomedOn: null });
      home(createElement(WelcomeBack), createElement(WeekCard));
      act(() => vi.advanceTimersByTime(5000));
      expect(screen.getByRole('button', { name: 'Open' })).toBeTruthy();
      expect(screen.queryByRole('alertdialog', { name: 'Week in bloom' })).toBeNull();
      expect(useMemories.getState().weekCardWeek).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Open' }));
      cleanup();
      laterVisit();
      home(createElement(WelcomeBack), createElement(WeekCard));
      act(() => vi.advanceTimersByTime(800));
      expect(screen.getByRole('alertdialog', { name: 'Week in bloom' })).toBeTruthy();
    });

    it('never during the first-run tour, and never over another open dialog', () => {
      useProfile.setState({ tutorialDone: false });
      home(createElement(WeekCard));
      act(() => vi.advanceTimersByTime(30_000));
      expect(screen.queryByRole('alertdialog')).toBeNull();
      cleanup();
      useProfile.setState({ tutorialDone: true });
      const other = document.createElement('div');
      other.setAttribute('aria-modal', 'true');
      document.body.appendChild(other);
      home(createElement(WeekCard));
      act(() => vi.advanceTimersByTime(5000));
      expect(screen.queryByRole('alertdialog', { name: 'Week in bloom' })).toBeNull();
      other.remove();
      useProgress.setState({ pendingEvolution: 3 }); // an evolution is about to play
      act(() => vi.advanceTimersByTime(3000));
      expect(screen.queryByRole('alertdialog', { name: 'Week in bloom' })).toBeNull();
      expect(useMemories.getState().weekCardWeek).toBeNull(); // not shown, so not used up
      useProgress.setState({ pendingEvolution: null });
      act(() => vi.advanceTimersByTime(800));
      expect(screen.getByRole('alertdialog', { name: 'Week in bloom' })).toBeTruthy();
    });
  });
});
