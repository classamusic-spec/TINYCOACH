/**
 * b7 together, "Do it together" (Mallow as a body double): the rules.
 * - The category → clip mapping (rules/together.ts): eight clips cover all sixteen categories; what the 3D world plays
 *   (`mimicWant`): nothing without a session, off Home, in Watch mode, during the first-run tour or asleep; the seed only
 *   breathes; reduced motion is still (no clip), low stimulation halves the motion, a low-energy day slows the pace.
 * - The session's state machine (features/together/session.ts): company → a gentle timer → its end (the session goes
 *   on), one at a time, stale sessions let go, the three endings, the tiny version first on a low day, the rare lines.
 * - The saved record (`tc.together.v1`): shape checks, the persist registry (backup trial-load), old saves load.
 * - The actions and the watcher's tick (features/together/actions.ts): start (Mallow wakes for it), the same task, another
 *   task, the timer, the endings, the timer's end noticed once, a line about every 2–3 minutes and no more, a session
 *   whose task was checked off or that went stale is let go, Mallow kept up through a bedtime nap (never a tuck-in).
 * - (b7 audit) A line that waited behind another reply is said only while still true: never after its session ended
 *   or was switched, never about a clip no longer playing, "Not now" not once a new session started.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HABIT_CATEGORIES, completionKey, useHabits } from '@/stores/habitStore';
import { LOW_PACE, LOW_STIM_AMP, MIMIC, MIMIC_CLIPS, MIMIC_SECONDS, mimicFor, mimicRest, mimicSeconds, mimicWant, type MimicWantInput } from '@/game/rules/together';
import {
  askFor,
  endOutcome,
  finishOrder,
  isStale,
  LINE_GAPS_MS,
  lineKind,
  minutesLeft,
  nextLineAt,
  phaseOf,
  SESSION_MAX_MS,
  startSession,
  TOGETHER_MINUTES,
  withTimer,
} from '@/features/together/session';
import { normalizeTogether, TOGETHER_PERSIST, TOGETHER_STORE_KEY, togetherLive, useTogether } from '@/stores/togetherStore';
import { knownStoreKeys, persistSpecFor, trialLoad } from '@/stores/persistRegistry';
import { allTogetherLines, MIMIC_LINES, TOGETHER_LINES } from '@/features/home/lines/together';
import { MIMIC_DOING } from '@/features/together/TogetherSheet';
import { __resetTogether, beginTogether, chooseTimer, endTogether, lineStillTrue, mimicNow, switchTogether, tickTogether } from '@/features/together/actions';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { useSettings } from '@/stores/settingsStore';
import { useProgress } from '@/stores/progressStore';
import { useProfile } from '@/stores/profileStore';
import { usePet } from '@/stores/petStore';
import { useEnergy } from '@/stores/energyStore';
import { useStage } from '@/game/scene/stageStore';
import { completeHabit } from '@/game/services/habitService';
import { sound } from '@/sound/soundEngine';

const DAY = '2026-12-03';
const T0 = Date.parse(`${DAY}T10:00:00Z`);

const input = (o: Partial<MimicWantInput> = {}): MimicWantInput => ({
  category: 'household',
  view: 'home',
  watching: false,
  tour: false,
  asleep: false,
  reduced: false,
  lowStim: false,
  lowEnergy: false,
  stage: 3,
  ...o,
});

describe('the category → clip mapping', () => {
  it('gives every category one of about eight clips, each clip used, the variants as the brief has them', () => {
    for (const c of HABIT_CATEGORIES) expect(MIMIC_CLIPS).toContain(MIMIC[c].clip);
    expect(new Set(HABIT_CATEGORIES.map((c) => MIMIC[c].clip))).toEqual(new Set(MIMIC_CLIPS));
    expect(MIMIC_CLIPS).toHaveLength(8);
    expect(MIMIC.hydration).toEqual({ clip: 'sip', variant: 'cup' });
    expect(MIMIC.nourish).toEqual({ clip: 'sip', variant: 'berry' });
    expect(MIMIC.movement.clip).toBe('stretch');
    expect(MIMIC.mindfulness).toEqual({ clip: 'breathe', variant: 'glow' });
    expect(MIMIC.sensory).toEqual({ clip: 'breathe', variant: 'sway' });
    expect(MIMIC.rest.clip).toBe('rest');
    expect(MIMIC.household).toEqual({ clip: 'sweep', variant: 'broom' });
    expect(MIMIC.organization).toEqual({ clip: 'tidy', variant: 'pebbles' });
    expect(MIMIC.admin).toEqual({ clip: 'tidy', variant: 'letters' });
    expect(MIMIC['personal-care'].clip).toBe('wash');
    expect(MIMIC.learning).toEqual({ clip: 'scribe', variant: 'read' });
    expect(MIMIC.work).toEqual({ clip: 'scribe', variant: 'write' });
    expect(MIMIC.connection).toEqual({ clip: 'scribe', variant: 'letter' });
    expect(MIMIC.creative).toEqual({ clip: 'scribe', variant: 'paint' });
    expect(MIMIC.pets).toEqual({ clip: 'tidy', variant: 'snail' });
    expect(MIMIC.other).toEqual({ clip: 'breathe', variant: 'hum' });
  });

  it('treats an unknown or missing category as "other" (company and a hum)', () => {
    expect(mimicFor('gardening')).toEqual(MIMIC.other);
    expect(mimicFor(null)).toEqual(MIMIC.other);
  });

  it('every variant has Mallow’s lines about it and plain words for the sheet', () => {
    const variants = new Set(Object.values(MIMIC).map((m) => m.variant));
    for (const v of variants) {
      expect(MIMIC_LINES[v].length, v).toBeGreaterThan(0);
      expect(MIMIC_DOING[v], v).toMatch(/^[a-z]/);
    }
  });
});

describe('what the 3D world plays (mimicWant)', () => {
  it('plays the task’s clip on Home while a session runs, at full motion and the normal pace', () => {
    expect(mimicWant(input())).toEqual({ clip: 'sweep', variant: 'broom', still: false, amp: 1, pace: 1 });
  });

  it('plays nothing without a session, off Home, in Watch mode, during the first-run tour or asleep', () => {
    expect(mimicWant(input({ category: null }))).toBeNull();
    expect(mimicWant(input({ view: 'garden' }))).toBeNull();
    expect(mimicWant(input({ view: 'focus' }))).toBeNull();
    expect(mimicWant(input({ watching: true }))).toBeNull();
    expect(mimicWant(input({ tour: true }))).toBeNull();
    expect(mimicWant(input({ asleep: true }))).toBeNull();
  });

  it('reduced motion: no clip, a calm pose and the face (still); low stimulation: half the motion; a low day: slower', () => {
    expect(mimicWant(input({ reduced: true }))).toMatchObject({ still: true });
    expect(mimicWant(input({ lowStim: true }))).toMatchObject({ amp: LOW_STIM_AMP, still: false });
    expect(LOW_STIM_AMP).toBe(0.5);
    expect(mimicWant(input({ lowEnergy: true }))).toMatchObject({ pace: LOW_PACE });
    expect(mimicSeconds('sweep', LOW_PACE)).toBeCloseTo(MIMIC_SECONDS.sweep / LOW_PACE);
    expect(mimicRest(0, LOW_PACE)).toBeGreaterThan(mimicRest(0, 1));
  });

  it('the seed (before hatching) only breathes', () => {
    expect(mimicWant(input({ stage: 0, category: 'household' }))).toMatchObject({ clip: 'breathe', variant: 'glow' });
  });

  it('pauses calmly between plays (1.6–3.2 s), in a fixed order, never the same twice running', () => {
    const rests = Array.from({ length: 12 }, (_, i) => mimicRest(i));
    for (const r of rests) expect(r).toBeGreaterThanOrEqual(1.6 - 1e-9);
    for (const r of rests) expect(r).toBeLessThanOrEqual(3.2 + 1e-9);
    for (let i = 1; i < rests.length; i += 1) expect(rests[i]).not.toBe(rests[i - 1]);
    expect(mimicRest(3)).toBe(mimicRest(9));
  });
});

describe('the session’s state machine', () => {
  const s0 = startSession('h1', DAY, T0);

  it('starts as company (no timer): the clip starts at once, with no choice to make first', () => {
    expect(s0).toEqual({ habitId: 'h1', day: DAY, startedAt: T0, timer: null });
    expect(phaseOf(s0, T0 + 60_000)).toMatchObject({ kind: 'company' });
    expect(phaseOf(null, T0).kind).toBe('none');
  });

  it('offers a gentle timer of 2, 5, 10 or 25 minutes; its time comes from when it started', () => {
    expect([...TOGETHER_MINUTES]).toEqual([2, 5, 10, 25]);
    const s = withTimer(s0, 5, T0 + 30_000);
    expect(s.timer).toEqual({ minutes: 5, startedAt: T0 + 30_000 });
    const p = phaseOf(s, T0 + 30_000 + 61_000);
    expect(p.kind).toBe('timing');
    if (p.kind === 'timing') {
      expect(minutesLeft(p.remaining)).toBe(4);
      expect(p.fraction).toBeCloseTo((5 * 60_000 - 61_000) / (5 * 60_000));
    }
    expect(minutesLeft(59_000)).toBe(1);
    expect(minutesLeft(0)).toBe(0);
    // a view whose clock ticked just before the timer started still reads its length, never more
    const early = phaseOf(s, T0 + 29_000);
    expect(early.kind === 'timing' && minutesLeft(early.remaining)).toBe(5);
  });

  it('the timer’s end changes nothing else: the session goes on (company) until you choose', () => {
    const s = withTimer(s0, 2, T0);
    const p = phaseOf(s, T0 + 2 * 60_000 + 1);
    expect(p).toMatchObject({ kind: 'timer-done', endedAt: T0 + 120_000 });
    expect(phaseOf(withTimer(s, null, T0 + 200_000), T0 + 200_000).kind).toBe('company');
    expect(withTimer(s, 0, T0).timer).toBeNull();
  });

  it('one at a time: asking for the same task shows it, another task is offered as a switch', () => {
    expect(askFor(null, 'h1')).toBe('start');
    expect(askFor(s0, 'h1')).toBe('same');
    expect(askFor(s0, 'h2')).toBe('other');
  });

  it('lets a session go quietly when it is from another day, older than three hours, or from the future', () => {
    expect(isStale(s0, DAY, T0 + 60_000)).toBe(false);
    expect(isStale(s0, '2026-12-04', T0 + 60_000)).toBe(true);
    expect(isStale(s0, DAY, T0 + SESSION_MAX_MS + 1)).toBe(true);
    expect(SESSION_MAX_MS).toBe(3 * 3_600_000);
    expect(isStale(s0, DAY, T0 - 10 * 60_000)).toBe(true);
  });

  it('three endings: We did it (checked off), Just the tiny version (its tiny version), Not now (nothing changes)', () => {
    expect(endOutcome('done')).toEqual({ check: true, lowEnergy: false });
    expect(endOutcome('tiny')).toEqual({ check: true, lowEnergy: true });
    expect(endOutcome('not-now')).toEqual({ check: false, lowEnergy: false });
    expect(finishOrder(false)).toEqual(['done', 'tiny']);
    expect(finishOrder(true)).toEqual(['tiny', 'done']);
  });

  it('Mallow’s lines are rare: one at the start, then one every 2–3 minutes, its own task and company taking turns', () => {
    for (const g of LINE_GAPS_MS) {
      expect(g).toBeGreaterThanOrEqual(120_000);
      expect(g).toBeLessThanOrEqual(180_000);
    }
    expect(nextLineAt(T0, 1)).toBe(T0 + LINE_GAPS_MS[0]);
    expect(nextLineAt(T0, 2)).toBe(T0 + LINE_GAPS_MS[1]);
    expect(lineKind(2, true)).toBe('mimic');
    expect(lineKind(3, true)).toBe('company');
    // with no clip (reduced motion), only company lines: it never says it is doing something it isn't
    expect(lineKind(2, false)).toBe('company');
  });
});

describe('the saved record (tc.together.v1)', () => {
  it('keeps a well-formed session and drops a damaged one; old saves (no key) load with none', () => {
    const good = { session: { habitId: 'h1', day: DAY, startedAt: T0, timer: { minutes: 5, startedAt: T0 } } };
    expect(normalizeTogether(good)).toEqual(good);
    expect(normalizeTogether({ session: { ...good.session, timer: { minutes: 'x' } } }).session?.timer).toBeNull();
    expect(normalizeTogether({ session: { ...good.session, timer: { minutes: 999, startedAt: T0 } } }).session?.timer?.minutes).toBe(60);
    for (const bad of [null, 7, 'x', [], { session: 'x' }, { session: { habitId: '', day: DAY, startedAt: T0 } }, { session: { habitId: 'h', day: '2026-13-40', startedAt: T0 } }, { session: { habitId: 'h', day: DAY } }]) {
      expect(normalizeTogether(bad)).toEqual({ session: null });
    }
  });

  it('joins the persist registry: backed up, trial-loaded on restore, erased and exported with every tc.* key', () => {
    expect(TOGETHER_STORE_KEY).toBe('tc.together.v1');
    expect(knownStoreKeys()).toContain(TOGETHER_STORE_KEY);
    expect(persistSpecFor(TOGETHER_STORE_KEY)).toBe(TOGETHER_PERSIST);
    const raw = JSON.stringify({ state: { session: { habitId: 'h1', day: DAY, startedAt: T0, timer: null } }, version: 1 });
    expect(trialLoad(TOGETHER_STORE_KEY, raw)).toEqual({ session: { habitId: 'h1', day: DAY, startedAt: T0, timer: null } });
    expect(() => trialLoad(TOGETHER_STORE_KEY, JSON.stringify({ state: {}, version: 9 }))).toThrow();
  });
});

describe('Mallow’s lines while you work', () => {
  it('are short, calm and literal (the voice lint checks every pool; here: none asks or hurries)', () => {
    for (const l of allTogetherLines()) {
      expect(l.length).toBeLessThanOrEqual(56);
      expect(l).not.toMatch(/\b(hurry|quick|should|must|don’t forget|left)\b/i);
    }
    expect(TOGETHER_LINES.timerEnd.join(' ')).not.toMatch(/stop|over|end now/i);
  });
});

describe('the actions and the watcher', () => {
  let water = '';
  let bed = '';
  const said = () => usePetLineStore.getState().text;
  const clearLine = () => usePetLineStore.setState({ text: null, ambient: false, waiting: false });

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: false });
    vi.setSystemTime(T0);
    localStorage.clear();
    __resetTogether();
    useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0, motion: 'full', bedtimeHour: 22, wakeHour: 7 });
    useSettings.setState({ calm: undefined } as never);
    useProgress.getState().reset();
    useProgress.getState().hatch();
    useProfile.getState().reset();
    useProfile.setState({ onboarded: true, tutorialDone: true, petName: 'Mallow' });
    usePet.setState({ asleep: false, wokeAt: 0 });
    useEnergy.setState({ days: {} });
    useHabits.getState().reset();
    useTogether.setState({ session: null });
    useStage.setState({ view: 'home', cinematic: null });
    clearLine();
    water = useHabits.getState().addHabit({ title: 'Drink water', emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'anytime', schedule: { kind: 'daily' } }).id;
    bed = useHabits.getState().addHabit({ title: 'Make the bed', emoji: '🛏️', category: 'household', size: 'small', timeOfDay: 'anytime', schedule: { kind: 'daily' } }).id;
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('starts at once: the session is saved, Mallow says what it is doing, and the idle chatter rests', () => {
    expect(beginTogether(water)).toBe('started');
    expect(useTogether.getState().session).toEqual({ habitId: water, day: DAY, startedAt: T0, timer: null });
    expect(togetherLive()).toBe(true);
    expect(MIMIC_LINES.cup).toContain(said());
    expect(mimicNow()).toMatchObject({ clip: 'sip', variant: 'cup', still: false });
    expect(beginTogether(water)).toBe('same');
    expect(beginTogether(bed)).toBe('other');
    expect(useTogether.getState().session?.habitId).toBe(water);
    expect(beginTogether('nope')).toBe('missing');
  });

  it('under reduced motion it says a plain company line (no claim to be sipping) and plays no clip', () => {
    useSettings.getState().set({ motion: 'reduced' });
    beginTogether(water);
    expect(TOGETHER_LINES.start).toContain(said());
    expect(mimicNow()).toMatchObject({ still: true });
  });

  it('wakes a sleeping Mallow to do it with you; keeps it up through a bedtime nap, never through a tuck-in', () => {
    // bedtime (23:00): napping through it
    vi.setSystemTime(Date.parse(`${DAY}T23:00:00Z`));
    usePet.setState({ asleep: false, wokeAt: 0 });
    beginTogether(water);
    expect(usePet.getState().wokeAt).toBe(Date.now());
    // 19 minutes on (the 20-minute grace nearly over): the watcher tops it up before Mallow could doze off
    const woke = usePet.getState().wokeAt!;
    vi.setSystemTime(Date.now() + 10 * 60_000);
    tickTogether();
    expect(usePet.getState().wokeAt).toBe(woke);
    vi.setSystemTime(Date.now() + 9 * 60_000);
    tickTogether();
    expect(Date.now() - usePet.getState().wokeAt!).toBeLessThan(1000);
    expect(mimicNow()).not.toBeNull();
    // tucked in on purpose: left asleep
    usePet.setState({ asleep: true });
    vi.setSystemTime(Date.now() + 2 * 60_000);
    tickTogether();
    expect(usePet.getState().asleep).toBe(true);
  });

  it('switches to another task only when asked (the running one ends with nothing checked off)', () => {
    beginTogether(water);
    expect(switchTogether(bed)).toBe(true);
    expect(useTogether.getState().session?.habitId).toBe(bed);
    expect(useHabits.getState().completions).toEqual({});
  });

  it('the gentle timer: chosen, its end noticed once (a soft chime and a line), and the session goes on', () => {
    const play = vi.spyOn(sound, 'play').mockImplementation(() => {});
    beginTogether(water);
    chooseTimer(2);
    expect(useTogether.getState().session?.timer).toEqual({ minutes: 2, startedAt: T0 });
    clearLine();
    vi.setSystemTime(T0 + 120_500);
    tickTogether();
    expect(play.mock.calls.map(([k]) => k)).toContain('focus_complete');
    expect(TOGETHER_LINES.timerEnd).toContain(said());
    expect(useTogether.getState().session).not.toBeNull();
    play.mockClear();
    vi.setSystemTime(T0 + 122_000);
    tickTogether();
    expect(play.mock.calls.map(([k]) => k)).not.toContain('focus_complete');
    // low stimulation: the softer, shorter chime
    chooseTimer(2);
    useSettings.setState({ calm: { lowStim: true, fewerSurprises: false } } as never);
    vi.setSystemTime(T0 + 122_000 + 120_500);
    tickTogether();
    expect(play.mock.calls.map(([k]) => k)).toContain('success_soft_chime');
  });

  it('a timer that ended while the app was away shows as done, with no chime', () => {
    const play = vi.spyOn(sound, 'play').mockImplementation(() => {});
    beginTogether(water);
    chooseTimer(5);
    vi.setSystemTime(T0 + 60 * 60_000);
    tickTogether();
    expect(play.mock.calls.map(([k]) => k)).not.toContain('focus_complete');
    expect(phaseOf(useTogether.getState().session, Date.now()).kind).toBe('timer-done');
  });

  it('says about one line every 2–3 minutes while you work, never more (its own task and company in turn)', () => {
    beginTogether(bed);
    const lines: string[] = [];
    let last = said();
    for (let t = 0; t <= 10 * 60; t += 1) {
      vi.setSystemTime(T0 + t * 1000);
      clearLine();
      tickTogether();
      const now = said();
      if (now && now !== last) lines.push(now);
      last = now;
    }
    // ten minutes: four lines after the start one (150 s, 130 s, 175 s, 140 s → 2.5, 4.7, 7.6, 9.9 min)
    expect(lines).toHaveLength(4);
    expect(MIMIC_LINES.broom).toContain(lines[1]);
    expect(TOGETHER_LINES.company).toContain(lines[0]);
  });

  it('“We did it” and “Just the tiny version” hand back the task to check off; “Not now” changes nothing', () => {
    beginTogether(water);
    const out = endTogether('done');
    expect(out).toMatchObject({ lowEnergy: false });
    expect(out?.habit.id).toBe(water);
    expect(useTogether.getState().session).toBeNull();
    beginTogether(water);
    expect(endTogether('tiny')).toMatchObject({ lowEnergy: true });
    beginTogether(water);
    clearLine();
    expect(endTogether('not-now')).toBeNull();
    expect(TOGETHER_LINES.notNow).toContain(said());
    expect(useHabits.getState().completions).toEqual({});
  });

  it('a session whose task was checked off some other way, archived, deleted, or that went stale, simply ends', () => {
    beginTogether(water);
    completeHabit(water);
    expect(useHabits.getState().completions[completionKey(water, DAY)]).toBeTruthy();
    tickTogether();
    expect(useTogether.getState().session).toBeNull();
    beginTogether(bed);
    useHabits.getState().archiveHabit(bed);
    tickTogether();
    expect(useTogether.getState().session).toBeNull();
    expect(beginTogether(bed)).toBe('missing');
    useHabits.getState().restoreHabit(bed);
    beginTogether(bed);
    useHabits.getState().deleteHabit(bed);
    tickTogether();
    expect(useTogether.getState().session).toBeNull();
    const id = useHabits.getState().addHabit({ title: 'Read', emoji: '📖', category: 'learning', size: 'small', timeOfDay: 'anytime', schedule: { kind: 'daily' } }).id;
    beginTogether(id);
    vi.setSystemTime(T0 + SESSION_MAX_MS + 60_000);
    tickTogether();
    expect(useTogether.getState().session).toBeNull();
  });

  it('a low-energy day (energyOn(today) === "low") slows Mallow’s pace', () => {
    useEnergy.getState().setEnergy(DAY, 'low');
    beginTogether(bed);
    expect(mimicNow()).toMatchObject({ pace: LOW_PACE });
  });
});

describe('a line that waited is said only while it is still true (b7 audit)', () => {
  let water = '';
  let bed = '';
  /** Every line said from now on, in order. */
  let heard: string[] = [];
  let off = () => {};
  const together = (l: string) => allTogetherLines().includes(l);
  /** A reply is showing (a check's line, say): the session's line waits behind it. */
  const reply = (ms = 4200) => usePetLineStore.getState().say('That counts. All of it.', ms);

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: false });
    vi.setSystemTime(T0);
    localStorage.clear();
    __resetTogether();
    useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0, motion: 'full', bedtimeHour: 22, wakeHour: 7 });
    useSettings.setState({ calm: undefined } as never);
    useProgress.getState().reset();
    useProgress.getState().hatch();
    useProfile.getState().reset();
    useProfile.setState({ onboarded: true, tutorialDone: true, petName: 'Mallow' });
    usePet.setState({ asleep: false, wokeAt: 0 });
    useEnergy.setState({ days: {} });
    useHabits.getState().reset();
    useTogether.setState({ session: null });
    useStage.setState({ view: 'home', cinematic: null });
    usePetLineStore.setState({ text: null, ambient: false, waiting: false });
    water = useHabits.getState().addHabit({ title: 'Drink water', emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'anytime', schedule: { kind: 'daily' } }).id;
    bed = useHabits.getState().addHabit({ title: 'Make the bed', emoji: '🛏️', category: 'household', size: 'small', timeOfDay: 'anytime', schedule: { kind: 'daily' } }).id;
    heard = [];
    off = usePetLineStore.subscribe((st, prev) => {
      if (st.id !== prev.id && st.text) heard.push(st.text);
    });
  });
  afterEach(() => {
    off();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('the start line waits behind a reply and comes once it ends, while the session runs', () => {
    reply();
    beginTogether(water);
    expect(heard).toEqual(['That counts. All of it.']);
    vi.advanceTimersByTime(4500);
    expect(MIMIC_LINES.cup).toContain(heard[1]);
    expect(heard).toHaveLength(2);
  });

  it('“We did it” while it waits: the session is over, so its start line is let go (it came over the bag’s card)', () => {
    reply();
    beginTogether(water);
    expect(endTogether('done')?.habit.id).toBe(water);
    vi.advanceTimersByTime(15_000);
    expect(heard.filter(together)).toEqual([]);
    expect(usePetLineStore.getState().text).toBeNull();
  });

  it('switched to another task while it waits: the first one’s line is let go, the new one’s comes', () => {
    reply();
    beginTogether(water);
    expect(switchTogether(bed)).toBe(true);
    vi.advanceTimersByTime(15_000);
    expect(heard.filter(together)).toHaveLength(1);
    expect(MIMIC_LINES.broom).toContain(heard.filter(together)[0]);
  });

  it('a line about its own task needs that very clip still playing (reduced motion stops it: a still Mallow sips nothing)', () => {
    reply();
    beginTogether(water);
    useSettings.getState().set({ motion: 'reduced' });
    vi.advanceTimersByTime(15_000);
    expect(heard.filter(together)).toEqual([]);
    expect(useTogether.getState().session).not.toBeNull();
  });

  it('“Not now” is said after the end, but not once another session has started', () => {
    beginTogether(water);
    reply();
    endTogether('not-now');
    beginTogether(bed);
    vi.advanceTimersByTime(15_000);
    const said = heard.filter(together);
    expect(said.some((l) => (TOGETHER_LINES.notNow as readonly string[]).includes(l))).toBe(false);
    expect(MIMIC_LINES.broom).toContain(said.at(-1));
  });

  it('“the timer is done” only while that timer is still done (a new timer chosen meanwhile: let go)', () => {
    beginTogether(water);
    chooseTimer(2);
    vi.setSystemTime(T0 + 120_500);
    reply();
    tickTogether();
    chooseTimer(5);
    vi.advanceTimersByTime(15_000);
    expect(heard.some((l) => (TOGETHER_LINES.timerEnd as readonly string[]).includes(l))).toBe(false);
  });

  it('lineStillTrue: the same session (by when it started and which task), and for “Not now” none since', () => {
    expect(lineStillTrue(null, null, 'notNow')).toBe(true);
    beginTogether(water);
    const s = useTogether.getState().session!;
    expect(lineStillTrue(null, null, 'notNow')).toBe(false);
    expect(lineStillTrue(s, null, 'company')).toBe(true);
    expect(lineStillTrue(s, 'cup', 'mimic')).toBe(true);
    expect(lineStillTrue(s, 'broom', 'mimic')).toBe(false);
    expect(lineStillTrue({ ...s, startedAt: s.startedAt - 1 }, null, 'company')).toBe(false);
    expect(lineStillTrue(s, null, 'timerEnd')).toBe(false);
    useTogether.getState().setSession(null);
    expect(lineStillTrue(s, null, 'company')).toBe(false);
  });
});
