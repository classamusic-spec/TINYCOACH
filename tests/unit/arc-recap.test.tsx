/**
 * Arc batch: the monthly recap. On the first calm Home visit of a new month, one card looks back at the month before
 * — 3 to 5 plain observations from this device and one line from the companion — once a month, never twice. Only
 * what happened: no scores, no comparisons, no missed days, nothing about time away; a month with no day showed up
 * has no recap at all.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { dayLabel, monthBeforeDay, monthLabel, monthRecap, RECAP_MAX, recapDecision, recapWorthShowing, seasonBeganIn, type RecapInput } from '@/features/memories/monthRecap';
import { RECAP_LINES, recapLine } from '@/features/home/lines/recap';
import { HomeMoments } from '@/features/home/moments/HomeMoments';
import { MOMENTS_HOST } from '@/features/home/momentsHost';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { useToasts } from '@/design-system';
import { gameEvents } from '@/game/core/events';
import { useStage } from '@/game/scene/stageStore';
import { seasonFor } from '@/game/world/seasons';
import { useExpeditions } from '@/stores/expeditionStore';
import { useHabits } from '@/stores/habitStore';
import { MEMORIES_PERSIST, monthBefore, useMemories } from '@/stores/memoryStore';
import { useMoments } from '@/stores/momentsStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { useVisitors } from '@/stores/visitorStore';
import { addDays } from '@/utils/time';
import { seasonalPostcardsReady } from '@/game/services/seasonalPostcards';

const NEVER = /\b(miss(ed|ing)?|lost|los(e|es|ing)|behind|streak|in a row|only|fewer|less|more than|than last|again|away|absent|skipped|didn[’']t|score|of \d+|\d+\s*\/\s*\d+|%|best|worst|late|finally)\b/i;

const base = (over: Partial<RecapInput> = {}): RecapInput => ({
  month: '2026-11',
  petName: 'Mallow',
  showedUpDays: [],
  steps: [],
  habits: [],
  forms: [],
  postcards: [],
  finds: [],
  islets: [],
  plants: [],
  visitors: [],
  notes: [],
  seasonBegan: null,
  ...over,
});

const novDays = (n: number) => Array.from({ length: n }, (_, i) => `2026-11-${String(2 + i).padStart(2, '0')}`);

describe('when a recap comes', () => {
  it('on the first open of a new month, for the month before, once', () => {
    expect(monthBeforeDay('2026-12-02')).toBe('2026-11');
    expect(monthBeforeDay('2027-01-15')).toBe('2026-12');
    expect(monthBefore('2027-01-15')).toBe('2026-12');
    const when = { today: '2026-12-02', recapMonth: null, recapDue: '2026-11', hatchDay: '2026-10-20', daysInMonth: 12 };
    expect(recapDecision(when)).toBe('show');
    expect(recapDecision({ ...when, today: '2026-12-28' })).toBe('show'); // a recap waiting since the 2nd still comes
    expect(recapDecision({ ...when, recapMonth: '2026-11' })).toBe('none');
    expect(recapDecision({ ...when, recapMonth: '2026-12' })).toBe('none');
    expect(recapDecision({ ...when, recapDue: null })).toBe('none'); // nothing waiting: no new month began on a visit
    expect(recapDecision({ ...when, recapDue: '2026-12' })).toBe('none'); // never the month still going on
  });

  it('never about a month with no day showed up, nor before there was a month to look back on', () => {
    const when = { today: '2026-12-02', recapMonth: null, recapDue: '2026-11', hatchDay: '2026-10-20', daysInMonth: 0 };
    expect(recapDecision(when)).toBe('skip');
    expect(recapDecision({ ...when, hatchDay: '2026-12-01', daysInMonth: 0 })).toBe('skip'); // hatched this month
    expect(recapDecision({ ...when, hatchDay: null })).toBe('none');
    // hatched on the last day of last month: not within two days of the hatch
    expect(recapDecision({ today: '2026-12-01', recapMonth: null, recapDue: '2026-11', hatchDay: '2026-11-30', daysInMonth: 1 })).toBe('wait');
    expect(recapDecision({ today: '2026-12-02', recapMonth: null, recapDue: '2026-11', hatchDay: '2026-11-30', daysInMonth: 1 })).toBe('show');
  });

  it('the last day you were here moving into a new month is what marks a recap as waiting', () => {
    useMemories.getState().reset();
    useProfile.setState({ lastActiveDay: '2026-11-29' });
    useProfile.setState({ lastActiveDay: '2026-11-30' });
    expect(useMemories.getState().recapDue).toBeNull(); // same month
    useProfile.setState({ lastActiveDay: '2026-12-01' });
    expect(useMemories.getState().recapDue).toBe('2026-11');
    // a long time away: the month before this one (it has no days, so it will be set aside quietly)
    useProfile.setState({ lastActiveDay: '2027-03-10' });
    expect(useMemories.getState().recapDue).toBe('2027-02');
    // shown: the waiting mark clears, and nothing older can come back
    useMemories.getState().markRecap('2027-02');
    expect(useMemories.getState()).toMatchObject({ recapMonth: '2027-02', recapDue: null });
    useMemories.getState().markRecapDue('2026-12');
    expect(useMemories.getState().recapDue).toBeNull();
  });
});

describe('what a recap says', () => {
  const full = base({
    showedUpDays: novDays(19),
    steps: [...novDays(14).map((d) => ({ habitId: 'water', dateKey: d })), ...novDays(5).map((d) => ({ habitId: 'walk', dateKey: d })), { habitId: 'water', dateKey: '2026-10-30' }],
    habits: [
      { id: 'walk', title: 'Walk' },
      { id: 'water', title: 'Drink water' },
    ],
    forms: [
      { stage: 1, name: 'Sprout', day: '2026-10-20', hatched: true },
      { stage: 3, name: 'Blossom', day: '2026-11-14', hatched: false },
    ],
    postcards: [
      { title: 'Acorn hat', dateKey: '2026-11-03' },
      { title: 'First snow', dateKey: '2026-11-20' },
    ],
    finds: [{ name: 'Tiny key', dateKey: '2026-11-05' }],
    islets: [{ name: 'Tea islet', day: '2026-11-21' }],
    plants: [{ name: 'Drink water', rootedOn: '2026-11-22', bloomedOn: null }],
    visitors: [{ name: 'frog', day: '2026-11-09' }],
    notes: [{ day: '2026-11-04' }, { day: '2026-11-18' }],
  });

  it('says 3–5 plain things that happened, the days first, the island’s changes next', () => {
    const r = monthRecap(full);
    expect(r.title).toBe('Your November on the island');
    expect(r.name).toBe('November');
    expect(r.lines.length).toBe(RECAP_MAX);
    expect(r.lines.map((l) => l.kind)).toEqual(['days', 'form', 'islet', 'rooted', 'habit']);
    expect(r.lines.map((l) => l.text)).toEqual([
      'You showed up on 19 days and did 19 tiny steps.',
      'Mallow grew into a Blossom on 14 November.',
      'Tea islet drifted close on 21 November.',
      '“Drink water” took root.',
      'The step you did most often: “Drink water”, on 14 days.',
    ]);
  });

  it('leaves out every zero and never measures, compares or mentions time away', () => {
    const quiet = monthRecap(
      base({
        showedUpDays: novDays(4),
        steps: novDays(4).map((d) => ({ habitId: 'water', dateKey: d })),
        habits: [{ id: 'water', title: 'Drink water' }],
        postcards: [{ title: 'Moon puddle', dateKey: '2026-11-04' }],
      }),
    );
    expect(quiet.lines.map((l) => l.text)).toEqual([
      'You showed up on 4 days and did 4 tiny steps.',
      'The step you did most often: “Drink water”, on 4 days.',
      'A postcard came home: “Moon puddle”.',
    ]);
    for (const input of [full, base({ showedUpDays: novDays(2) })]) {
      for (const l of monthRecap(input).lines) {
        expect(l.text, l.text).not.toMatch(NEVER);
        expect(l.text, l.text).not.toMatch(/\b0\b/);
      }
    }
    // the collections and the jar, when there's room
    const small = monthRecap({ ...full, forms: [], islets: [], plants: [], steps: [] });
    expect(small.lines.map((l) => l.text)).toEqual([
      'You showed up on 19 days.',
      '2 postcards came home. The last one was “First snow”.',
      'Mallow brought home one find: the tiny key.',
      'The frog came to the island for the first time.',
      'You wrote 2 notes in the jar.',
    ]);
  });

  it('needs at least three things to say; a quiet month is set aside', () => {
    expect(recapWorthShowing(monthRecap(base({ showedUpDays: novDays(2) })))).toBe(false);
    expect(recapWorthShowing(monthRecap(full))).toBe(true);
  });

  it('names the hatch, the season that began and the plants in bloom plainly', () => {
    const r = monthRecap(
      base({
        month: '2026-12',
        showedUpDays: ['2026-12-03', '2026-12-04'],
        forms: [{ stage: 1, name: 'Sprout', day: '2026-12-03', hatched: true }, { stage: 2, name: 'Budling', day: '2026-12-08', hatched: false }],
        plants: [{ name: 'Read', rootedOn: '2026-10-01', bloomedOn: '2026-12-10' }],
        seasonBegan: seasonBeganIn('2026-12', (d) => seasonFor(d, 'Europe/London')),
      }),
    );
    expect(r.lines.map((l) => l.text)).toEqual([
      'You showed up on 2 days.',
      'Mallow hatched on 3 December and grew into a Budling on 8 December.',
      '“Read” came into bloom.',
      'Winter came to the island on 1 December.',
    ]);
    expect(seasonBeganIn('2026-12', (d) => seasonFor(d, 'Australia/Sydney'))).toBe('Summer');
    expect(seasonBeganIn('2026-11', (d) => seasonFor(d, 'Europe/London'))).toBeNull();
    expect(dayLabel('2026-11-14')).toBe('14 November');
    expect(monthLabel('2027-09')).toBe('September');
  });

  it('the companion’s line is always the same for the same month, and reads as it should', () => {
    expect(recapLine('2026-11', 'November')).toBe(recapLine('2026-11', 'November'));
    expect(new Set(['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06'].map((m) => recapLine(m, 'X'))).size).toBeGreaterThan(2);
    for (const l of RECAP_LINES) {
      expect(l).toContain('{month}');
      expect(l.replace('{month}', 'September').length).toBeLessThanOrEqual(56);
    }
  });
});

describe('the recap record (tc.memories.v1 recapMonth, recapDue)', () => {
  it('a save from before has none; a damaged one is none; it only moves forward', () => {
    expect(MEMORIES_PERSIST.normalize({ notes: [] })).toMatchObject({ recapMonth: null, recapDue: null });
    for (const bad of [5, 'November', '2026-13', '2026-1', null]) expect(MEMORIES_PERSIST.normalize({ recapMonth: bad, recapDue: bad })).toMatchObject({ recapMonth: null, recapDue: null });
    expect(MEMORIES_PERSIST.normalize({ recapMonth: '2026-11', recapDue: '2026-12' })).toMatchObject({ recapMonth: '2026-11', recapDue: '2026-12' });
    useMemories.getState().reset();
    useMemories.getState().markRecap('2026-11');
    useMemories.getState().markRecap('2026-10');
    expect(useMemories.getState().recapMonth).toBe('2026-11');
    useMemories.getState().markRecap('2026-12');
    expect(useMemories.getState().recapMonth).toBe('2026-12');
  });
});

describe('the recap card on Home (through the host Home lends the moments)', () => {
  const moments = () => render(createElement(MemoryRouter, null, createElement(HomeMoments, { host: MOMENTS_HOST })));
  /** Let the lazily imported card land (real I/O, not a fake timer), then run the fake clock. */
  const flush = async (ms: number) => {
    for (let i = 0; i < 5; i += 1) await act(() => new Promise<void>((r) => setImmediate(r)));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
  };

  // (the card's chunk and the seasons' postcard words load lazily: fetched once here, with real timers, so the fake
  // timers below only have to wait for calm)
  beforeAll(async () => {
    await import('@/features/home/moments/MonthRecapCard');
    await seasonalPostcardsReady();
  });

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
    vi.setSystemTime(new Date('2026-12-02T15:00:00Z'));
    localStorage.clear();
    gameEvents.clear();
    useSettings.getState().reset();
    useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0 });
    useProgress.getState().reset();
    useHabits.getState().reset();
    useProfile.getState().reset();
    useProfile.setState({ onboarded: true, tutorialDone: true, petName: 'Mallow' });
    usePet.getState().reset();
    useMemories.getState().reset();
    useMoments.getState().reset();
    // (b7 morning: this is about the recap: today's morning reveal has already shown)
    useMoments.setState({ anniversaries: [50, 100, 200, 365], morningOn: '2026-12-02' });
    useVisitors.getState().reset();
    useExpeditions.getState().reset();
    useToasts.getState().clear();
    usePetLineStore.setState({ text: null, ambient: false });
    useStage.setState({ view: 'home', ready: true, splashUp: false, cinematic: null, petScreen: { x: 0.5, y: 0.4, visible: true }, band: null });
    document.documentElement.dataset.motion = 'reduced';
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  function grownInNovember() {
    const h = useHabits.getState().addHabit({ title: 'Drink water', emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'morning', schedule: { kind: 'daily' } });
    const days = novDays(12);
    for (const d of days) useHabits.getState().setCompletion(`habit:${h.id}:${d}`, { key: `habit:${h.id}:${d}`, habitId: h.id, dateKey: d, at: `${d}T09:00:00Z`, xp: 5, lowEnergy: false });
    useProgress.setState({
      hatched: true,
      stage: 2,
      showedUpDays: days,
      evolutionHistory: [
        { stage: 1, at: '2026-10-20T12:00:00Z', xp: 0 },
        { stage: 2, at: '2026-11-04T12:00:00Z', xp: 20 },
      ],
      postcards: [{ id: 'pc-acorn', at: '2026-11-05T10:00:00Z', dateKey: '2026-11-05' }],
    });
  }

  it('shows last month’s recap once, on the first calm visit after the month began', async () => {
    grownInNovember();
    useProfile.setState({ lastActiveDay: '2026-11-30' });
    useProfile.setState({ lastActiveDay: '2026-12-02' }); // (this visit: the last day here moves into December)
    expect(useMemories.getState().recapDue).toBe('2026-11');
    moments();
    await flush(6000);
    const card = screen.getByRole('alertdialog', { name: 'Your November on the island' });
    expect(card).toHaveTextContent('You showed up on 12 days and did 12 tiny steps.');
    expect(card).toHaveTextContent('Mallow grew into a Budling on 4 November.');
    expect(card).toHaveTextContent('A postcard came home: “Acorn hat”.');
    expect(card).toHaveTextContent(recapLine('2026-11', 'November'));
    expect(useMemories.getState()).toMatchObject({ recapMonth: '2026-11', recapDue: null });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    cleanup();
    moments();
    await flush(8000);
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('sets a quiet month aside without a card, never shows over the first-run tour, and needs a new month to begin', async () => {
    useProgress.setState({ hatched: true, stage: 1, showedUpDays: ['2026-11-28'], evolutionHistory: [{ stage: 1, at: '2026-11-20T12:00:00Z', xp: 0 }] });
    useMemories.getState().markRecapDue('2026-11');
    moments();
    await flush(6000);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(useMemories.getState().recapMonth).toBe('2026-11');
    cleanup();
    useMemories.getState().reset();
    grownInNovember();
    // a save whose last visit was this month already (a seeded save from yesterday): no recap waits
    moments();
    await flush(8000);
    expect(screen.queryByRole('alertdialog', { name: /on the island/ })).toBeNull();
    expect(useMemories.getState().recapMonth).toBeNull();
    cleanup();
    useMemories.getState().markRecapDue('2026-11');
    useProfile.setState({ tutorialDone: false });
    moments();
    await flush(8000);
    expect(screen.queryByRole('alertdialog', { name: /on the island/ })).toBeNull();
    expect(useMemories.getState()).toMatchObject({ recapMonth: null, recapDue: '2026-11' });
  });

  it('the QA preview shows a month’s card and saves nothing', async () => {
    grownInNovember();
    useMemories.getState().markRecap('2026-11');
    moments();
    await flush(500);
    await act(async () => {
      (window as unknown as { __TC_MOMENTS__: { recap: (m?: string) => void } }).__TC_MOMENTS__.recap('2026-11');
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(screen.getByRole('alertdialog', { name: 'Your November on the island' })).toBeTruthy();
    expect(useMemories.getState().recapMonth).toBe('2026-11');
    expect(addDays('2026-12-02', 0)).toBe('2026-12-02');
  });
});
