/**
 * Batch b7 (energy): days shaped by energy — the store and its data safety, the rules, and what a low day changes
 * away from Today's screen.
 * - the record (`tc.energy.v1`): one answer a day, kept 120 days; the question's day, the first day and the offer;
 *   the shape check (`normalizeEnergy`), the persist registry (backup trial-load, too-new, damaged), export, erase,
 *   restore and other tabs; saves from before b7 load empty;
 * - when Home asks (`energyQuestionDue`), what a Today task shows (`taskShown`), "Pick one for me" on a low day, the
 *   monthly recap's plain line, and Mallow's slow day (shorter strolls, calmer idle: pet/slowDay.ts).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { answerEnergy, markAsked, markOffered, noteSince } from '@/features/energy/actions';
import { energyQuestionDue } from '@/features/energy/question';
import { taskShown } from '@/features/energy/rules';
import { lowDaysLine, monthRecap, type RecapInput } from '@/features/memories/monthRecap';
import { lowEnergyDay, rankPicks } from '@/features/focus/pickOne';
import { buildExportPayload, deleteAllLocalData } from '@/features/settings/dataTools';
import { trialLoadBackup, validateBackupPayload } from '@/features/safety/backup';
import { knownStoreKeys, persistSpecFor, trialLoad, TrialLoadError } from '@/stores/persistRegistry';
import { syncedStoreKeys } from '@/stores/crossTab';
import {
  emptyEnergy,
  ENERGY_KEEP_DAYS,
  ENERGY_PERSIST,
  ENERGY_STORE_KEY,
  energyOn,
  keepRecent,
  normalizeEnergy,
  useEnergy,
  type Energy,
} from '@/stores/energyStore';
import type { Habit } from '@/stores/habitStore';
import { addDays } from '@/utils/time';
import { SLOW_IDLE, SLOW_TEMPO, slowHomeActivity } from '@/game/pet/slowDay';
import { mulberry32, WANDER, WanderBrain, type WanderInput } from '@/game/pet/wander';
import { buildWalkMap } from '@/game/world/walkMap';
import { gaitFor } from '@/game/pet/gait';

const DAY = '2026-12-09';
const saved = () => JSON.parse(localStorage.getItem(ENERGY_STORE_KEY) ?? 'null') as { state: Record<string, unknown>; version: number } | null;

beforeEach(() => {
  localStorage.clear();
  useEnergy.getState().reset();
});
afterEach(() => useEnergy.getState().reset());

describe('the energy record (tc.energy.v1)', () => {
  it('keeps one answer a day, saves it at once, and clears it with null (the shared contract)', () => {
    const { setEnergy } = useEnergy.getState();
    setEnergy(DAY, 'low');
    expect(energyOn(DAY)).toBe('low');
    expect(saved()).toEqual({ state: { days: { [DAY]: 'low' }, asked: null, since: null, offered: null }, version: 1 });
    setEnergy(DAY, 'good');
    expect(energyOn(DAY)).toBe('good');
    setEnergy(DAY, null);
    expect(energyOn(DAY)).toBeNull();
    expect(useEnergy.getState().days).toEqual({});
    // nonsense is ignored: a day that isn't one, an answer that isn't one
    setEnergy('yesterday', 'low');
    setEnergy('2026-02-30', 'low');
    setEnergy(DAY, 'tired' as Energy);
    expect(useEnergy.getState().days).toEqual({});
  });

  it('keeps the last 120 days of answers, counted back from the newest', () => {
    const { setEnergy } = useEnergy.getState();
    for (let i = 0; i < 130; i += 1) setEnergy(addDays(DAY, -i), i % 3 === 0 ? 'low' : 'okay');
    const days = Object.keys(useEnergy.getState().days).sort();
    expect(days).toHaveLength(ENERGY_KEEP_DAYS);
    expect(days[0]).toBe(addDays(DAY, -(ENERGY_KEEP_DAYS - 1)));
    expect(days.at(-1)).toBe(DAY);
    // a new day drops the oldest one
    setEnergy(addDays(DAY, 1), 'good');
    expect(Object.keys(useEnergy.getState().days).sort()[0]).toBe(addDays(DAY, -(ENERGY_KEEP_DAYS - 2)));
    const kept = { [DAY]: 'low' as Energy };
    expect(keepRecent(kept)).toBe(kept); // nothing to drop: the same object
  });

  it('remembers the question’s day (the latest), the first day (the earliest) and a good day’s offer', () => {
    noteSince(DAY);
    noteSince(addDays(DAY, 3));
    noteSince(addDays(DAY, -2));
    expect(useEnergy.getState().since).toBe(addDays(DAY, -2));
    markAsked(DAY);
    markAsked(addDays(DAY, -5)); // a clock set back never moves it back
    expect(useEnergy.getState().asked).toBe(DAY);
    answerEnergy(addDays(DAY, 1), 'low'); // an answer counts as asked that day
    expect(useEnergy.getState()).toMatchObject({ asked: addDays(DAY, 1), days: { [addDays(DAY, 1)]: 'low' } });
    markOffered(DAY);
    expect(useEnergy.getState().offered).toBe(DAY);
    for (const bad of ['', 'nope', '2026-13-01']) {
      noteSince(bad);
      markAsked(bad);
      markOffered(bad);
      answerEnergy(bad, 'good');
    }
    expect(useEnergy.getState()).toMatchObject({ since: addDays(DAY, -2), asked: addDays(DAY, 1), offered: DAY });
    expect(saved()!.state).toMatchObject({ since: addDays(DAY, -2), asked: addDays(DAY, 1), offered: DAY });
  });

  it('turns any saved record into a well-formed one (real days, known answers), and is stable', () => {
    expect(normalizeEnergy(null)).toEqual(emptyEnergy());
    expect(normalizeEnergy('x')).toEqual(emptyEnergy());
    expect(normalizeEnergy([])).toEqual(emptyEnergy());
    const raw = {
      days: { [DAY]: 'low', '2026-12-08': 'good', '2026-12-07': 'tired', yesterday: 'okay', '2026-02-30': 'low', __proto__: 'low' },
      asked: '2026-12-09',
      since: 'last week',
      offered: 5,
      extra: true,
    };
    const once = normalizeEnergy(raw);
    expect(once).toEqual({ days: { [DAY]: 'low', '2026-12-08': 'good' }, asked: DAY, since: null, offered: null });
    expect(normalizeEnergy(JSON.parse(JSON.stringify(once)))).toEqual(once);
    // a record of more than 120 days (an edited file) keeps the newest 120
    const many: Record<string, string> = {};
    for (let i = 0; i < 200; i += 1) many[addDays(DAY, -i)] = 'okay';
    expect(Object.keys(normalizeEnergy({ days: many }).days)).toHaveLength(ENERGY_KEEP_DAYS);
  });

  it('is registered: backups trial-load it, a newer one is refused, a damaged one is reported', () => {
    expect(knownStoreKeys()).toContain(ENERGY_STORE_KEY);
    expect(persistSpecFor(ENERGY_STORE_KEY)).toBe(ENERGY_PERSIST);
    expect(syncedStoreKeys()).toContain(ENERGY_STORE_KEY);
    const state = { days: { [DAY]: 'low' }, asked: DAY, since: '2026-12-01', offered: null };
    expect(trialLoad(ENERGY_STORE_KEY, JSON.stringify({ state, version: 1 }))).toEqual(state);
    // shapes that are wrong in parts load well-formed
    expect(trialLoad(ENERGY_STORE_KEY, JSON.stringify({ state: { days: 'nope', asked: 3 }, version: 1 }))).toEqual(emptyEnergy());
    const problem = (raw: string) => {
      try {
        trialLoad(ENERGY_STORE_KEY, raw);
        return null;
      } catch (e) {
        return e instanceof TrialLoadError ? e.problem : 'other';
      }
    };
    expect(problem(JSON.stringify({ state, version: 2 }))).toBe('too-new');
    expect(problem('{"state":')).toBe('damaged');
    expect(problem(JSON.stringify({ state: 'x', version: 1 }))).toBe('damaged');
  });

  it('goes with every export and backup, restores, and is erased with everything else', async () => {
    useEnergy.getState().setEnergy(DAY, 'low');
    localStorage.setItem('tc.profile.v1', JSON.stringify({ state: { onboarded: true, petName: 'Mallow' }, version: 2 }));
    localStorage.setItem('tc.progress.v1', JSON.stringify({ state: { hatched: true, stage: 2 }, version: 3 }));
    const payload = buildExportPayload(localStorage);
    expect(payload.data[ENERGY_STORE_KEY]).toEqual({ state: { days: { [DAY]: 'low' }, asked: null, since: null, offered: null }, version: 1 });
    const backup = await trialLoadBackup(validateBackupPayload(JSON.parse(JSON.stringify(payload))));
    expect(JSON.parse(backup.entries[ENERGY_STORE_KEY]!).state.days).toEqual({ [DAY]: 'low' });
    // a backup holding a damaged record is refused before anything is replaced
    const bad = JSON.parse(JSON.stringify(payload));
    bad.data[ENERGY_STORE_KEY] = { state: { days: {} }, version: 9 };
    await expect(trialLoadBackup(validateBackupPayload(bad))).rejects.toMatchObject({ problem: 'too-new' });
    deleteAllLocalData(localStorage, null);
    expect(localStorage.getItem(ENERGY_STORE_KEY)).toBeNull();
  });

  it('a save from before b7 (no key) loads an empty record; a saved one loads as it was', async () => {
    vi.resetModules();
    localStorage.clear();
    const fresh = (await import('@/stores/energyStore')).useEnergy.getState();
    expect(fresh.days).toEqual({});
    expect(fresh.since).toBeNull();
    vi.resetModules();
    localStorage.setItem(ENERGY_STORE_KEY, JSON.stringify({ state: { days: { [DAY]: 'good', bad: 'x' }, asked: DAY, since: '2026-12-01', offered: null }, version: 1 }));
    const loaded = (await import('@/stores/energyStore')).useEnergy.getState();
    expect(loaded).toMatchObject({ days: { [DAY]: 'good' }, asked: DAY, since: '2026-12-01', offered: null });
  });
});

describe('when Home asks “How’s your energy today?”', () => {
  const base = { today: DAY, since: '2026-12-08', asked: '2026-12-08', answer: null };
  it('on the first calm open of a day, from the day after this device first knew it, once a day, never once answered', () => {
    expect(energyQuestionDue(base)).toBe(true);
    expect(energyQuestionDue({ ...base, since: null })).toBe(false); // not noted yet
    expect(energyQuestionDue({ ...base, since: DAY })).toBe(false); // the first day (or the day the app updated) stays quiet
    expect(energyQuestionDue({ ...base, asked: DAY })).toBe(false); // never twice a day (answered or skipped)
    expect(energyQuestionDue({ ...base, answer: 'okay' })).toBe(false); // Today's chip answered it
    expect(energyQuestionDue({ ...base, asked: null })).toBe(true);
    // b7 audit: when the day moves back (a later day start, a zone further west, a backup from a device ahead), a skip
    // made on the later day still holds: the question doesn't come back after every skip
    expect(energyQuestionDue({ ...base, asked: addDays(base.today, 1) })).toBe(false);
  });

  it('a skip on a day that is ahead of today holds: skipping never brings the question straight back (b7 audit)', () => {
    const ahead = '2026-12-10';
    const today = '2026-12-09';
    markAsked(ahead);
    for (let i = 0; i < 3; i += 1) {
      expect(energyQuestionDue({ today, since: '2026-12-01', asked: useEnergy.getState().asked, answer: null })).toBe(false);
      markAsked(today); // what a skip does
    }
    expect(useEnergy.getState().asked).toBe(ahead);
    expect(energyQuestionDue({ today: '2026-12-11', since: '2026-12-01', asked: useEnergy.getState().asked, answer: null })).toBe(true);
  });
});

describe('what Today shows for a task', () => {
  const walk = { title: 'Morning walk', lowEnergy: 'Step outside' };
  it('on a low day the tiny version is the task; a done one shows what was done; other days stay as they are', () => {
    expect(taskShown(walk, 'low')).toEqual({ title: 'Step outside', tiny: true, full: 'Morning walk' });
    expect(taskShown(walk, 'okay')).toEqual({ title: 'Morning walk', tiny: false, full: 'Morning walk' });
    expect(taskShown(walk, 'good')).toMatchObject({ title: 'Morning walk', tiny: false });
    expect(taskShown(walk, null)).toMatchObject({ title: 'Morning walk', tiny: false });
    expect(taskShown(walk, 'low', { lowEnergy: true })).toMatchObject({ title: 'Step outside', tiny: true });
    expect(taskShown(walk, 'low', { lowEnergy: false })).toMatchObject({ title: 'Morning walk', tiny: false });
    // a task without a tiny version stays itself
    expect(taskShown({ title: 'Read a page' }, 'low')).toMatchObject({ title: 'Read a page', tiny: false });
    expect(taskShown({ title: 'Read a page', lowEnergy: '   ' }, 'low')).toMatchObject({ title: 'Read a page', tiny: false });
  });
});

describe('“Pick one for me” on a low day', () => {
  const h = (id: string, size: Habit['size']): Habit =>
    ({ id, title: id, emoji: '🌱', category: 'movement', size, timeOfDay: 'morning', schedule: { kind: 'daily' }, steps: [], archived: false, createdAt: '', order: 0 }) as Habit;
  it('picks tiny ones first', () => {
    const habits = [h('big', 'big'), h('small', 'small'), h('tiny', 'tiny')];
    expect(lowEnergyDay({ day: DAY, moods: [], gentleUntil: null, completions: {}, energy: 'low' })).toBe(true);
    expect(lowEnergyDay({ day: DAY, moods: [], gentleUntil: null, completions: {}, energy: 'good' })).toBe(false);
    expect(lowEnergyDay({ day: DAY, moods: [], gentleUntil: null, completions: {} })).toBe(false);
    const ranked = rankPicks({ habits, isDone: () => false, part: 'morning', lowEnergy: true, seed: 'x' }).map((x) => x.id);
    expect(ranked).toEqual(['tiny', 'small', 'big']);
  });
});

describe('the monthly recap says it plainly', () => {
  const showed = new Set(['2026-11-03', '2026-11-04', '2026-11-10']);
  it('a count of low-energy days and the ones showed up on — never “0 of them”, nothing when there were none', () => {
    expect(lowDaysLine([], showed)).toBeNull();
    expect(lowDaysLine(['2026-11-20'], showed)).toBe('You had 1 low-energy day.');
    expect(lowDaysLine(['2026-11-03'], showed)).toBe('You had 1 low-energy day and showed up on it.');
    expect(lowDaysLine(['2026-11-03', '2026-11-04'], showed)).toBe('You had 2 low-energy days and showed up on all 2.');
    expect(lowDaysLine(['2026-11-03', '2026-11-04', '2026-11-10', '2026-11-12', '2026-11-20', '2026-11-21'], new Set([...showed, '2026-11-12', '2026-11-20']))).toBe(
      'You had 6 low-energy days and showed up on 5 of them.',
    );
  });

  it('follows the month’s days line, counts only that month, and stays within the card’s five', () => {
    const input: RecapInput = {
      month: '2026-11',
      petName: 'Mallow',
      showedUpDays: ['2026-11-03', '2026-11-04', '2026-11-10', '2026-12-01'],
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
      lowDays: ['2026-11-03', '2026-11-03', '2026-11-20', '2026-12-01'],
    };
    const r = monthRecap(input);
    expect(r.lines.map((l) => l.kind)).toEqual(['days', 'energy']);
    expect(r.lines[1]!.text).toBe('You had 2 low-energy days and showed up on 1 of them.');
    expect(monthRecap({ ...input, lowDays: undefined }).lines.map((l) => l.kind)).toEqual(['days']);
  });
});

describe('Mallow takes it slow on a low day (pet/slowDay.ts)', () => {
  const map = buildWalkMap({ env: 'env-meadow', bedBlooms: 3, body: gaitFor(3).body, crown: gaitFor(3).crown });
  /** Seconds away from home and strolls begun over `seconds` with a tempo (or Home's own). */
  function stroll(tempo: typeof SLOW_TEMPO | null, seed: number, seconds = 1800) {
    const brain = new WanderBrain(map, 3, seed);
    const input: WanderInput = { want: 'roam', busy: false, faceHeading: 0, night: 0, tempo };
    let away = 0;
    let strolls = 0;
    let second = 0;
    let last = 'rest';
    let leg = 0;
    for (let t = 0; t < seconds; t += 1 / 30) {
      const f = brain.update(1 / 30, input);
      if (!f.atHome) away += 1 / 30;
      if (f.state === 'walk' && last !== 'walk' && last !== 'turn') {
        leg = f.spot === null ? 0 : leg + 1;
        if (leg === 1) strolls += 1;
        if (leg === 2) second += 1;
      }
      if (f.atHome && f.state === 'rest') leg = 0;
      last = f.state;
    }
    return { away, strolls, second };
  }

  it('rests longer, visits for less time and never goes on to a second spot', () => {
    expect(SLOW_TEMPO.rest[0]).toBeGreaterThan(WANDER.rest[0]);
    expect(SLOW_TEMPO.rest[1]).toBeGreaterThan(WANDER.rest[1]);
    expect(SLOW_TEMPO.activity[1]).toBeLessThan(WANDER.activity[1]);
    expect(SLOW_TEMPO.chainChance).toBe(0);
    let slow = { away: 0, strolls: 0, second: 0 };
    let usual = { away: 0, strolls: 0, second: 0 };
    for (const seed of [3, 11, 29]) {
      const s = stroll(SLOW_TEMPO, seed);
      const u = stroll(null, seed);
      slow = { away: slow.away + s.away, strolls: slow.strolls + s.strolls, second: slow.second + s.second };
      usual = { away: usual.away + u.away, strolls: usual.strolls + u.strolls, second: usual.second + u.second };
    }
    expect(slow.strolls).toBeGreaterThan(0);
    expect(slow.strolls).toBeLessThan(usual.strolls);
    expect(slow.away).toBeLessThan(usual.away * 0.75);
    expect(slow.second).toBe(0);
  });

  it('at home it mostly sits or watches the sky; its idle bits are rarer and only the quiet ones', () => {
    const rng = mulberry32(5);
    const picks = Array.from({ length: 400 }, () => slowHomeActivity(rng, 0));
    expect(new Set(picks)).toEqual(new Set(['sit', 'sky', 'look']));
    expect(picks.filter((p) => p === 'sit').length).toBeGreaterThan(160);
    const night = Array.from({ length: 200 }, () => slowHomeActivity(rng, 1));
    expect(new Set(night)).toEqual(new Set(['sit', 'sky']));
    expect(SLOW_IDLE.every[0]).toBeGreaterThanOrEqual(14);
    // the rig draws its pick from [0, quiet): a look around (< 0.35) or a small wiggle (< 0.6), never the tilt or the hop
    expect(SLOW_IDLE.quiet).toBe(0.6);
  });
});
