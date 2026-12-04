/**
 * Focus batch: Today's helpers for starting, choosing and feeling time pass.
 * - "Pick one for me": the rules (this part of the day first, tiny ones on a low-energy day, never a done task,
 *   stable for a round, "Another one" moves on);
 * - "Break it down": steps one at a time, Undo, and the first step counting as the tiny version;
 * - quick timers: the maths, one at a time, a background resume dated at the end, Add 2 minutes, Stop and Done;
 * - Now / Next / Later bucketing;
 * - the brain dump store (`tc.braindump.v1`): one thought per line, keep, let go with Undo, make it a task, saved
 *   shape, registry, erase and other tabs;
 * - the companion's lines for all of it.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useFocus, normalizeFocus, FOCUS_PERSIST } from '@/stores/focusStore';
import { useHabits, type Habit, type TimeOfDay } from '@/stores/habitStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { useProfile } from '@/stores/profileStore';
import { gameEvents } from '@/game/core/events';
import { cancelFocus, pauseFocus, settleFocus, startFocus } from '@/game/services/focusService';
import { completeHabit } from '@/game/services/habitService';
import { HABIT_XP, LOW_ENERGY_XP } from '@/game/rules/economy';
import { bucketOf, inFilter } from '@/features/focus/nowNext';
import { bucketCounts } from '@/features/focus/TodayExtras';
import { lowEnergyDay, MAX_REPICKS, pickOne, rankPicks } from '@/features/focus/pickOne';
import {
  addStep,
  canStopHere,
  currentStep,
  removeStep,
  restoreStep,
  STEPS_MAX,
  stepLead,
  stepsKey,
  tickCurrentStep,
  ticked,
  untickLastStep,
} from '@/features/focus/steps';
import {
  addMinutes,
  finishQuick,
  fractionLeft,
  headsUpDue,
  minutesLeft,
  quickPhase,
  settleQuick,
  startQuickTimer,
  tidyQuick,
} from '@/features/focus/quickTimer';
import {
  BRAINDUMP_PERSIST,
  BRAINDUMP_STORE_KEY,
  DUMP_MAX_ITEMS,
  normalizeBrainDump,
  splitThoughts,
  useBrainDump,
} from '@/stores/brainDumpStore';
import { knownStoreKeys, persistSpecFor, trialLoad } from '@/stores/persistRegistry';
import { installCrossTabSync, syncedStoreKeys } from '@/stores/crossTab';
import { deleteAllLocalData } from '@/features/settings/dataTools';
import { __resetSafeStorage } from '@/stores/safeStorage';
import { allFocusLines, focusLine, FOCUS_LINES } from '@/features/home/lines/focus';
import { wedgePath, shade } from '@/features/focus/TimerDisc';
import { FREE_TRIES, sayWhenFree, whileTimer } from '@/features/focus/toolsShared';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import type { MoodEntry } from '@/stores/moodStore';

const MIN = 60_000;
const DAY = '2026-12-03';
/** 10:00 on Thursday 3 Dec 2026, UTC. */
const T0 = Date.parse(`${DAY}T10:00:00Z`);

let n = 0;
function habit(id: string, timeOfDay: TimeOfDay, over: Partial<Habit> = {}): Habit {
  n += 1;
  return {
    id,
    title: id,
    emoji: '🌱',
    category: 'other',
    size: 'small',
    timeOfDay,
    schedule: { kind: 'daily' },
    steps: [],
    archived: false,
    createdAt: '2026-11-01T09:00:00.000Z',
    order: n,
    ...over,
  };
}

beforeEach(() => {
  n = 0;
  localStorage.clear();
  __resetSafeStorage();
  gameEvents.clear();
  useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0 });
  useProfile.getState().reset();
  useProgress.getState().reset();
  useProgress.getState().hatch();
  useHabits.getState().reset();
  useFocus.setState({ active: null, sessions: [], lastMinutes: 10, quick: undefined, headsUp: undefined });
  useBrainDump.getState().reset();
  vi.useFakeTimers();
  vi.setSystemTime(T0);
});
afterEach(() => vi.useRealTimers());

/* ------------------------------------------------------------------ pick one */

describe('"Pick one for me": one remaining task for now', () => {
  const day = [
    habit('water', 'morning', { size: 'tiny' }),
    habit('bed', 'morning'),
    habit('dishes', 'morning', { size: 'big' }),
    habit('walk', 'afternoon'),
    habit('teeth', 'evening', { size: 'tiny' }),
    habit('breathe', 'anytime', { size: 'tiny' }),
  ];
  const none = () => false;

  it('picks this part of the day first, then Anytime, then what is still open from earlier, a later part last', () => {
    const order = (part: 'morning' | 'afternoon' | 'evening', isDone = none) =>
      rankPicks({ habits: day, isDone, part, lowEnergy: false, seed: 's' }).map((h) => h.id);
    const morning = order('morning');
    expect(morning.slice(0, 3).sort()).toEqual(['bed', 'dishes', 'water']);
    expect(morning[3]).toBe('breathe');
    expect(morning.slice(4).sort()).toEqual(['teeth', 'walk']);
    const afternoon = order('afternoon');
    expect(afternoon.slice(0, 2)).toEqual(['walk', 'breathe']);
    expect(afternoon.slice(2, 5).sort()).toEqual(['bed', 'dishes', 'water']); // still open from this morning
    expect(afternoon[5]).toBe('teeth'); // later today, only when nothing else is left
  });

  it('never picks a done task, and gives nothing when everything is done', () => {
    const done = new Set(['water', 'bed', 'dishes']);
    for (let r = 0; r < 20; r += 1) {
      const h = pickOne({ habits: day, isDone: (x) => done.has(x.id), part: 'morning', lowEnergy: false, seed: `${DAY}:${r}` });
      expect(done.has(h!.id)).toBe(false);
      expect(h!.id).toBe('breathe'); // the morning is done: Anytime is next
    }
    expect(pickOne({ habits: day, isDone: () => true, part: 'morning', lowEnergy: false, seed: 'x' })).toBeNull();
    expect(pickOne({ habits: [habit('old', 'morning', { archived: true })], isDone: none, part: 'morning', lowEnergy: false, seed: 'x' })).toBeNull();
  });

  it('on a low-energy day tiny tasks come first, but never from a later part of the day', () => {
    const low = rankPicks({ habits: day, isDone: none, part: 'morning', lowEnergy: true, seed: 's' }).map((h) => h.id);
    expect(low.slice(0, 2)).toEqual(['water', 'breathe']); // the tiny ones that fit now
    expect(low.indexOf('teeth')).toBeGreaterThan(low.indexOf('dishes')); // tiny, but this evening
    const noTinyNow = rankPicks({ habits: day, isDone: (h) => h.id === 'water', part: 'morning', lowEnergy: true, seed: 's' });
    expect(noTinyNow[0]!.id).toBe('breathe');
  });

  it('is the same for the same round and moves on with "Another one" (at most twice)', () => {
    const input = { habits: day, isDone: none, part: 'morning' as const, lowEnergy: false, seed: `${DAY}:1` };
    const first = pickOne(input)!;
    expect(pickOne(input)!.id).toBe(first.id);
    const second = pickOne({ ...input, exclude: [first.id] })!;
    const third = pickOne({ ...input, exclude: [first.id, second.id] })!;
    expect(new Set([first.id, second.id, third.id]).size).toBe(3);
    expect(MAX_REPICKS).toBe(2);
    // other rounds can start elsewhere (a stable shuffle within the same part of the day)
    const firsts = new Set(Array.from({ length: 12 }, (_, r) => pickOne({ ...input, seed: `${DAY}:${r}` })!.id));
    expect(firsts.size).toBeGreaterThan(1);
    for (const id of firsts) expect(['water', 'bed', 'dishes']).toContain(id);
  });

  it('knows a low-energy day: a tired or heavy latest check-in, a gentle week, or a tiny version used today', () => {
    const mood = (m: MoodEntry['mood'], at: string, dateKey = DAY): MoodEntry => ({ id: at, mood: m, intensity: null, note: '', dateKey, at });
    const base = { day: DAY, moods: [] as MoodEntry[], gentleUntil: null as string | null, completions: {} };
    expect(lowEnergyDay(base)).toBe(false);
    expect(lowEnergyDay({ ...base, moods: [mood('tired', `${DAY}T08:00:00Z`)] })).toBe(true);
    expect(lowEnergyDay({ ...base, moods: [mood('overwhelmed', '2026-12-02T08:00:00Z', '2026-12-02')] })).toBe(false); // yesterday
    expect(lowEnergyDay({ ...base, moods: [mood('tired', `${DAY}T08:00:00Z`), mood('happy', `${DAY}T09:30:00Z`)] })).toBe(false); // feeling better since
    expect(lowEnergyDay({ ...base, gentleUntil: '2026-12-06' })).toBe(true);
    expect(lowEnergyDay({ ...base, gentleUntil: '2026-12-01' })).toBe(false);
    const tiny = { [`habit:x:${DAY}`]: { key: `habit:x:${DAY}`, habitId: 'x', dateKey: DAY, at: '', xp: 5, lowEnergy: true } };
    expect(lowEnergyDay({ ...base, completions: tiny })).toBe(true);
  });
});

/* -------------------------------------------------------------- break it down */

describe('"Break it down": one step at a time', () => {
  const steps = [
    { id: 's1', title: 'Open the dishwasher' },
    { id: 's2', title: 'Put the cups away' },
    { id: 's3', title: 'Put the plates away' },
  ];

  it('the current step is the first one not ticked, with First / Next / Last in front', () => {
    expect(currentStep(steps, [])).toBe(0);
    expect(currentStep(steps, ['s2'])).toBe(0);
    expect(currentStep(steps, ['s1', 's2'])).toBe(2);
    expect(currentStep(steps, ['s3', 's1', 's2'])).toBe(-1);
    expect([stepLead(0, 3), stepLead(1, 3), stepLead(2, 3), stepLead(0, 1)]).toEqual(['First', 'Next', 'Last', 'First']);
    expect(canStopHere(steps, [])).toBe(false);
    expect(canStopHere(steps, ['s1'])).toBe(true);
    expect(canStopHere(steps, ['s1', 's2', 's3'])).toBe(false);
    // a tick for a step the habit no longer has doesn't count
    expect(ticked({ steps }, ['gone', 's1'])).toEqual(['s1']);
  });

  it('ticks steps in order, Undo unticks the newest, and the last one finishes the task', () => {
    const h = useHabits.getState().addHabit({ title: 'Empty the dishwasher', emoji: '🍽️', category: 'household', size: 'small', timeOfDay: 'morning', schedule: { kind: 'daily' }, steps });
    expect(tickCurrentStep(h, DAY)).toEqual({ checked: [h.steps[0]!.id], finished: false });
    expect(tickCurrentStep(h, DAY).checked).toEqual([h.steps[0]!.id, h.steps[1]!.id]);
    expect(untickLastStep(h, DAY)).toEqual([h.steps[0]!.id]);
    tickCurrentStep(h, DAY);
    const last = tickCurrentStep(h, DAY);
    expect(last.finished).toBe(true);
    expect(useHabits.getState().stepChecks[stepsKey(h.id, DAY)]).toHaveLength(3);
    // nothing more to tick
    expect(tickCurrentStep(h, DAY).finished).toBe(false);
  });

  it('the first step and "That’s enough for now" count as the tiny version; every step counts as the full one', () => {
    const a = useHabits.getState().addHabit({ title: 'Tidy one surface', emoji: '🧺', category: 'household', size: 'small', timeOfDay: 'morning', schedule: { kind: 'daily' }, steps: ['Clear it', 'Wipe it', 'One nice thing back'] });
    const b = useHabits.getState().addHabit({ title: 'Read 5 pages', emoji: '📖', category: 'learning', size: 'small', timeOfDay: 'morning', schedule: { kind: 'daily' }, steps: ['Find the book', 'Read'] });
    tickCurrentStep(a, DAY);
    expect(canStopHere(a.steps, ticked(a, useHabits.getState().stepChecks[stepsKey(a.id, DAY)]))).toBe(true);
    const tiny = completeHabit(a.id, { lowEnergy: true, now: new Date(T0) });
    expect(tiny).toMatchObject({ status: 'completed', xp: LOW_ENERGY_XP });
    expect(useHabits.getState().completions[`habit:${a.id}:${DAY}`]!.lowEnergy).toBe(true);
    tickCurrentStep(b, DAY);
    expect(tickCurrentStep(b, DAY).finished).toBe(true);
    expect(completeHabit(b.id, { now: new Date(T0) })).toMatchObject({ status: 'completed', xp: HABIT_XP.small });
    expect(useHabits.getState().completions[`habit:${b.id}:${DAY}`]!.lowEnergy).toBe(false);
  });

  it('steps are written inline: trimmed, at most 8, and a removed step can be put back where it was', () => {
    const h = useHabits.getState().addHabit({ title: 'Make the bed', emoji: '🛏️', category: 'household', size: 'small', timeOfDay: 'morning', schedule: { kind: 'daily' } });
    expect(addStep(h.id, '   ')).toBeNull();
    const a = addStep(h.id, '  Pull the duvet up  ')!;
    addStep(h.id, 'Plump the pillow');
    addStep(h.id, 'Fold the blanket');
    expect(a.title).toBe('Pull the duvet up');
    const removed = removeStep(h.id, useHabits.getState().habits[0]!.steps[1]!.id)!;
    expect(removed.step.title).toBe('Plump the pillow');
    expect(useHabits.getState().habits[0]!.steps.map((s) => s.title)).toEqual(['Pull the duvet up', 'Fold the blanket']);
    restoreStep(h.id, removed.step, removed.index);
    restoreStep(h.id, removed.step, removed.index); // twice changes nothing
    expect(useHabits.getState().habits[0]!.steps.map((s) => s.title)).toEqual(['Pull the duvet up', 'Plump the pillow', 'Fold the blanket']);
    for (let i = 0; i < 10; i += 1) addStep(h.id, `Step ${i}`);
    expect(useHabits.getState().habits[0]!.steps).toHaveLength(STEPS_MAX);
    expect(addStep(h.id, 'One too many')).toBeNull();
  });
});

/* ------------------------------------------------------------------ timers */

describe('quick timers: tools, never deadlines', () => {
  const water = () =>
    useHabits.getState().addHabit({ title: 'Drink a glass of water', emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'morning', schedule: { kind: 'daily' } });

  it('a 2-minute timer counts down by the wall clock, with a heads-up in its last minute', () => {
    const h = water();
    const res = startQuickTimer(h.id, 2, { now: T0 });
    expect(res.status).toBe('started');
    const f = useFocus.getState();
    expect(f.quick).toEqual({ habitId: h.id, sessionId: f.active!.id, minutes: 2 });
    expect(f.active).toMatchObject({ kind: 'focus', task: 'Drink a glass of water', plannedMs: 2 * MIN });
    expect(f.lastMinutes).toBe(10); // the Focus screen keeps its own length
    const at = (ms: number) => quickPhase(useFocus.getState(), T0 + ms);
    expect(at(0)).toMatchObject({ kind: 'running', remaining: 2 * MIN, headsUp: false });
    expect(minutesLeft(2 * MIN)).toBe(2);
    expect(minutesLeft(61_000)).toBe(2);
    expect(minutesLeft(60_000)).toBe(1);
    expect(minutesLeft(1_000)).toBe(1);
    expect(minutesLeft(0)).toBe(0);
    expect(at(59_000)).toMatchObject({ headsUp: false });
    expect(at(60_000)).toMatchObject({ headsUp: true, remaining: 60_000 });
    expect(at(119_000)).toMatchObject({ headsUp: true });
    expect(at(120_000)).toMatchObject({ kind: 'running', remaining: 0, headsUp: false });
    expect(fractionLeft(useFocus.getState().active!, T0 + 30_000)).toBeCloseTo(0.75);
  });

  it('a paused timer never runs out and gives no heads-up; a 1-minute one has none either', () => {
    const h = water();
    startQuickTimer(h.id, 5, { now: T0 });
    pauseFocus(T0 + 4.5 * MIN);
    const a = useFocus.getState().active!;
    expect(headsUpDue(a, T0 + 4.6 * MIN)).toBe(false);
    expect(settleQuick(T0 + 60 * MIN)).toBe(false);
    expect(quickPhase(useFocus.getState(), T0 + 60 * MIN)).toMatchObject({ kind: 'running', remaining: 30_000 });
    expect(headsUpDue({ ...a, plannedMs: MIN, pausedAt: null, pausedTotalMs: 0 }, T0 + 30_000)).toBe(false);
  });

  it('one timer at a time: a second start shows the running one instead', () => {
    const h = water();
    const other = useHabits.getState().addHabit({ title: 'Stretch', emoji: '🤸', category: 'movement', size: 'small', timeOfDay: 'morning', schedule: { kind: 'daily' } });
    startQuickTimer(h.id, 2, { now: T0 });
    expect(startQuickTimer(other.id, 5, { now: T0 + 1000 }).status).toBe('busy');
    expect(useFocus.getState().quick!.habitId).toBe(h.id);
    // a Focus-screen session running counts too
    finishQuick({ now: T0 + 2000 });
    startFocus('Write the report', 25, T0 + 3000);
    expect(startQuickTimer(h.id, 2, { now: T0 + 4000 }).status).toBe('busy');
    expect(quickPhase(useFocus.getState(), T0 + 5000).kind).toBe('other');
    expect(startQuickTimer('missing', 2).status).toBe('busy');
  });

  it('survives the background: on resume it is recorded as ending when its time ran out, as a focus session', () => {
    const h = water();
    startQuickTimer(h.id, 2, { now: T0 });
    // the app was away for an hour: the time left is worked out from the start and the length
    const back = T0 + 60 * MIN;
    expect(quickPhase(useFocus.getState(), back)).toMatchObject({ kind: 'running', remaining: 0 });
    // app start / back into view settles it (lifecycle), or the Home watcher does, whichever comes first
    expect(settleFocus(back)).not.toBeNull();
    const f = useFocus.getState();
    expect(f.active).toBeNull();
    const session = f.sessions[0]!;
    expect(session).toMatchObject({ id: f.quick!.sessionId, status: 'completed', focusedMinutes: 2, plannedMinutes: 2 });
    expect(Date.parse(session.endedAt)).toBe(T0 + 2 * MIN); // dated when it ran out, not when the app came back
    expect(session.xp).toBeGreaterThan(0); // 2 minutes or more earns focus
    expect(useProgress.getState().sunbeam[DAY]!.keys.some((k) => k.startsWith('focus:'))).toBe(true); // a step today
    expect(quickPhase(f, back)).toEqual({ kind: 'ended', quick: f.quick });
    // settling again changes nothing
    expect(settleQuick(back + 1000)).toBe(false);
  });

  it('the Home watcher settles it at the moment it runs out', () => {
    const h = water();
    startQuickTimer(h.id, 2, { now: T0 });
    expect(settleQuick(T0 + 119_000)).toBe(false);
    expect(settleQuick(T0 + 120_000)).toBe(true);
    expect(quickPhase(useFocus.getState(), T0 + 120_500).kind).toBe('ended');
  });

  it('"Add 2 minutes" goes on as a new short session for the same task; Done and Stop clear it', () => {
    const h = water();
    startQuickTimer(h.id, 5, { now: T0 });
    settleQuick(T0 + 5 * MIN);
    const more = addMinutes(2, { now: T0 + 6 * MIN });
    expect(more.status).toBe('started');
    const f = useFocus.getState();
    expect(f.quick).toMatchObject({ habitId: h.id, minutes: 2 });
    expect(quickPhase(f, T0 + 6 * MIN)).toMatchObject({ kind: 'running', remaining: 2 * MIN });
    expect(f.sessions).toHaveLength(1);
    // Done: the timer's habit, so the sheet can check it off; the quick timer is answered
    expect(finishQuick({ now: T0 + 7 * MIN })).toBe(h.id);
    expect(useFocus.getState().quick).toBeUndefined();
    expect(useFocus.getState().active).toBeNull();
    // the minute focused before Done was too short to count: only the first session is recorded
    expect(useFocus.getState().sessions).toHaveLength(1);
    expect(finishQuick()).toBeNull();
  });

  it('an early stop keeps the minutes that count, and nothing is ever a failure', () => {
    const h = water();
    startQuickTimer(h.id, 10, { now: T0 });
    expect(finishQuick({ now: T0 + 4 * MIN + 10_000 })).toBe(h.id);
    expect(useFocus.getState().sessions[0]).toMatchObject({ status: 'ended-early', focusedMinutes: 4 });
  });

  it('a quick timer whose session was discarded (Cancel on the Focus screen) or whose habit is gone is let go', () => {
    const h = water();
    startQuickTimer(h.id, 2, { now: T0 });
    cancelFocus();
    expect(quickPhase(useFocus.getState(), T0).kind).toBe('none');
    tidyQuick(T0);
    expect(useFocus.getState().quick).toBeUndefined();
    startQuickTimer(h.id, 2, { now: T0 });
    settleQuick(T0 + 2 * MIN);
    useHabits.getState().deleteHabit(h.id);
    tidyQuick(T0 + 3 * MIN);
    expect(useFocus.getState().quick).toBeUndefined();
  });

  it('saves from before the focus batch load unchanged; a damaged quick timer is dropped', () => {
    const old = { active: null, sessions: [], lastMinutes: 10, breakMinutes: 5, offerBreak: true };
    expect(normalizeFocus(old)).toEqual(old);
    expect(FOCUS_PERSIST.normalize({ ...old, headsUp: false, quick: { habitId: 'h1', sessionId: 'focus_1', minutes: 5 } })).toEqual({
      ...old,
      headsUp: false,
      quick: { habitId: 'h1', sessionId: 'focus_1', minutes: 5 },
    });
    expect(normalizeFocus({ ...old, headsUp: 'yes', quick: { habitId: 7 } })).toEqual(old);
  });

  it('another tab answering the timer clears it here too', async () => {
    const off = installCrossTabSync({ reload: vi.fn(), seal: vi.fn() });
    try {
      const h = water();
      startQuickTimer(h.id, 2, { now: T0 });
      const theirs = JSON.parse(localStorage.getItem('tc.focus.v1')!);
      delete theirs.state.quick;
      theirs.state.active = null;
      localStorage.setItem('tc.focus.v1', JSON.stringify(theirs));
      window.dispatchEvent(new StorageEvent('storage', { key: 'tc.focus.v1', newValue: JSON.stringify(theirs), storageArea: localStorage }));
      await vi.waitFor(() => expect(useFocus.getState().quick).toBeUndefined());
    } finally {
      off();
    }
  });

  it('the disc: a wedge for the time left, from 12 o’clock clockwise, and a darker edge', () => {
    expect(wedgePath(0, 10)).toBe('');
    expect(wedgePath(1, 10)).toContain('A 10 10 0 1 1');
    expect(wedgePath(0.25, 10, 10, 10)).toBe('M 10 10 L 10 0 A 10 10 0 0 1 20.00 10.00 Z');
    expect(wedgePath(0.75, 10, 10, 10)).toContain(' 0 1 1 ');
    expect(shade('#8FD0F0')).toBe('#4f7284');
  });
});

/* ---------------------------------------------------------- now / next / later */

describe('Now / Next / Later: the shape of the day', () => {
  it('buckets by the part of the day it is now; parts that are over belong to none', () => {
    expect(['morning', 'afternoon', 'evening', 'anytime'].map((p) => bucketOf(p as TimeOfDay, 'morning'))).toEqual(['now', 'next', 'later', 'anytime']);
    expect(['morning', 'afternoon', 'evening', 'anytime'].map((p) => bucketOf(p as TimeOfDay, 'afternoon'))).toEqual([null, 'now', 'next', 'anytime']);
    expect(['morning', 'afternoon', 'evening', 'anytime'].map((p) => bucketOf(p as TimeOfDay, 'evening'))).toEqual([null, null, 'now', 'anytime']);
    expect(inFilter('morning', 'evening', 'all')).toBe(true);
    expect(inFilter('morning', 'evening', 'now')).toBe(false);
    expect(inFilter('evening', 'morning', 'later')).toBe(true);
  });

  it('counts only what is still to do', () => {
    const hs = [habit('a', 'morning'), habit('b', 'morning'), habit('c', 'afternoon'), habit('d', 'evening'), habit('e', 'anytime'), habit('f', 'anytime')];
    const done = new Set(['b', 'f']);
    expect(bucketCounts(hs, (h) => done.has(h.id), 'morning')).toEqual({ now: 1, next: 1, later: 1, anytime: 1 });
    expect(bucketCounts(hs, (h) => done.has(h.id), 'evening')).toEqual({ now: 1, next: 0, later: 0, anytime: 1 });
  });
});

/* ---------------------------------------------------------------- brain dump */

describe('the brain dump (tc.braindump.v1)', () => {
  it('writes one thought per line, trimmed, and never an empty one', () => {
    expect(splitThoughts('  Email the landlord \n\n Buy oat milk\r\n   ')).toEqual(['Email the landlord', 'Buy oat milk']);
    const added = useBrainDump.getState().add('Email the landlord\nBuy oat milk', new Date(T0));
    expect(added.map((x) => x.text)).toEqual(['Email the landlord', 'Buy oat milk']);
    expect(added[0]).toMatchObject({ kept: false, task: false, at: new Date(T0).toISOString() });
    expect(useBrainDump.getState().add('   \n ')).toEqual([]);
    expect(useBrainDump.getState().add('x'.repeat(400))[0]!.text).toHaveLength(280);
  });

  it('keeps a thought, lets one go and puts it back in its place with Undo', () => {
    const [a, b, c] = useBrainDump.getState().add('one\ntwo\nthree');
    useBrainDump.getState().keep(b!.id);
    expect(useBrainDump.getState().items.find((x) => x.id === b!.id)!.kept).toBe(true);
    const gone = useBrainDump.getState().remove(a!.id)!;
    expect(useBrainDump.getState().items.map((x) => x.text)).toEqual(['two', 'three']);
    expect(useBrainDump.getState().remove('nope')).toBeNull();
    useBrainDump.getState().restore(gone.item, gone.index);
    useBrainDump.getState().restore(gone.item, gone.index);
    expect(useBrainDump.getState().items.map((x) => x.id)).toEqual([a!.id, b!.id, c!.id]);
  });

  it('a thought made into a task leaves the pad once a task with its name exists (never before)', () => {
    const [a, b] = useBrainDump.getState().add('Buy oat milk\nCall the dentist');
    useBrainDump.getState().markTask(a!.id);
    useBrainDump.getState().settle(['Read 5 pages']);
    expect(useBrainDump.getState().items).toHaveLength(2);
    useBrainDump.getState().settle(['buy OAT milk ']);
    expect(useBrainDump.getState().items.map((x) => x.id)).toEqual([b!.id]); // b was never sent: it stays
    const long = useBrainDump.getState().add('y'.repeat(120))[0]!;
    useBrainDump.getState().markTask(long.id);
    useBrainDump.getState().settle(['y'.repeat(80)]); // habit names are saved up to 80 characters
    expect(useBrainDump.getState().items.map((x) => x.id)).toEqual([b!.id]);
  });

  it('a damaged save loads what it can, one id each, at most 300 thoughts', () => {
    expect(normalizeBrainDump(null)).toEqual({ items: [] });
    expect(normalizeBrainDump({ items: [null, 3, { text: '  ' }, { id: 'a', text: 'ok', kept: 'yes' }, { id: 'a', text: 'dup' }] })).toEqual({
      items: [{ id: 'a', text: 'ok', at: '', kept: false, task: false }],
    });
    const many = { items: Array.from({ length: 320 }, (_, i) => ({ id: `d${i}`, text: `t${i}` })) };
    const out = normalizeBrainDump(many);
    expect(out.items).toHaveLength(DUMP_MAX_ITEMS);
    expect(out.items[0]!.id).toBe('d20'); // the newest are kept
  });

  it('is a registered, saved store: backups trial-load it, other tabs read it back, an erase removes it', async () => {
    expect(knownStoreKeys()).toContain(BRAINDUMP_STORE_KEY);
    expect(persistSpecFor(BRAINDUMP_STORE_KEY)).toBe(BRAINDUMP_PERSIST);
    expect(trialLoad(BRAINDUMP_STORE_KEY, JSON.stringify({ state: { items: [{ id: 'x', text: 'Hello' }] }, version: 1 }))).toEqual({
      items: [{ id: 'x', text: 'Hello', at: '', kept: false, task: false }],
    });
    expect(syncedStoreKeys()).toContain(BRAINDUMP_STORE_KEY);
    useBrainDump.getState().add('Saved here');
    const saved = JSON.parse(localStorage.getItem(BRAINDUMP_STORE_KEY)!);
    expect(saved.state.items[0].text).toBe('Saved here');
    const off = installCrossTabSync({ reload: vi.fn(), seal: vi.fn() });
    try {
      saved.state.items.push({ id: 'theirs', text: 'From the other tab', at: '', kept: true, task: false });
      localStorage.setItem(BRAINDUMP_STORE_KEY, JSON.stringify(saved));
      window.dispatchEvent(new StorageEvent('storage', { key: BRAINDUMP_STORE_KEY, newValue: JSON.stringify(saved), storageArea: localStorage }));
      await vi.waitFor(() => expect(useBrainDump.getState().items.map((x) => x.text)).toEqual(['Saved here', 'From the other tab']));
    } finally {
      off();
    }
    deleteAllLocalData(localStorage, null);
    expect(localStorage.getItem(BRAINDUMP_STORE_KEY)).toBeNull();
  });
});

/* -------------------------------------------------------------------- lines */

describe('the companion’s lines for the helpers', () => {
  it('are short, literal and kind: no pressure, deadlines, "missed", streaks or failure', () => {
    for (const line of allFocusLines()) {
      expect(line.length).toBeLessThanOrEqual(60);
      expect(line).not.toMatch(/miss|hurry|quick!|deadline|\blate\b|streak|fail|lose|lost|limited|only \d|!{2}/i);
      expect(line).not.toMatch(/'/); // typographic apostrophes
      expect(line.trim()).toBe(line);
    }
  });

  it('take turns in a fixed order', () => {
    const pool = FOCUS_LINES.headsUp;
    const said = Array.from({ length: pool.length * 2 }, () => focusLine('headsUp'));
    expect(new Set(said)).toEqual(new Set(pool));
    expect(said[0]).not.toBe(said[1]);
  });

  it('wait for a reply to end and never cut one off: one that stays up too long sees the line let go (b7 audit)', () => {
    const line = () => usePetLineStore.getState().text;
    usePetLineStore.setState({ text: null, ambient: false, waiting: false });
    // a reply showing: the helper's line waits, then comes once it has ended
    usePetLineStore.getState().say('Done. I told the snail.');
    sayWhenFree('Timer on. I am watching a cloud meanwhile.');
    expect(line()).toBe('Done. I told the snail.');
    vi.advanceTimersByTime(4500);
    expect(line()).toBe('Timer on. I am watching a cloud meanwhile.');
    vi.advanceTimersByTime(4500);
    // idle chatter gives way at once
    usePetLineStore.getState().say('That cloud is a spoon.', undefined, true);
    sayWhenFree('One minute left.');
    expect(line()).toBe('One minute left.');
    vi.advanceTimersByTime(4500);
    // a reply that stays up longer than the wait (~10 s): the line is let go, never said over it (it used to be)
    usePetLineStore.getState().say('A long reply.', 30_000);
    sayWhenFree('The timer is done.');
    vi.advanceTimersByTime(FREE_TRIES * 250 + 2000);
    expect(line()).toBe('A long reply.');
    vi.advanceTimersByTime(30_000);
    expect(line()).toBeNull();
  });

  it('say a waiting line only if it is still true when its moment comes', () => {
    const line = () => usePetLineStore.getState().text;
    usePetLineStore.setState({ text: null, ambient: false, waiting: false });
    let running = true;
    usePetLineStore.getState().say('Done. I told the snail.');
    sayWhenFree('I will sit here while the timer runs.', () => running);
    running = false; // (the timer was stopped meanwhile)
    vi.advanceTimersByTime(6000);
    expect(line()).toBeNull();
    // and one that is still true is said
    running = true;
    usePetLineStore.getState().say('Done. I told the snail.');
    sayWhenFree('I will sit here while the timer runs.', () => running);
    vi.advanceTimersByTime(4500);
    expect(line()).toBe('I will sit here while the timer runs.');
  });

  it('a quick timer’s line (its start, its last minute) is still true only while that very timer runs', () => {
    const h = useHabits.getState().addHabit({ title: 'Drink a glass of water', emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'morning', schedule: { kind: 'daily' } });
    const res = startQuickTimer(h.id, 5, { now: T0 });
    if (res.status !== 'started') throw new Error('not started');
    const still = whileTimer(res.active.id);
    expect(still()).toBe(true);
    cancelFocus();
    expect(still()).toBe(false);
    const again = startQuickTimer(h.id, 2, { now: T0 + 1000 });
    expect(again.status).toBe('started');
    expect(still()).toBe(false); // (another timer is not that one)
  });
});
