/**
 * b9 routine, "One at a time": the run's pure rules (src/features/routine/rules.ts) — the order (done tasks keep their
 * places, first to last), the current and the next task, "Later" moving a task to the end (and only for that run), the
 * end, the words, and the rest while the moment plays; plus the energy day's tiny version as the task (the sheet shows
 * what features/energy/rules.ts `taskShown` says, as Today does), and the way in's threshold.
 */
import { describe, expect, it } from 'vitest';
import { doneLine, endTitle, moveLater, nowStatus, PART_ICON, REST, restOver, runOrder, runTitle, runView, STATE_WORD } from '@/features/routine/rules';
import { canOffer, OFFER_FROM } from '@/features/routine/runStore';
import { taskShown } from '@/features/energy/rules';
import { STEP_BEAT_MS } from '@/features/home/moments/sequence';
import { STEP_OVER_MS } from '@/features/home/sheetRest';
import { TIME_OF_DAY_LABEL, TIME_OF_DAY_ORDER } from '@/stores/habitStore';

type T = { id: string; title: string; lowEnergy?: string };
const A: T = { id: 'a', title: 'Brush teeth' };
const B: T = { id: 'b', title: 'Wash face', lowEnergy: 'Splash some water' };
const C: T = { id: 'c', title: 'Get dressed' };
const D: T = { id: 'd', title: 'Make breakfast' };
const MORNING = [A, B, C, D];

const doneSet = (...ids: string[]) => (t: T) => ids.includes(t.id);
const states = (v: ReturnType<typeof runView<T>>) => v.strip.map((c) => `${c.item.id}:${c.state}`).join(' ');

describe('the run’s order', () => {
  it('starts at the first task, the next one after it, the rest waiting, in the routine’s own order', () => {
    const v = runView(MORNING, doneSet());
    expect(states(v)).toBe('a:now b:next c:waiting d:waiting');
    expect(v.current).toBe(A);
    expect(v.next).toBe(B);
    expect(v.finished).toBe(false);
  });

  it('done tasks keep their places, ticked, from first to last; the current one is the first not done', () => {
    expect(states(runView(MORNING, doneSet('a')))).toBe('a:done b:now c:next d:waiting');
    expect(states(runView(MORNING, doneSet('a', 'b')))).toBe('a:done b:done c:now d:next');
    // (one done earlier from Today, out of order: it stays where it is in the strip)
    const v = runView(MORNING, doneSet('c'));
    expect(states(v)).toBe('a:now b:next c:done d:waiting');
    expect(runView(MORNING, doneSet('a', 'b', 'c')).next).toBeNull();
  });

  it('is over once every task is done (no current, no next)', () => {
    const v = runView(MORNING, doneSet('a', 'b', 'c', 'd'));
    expect(v.finished).toBe(true);
    expect(v.current).toBeNull();
    expect(v.next).toBeNull();
    expect(states(v)).toBe('a:done b:done c:done d:done');
    // an empty routine is never "finished"
    expect(runView([], doneSet()).finished).toBe(false);
  });
});

describe('“Later”', () => {
  it('moves the current task to the end of the run; the next one is now', () => {
    const later = moveLater([], 'a');
    expect(later).toEqual(['a']);
    const v = runView(MORNING, doneSet(), later);
    expect(states(v)).toBe('b:now c:next d:waiting a:waiting');
    expect(v.current).toBe(B);
  });

  it('keeps the order things were moved in, and moving one again sends it to the very end', () => {
    expect(runOrder(MORNING, ['a', 'b']).map((t) => t.id)).toEqual(['c', 'd', 'a', 'b']);
    expect(moveLater(['a', 'b'], 'a')).toEqual(['b', 'a']);
    // round the whole routine and back to where it started
    let later: string[] = [];
    for (const id of ['a', 'b', 'c', 'd']) later = moveLater(later, id);
    expect(runView(MORNING, doneSet(), later).current).toBe(A);
  });

  it('a task moved later and then done is ticked at the end of the strip; the last one left is the current one', () => {
    const v = runView(MORNING, doneSet('b', 'c', 'd'), ['a']);
    expect(states(v)).toBe('b:done c:done d:done a:now');
    expect(v.next).toBeNull();
  });

  it('ignores ids that aren’t in the routine (a habit gone since) and repeats', () => {
    expect(runOrder(MORNING, ['x', 'b', 'b']).map((t) => t.id)).toEqual(['a', 'c', 'd', 'b']);
  });

  it('lasts for one run only: a new run (no “Later”) starts at the first task not done in the routine’s order', () => {
    const during = runView(MORNING, doneSet('c'), ['a', 'b']);
    expect(during.current).toBe(D);
    const again = runView(MORNING, doneSet('c'));
    expect(again.current).toBe(A);
  });
});

describe('an energy day: the tiny version is the task', () => {
  it('on a low day a task with a tiny version shows it, the full one named; others stay as they are', () => {
    expect(taskShown(B, 'low')).toEqual({ title: 'Splash some water', tiny: true, full: 'Wash face' });
    expect(taskShown(A, 'low')).toEqual({ title: 'Brush teeth', tiny: false, full: 'Brush teeth' });
    expect(taskShown(B, 'okay').tiny).toBe(false);
    expect(taskShown(B, null).title).toBe('Wash face');
    // once done, what was done
    expect(taskShown(B, 'low', { lowEnergy: false }).title).toBe('Wash face');
    expect(taskShown(B, 'low', { lowEnergy: true }).title).toBe('Splash some water');
  });
});

describe('the words', () => {
  it('names the run, its end and each card’s place literally', () => {
    expect(runTitle(TIME_OF_DAY_LABEL.morning)).toBe('Morning, one at a time');
    expect(runTitle(TIME_OF_DAY_LABEL.anytime)).toBe('Anytime, one at a time');
    expect(endTitle('morning')).toBe('That’s the morning.');
    expect(endTitle('afternoon')).toBe('That’s the afternoon.');
    expect(endTitle('evening')).toBe('That’s the evening.');
    expect(endTitle('anytime')).toBe('That’s the anytime routine.');
    expect(STATE_WORD).toEqual({ done: 'done', now: 'now', next: 'next', waiting: 'to do' });
    for (const p of TIME_OF_DAY_ORDER) expect(PART_ICON[p]).toBeTruthy();
  });

  it('says what is now and what was done as one sentence, never doubling a title’s own end mark', () => {
    expect(nowStatus('Wash face')).toBe('Now: Wash face.');
    expect(nowStatus('Stretch!')).toBe('Now: Stretch!');
    expect(nowStatus('Read 5 pages.')).toBe('Now: Read 5 pages.');
    expect(doneLine('Brush teeth')).toBe('Done: Brush teeth.');
  });

  it('never counts or grades (no “of”, no numbers of its own) and never says skip, missed or behind', () => {
    const words = [runTitle('Morning'), endTitle('morning'), nowStatus('X'), doneLine('X'), ...Object.values(STATE_WORD)].join(' ');
    expect(words).not.toMatch(/\d|\bof\b|skip|miss|behind|streak|late/i);
  });
});

describe('the way in', () => {
  it('shows with two or more tasks not done', () => {
    expect(OFFER_FROM).toBe(2);
    expect(canOffer(0)).toBe(false);
    expect(canOffer(1)).toBe(false);
    expect(canOffer(2)).toBe(true);
    expect(canOffer(5)).toBe(true);
  });
});

describe('the rest while the moment plays', () => {
  it('matches the moment’s own timings (moments/sequence.ts, sheetRest.ts)', () => {
    expect(REST.beat).toBe(STEP_BEAT_MS);
    expect(REST.over).toBe(STEP_OVER_MS);
  });

  it('waits while the moment is held for the sheet, then for its beat, then while the world still plays it (not for ever)', () => {
    expect(restOver({ now: 10_000, releasedAt: null, stepping: false })).toBe(false);
    expect(restOver({ now: 1000 + REST.beat - 1, releasedAt: 1000, stepping: false })).toBe(false);
    expect(restOver({ now: 1000 + REST.beat, releasedAt: 1000, stepping: false })).toBe(true);
    expect(restOver({ now: 1000 + REST.beat + 500, releasedAt: 1000, stepping: true })).toBe(false);
    expect(restOver({ now: 1000 + REST.beat + REST.over, releasedAt: 1000, stepping: true })).toBe(true);
  });
});
