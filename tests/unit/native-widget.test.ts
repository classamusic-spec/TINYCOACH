/**
 * The iPhone widget's data (b7 native): the pure snapshot (src/native/widget/snapshot.ts: who, the next step as Today
 * picks it, the tiny version on a low-energy day, awake / resting / out exploring by the app's own rules, and a timeline
 * the widget follows without the app) and the glue that writes it and applies the widget's check-ins
 * (src/native/widget/widgetSync.ts, with the app's plugin mocked).
 */
import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RETURN_AFTER_MS } from '@/game/services/expeditions';
import { WAKE_GRACE_MS } from '@/game/rules/care';
import { useToday } from '@/features/home/useToday';
import { useEnergy } from '@/stores/energyStore';
import { useExpeditions } from '@/stores/expeditionStore';
import { completionKey, useHabits, type Completion, type Habit } from '@/stores/habitStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import type { PendingCheck } from '@/native/tinyCoachPlugin';
import type { TripForPlan } from '@/native/reminders/plan';
import {
  buildSnapshot,
  companionStateAt,
  HORIZON_MS,
  MAX_STEPS,
  snapshotSignature,
  TITLE_MAX,
  type SnapshotInput,
  type WidgetEntry,
  type WidgetSnapshot,
} from '@/native/widget/snapshot';

/* ------------------------------------------------------------ plugin mock */

const native = vi.hoisted(() => ({
  writes: [] as (string | null)[],
  pending: [] as PendingCheck[],
  cleared: [] as string[][],
  calls: [] as string[],
  erased: 0,
  listeners: new Map<string, () => void>(),
}));

vi.mock('@/native/tinyCoachPlugin', () => ({
  TinyCoachNative: {
    writeSnapshot: vi.fn(async ({ json }: { json: string | null }) => {
      native.writes.push(json);
      native.calls.push('write');
      return { written: true };
    }),
    readSnapshot: vi.fn(async () => ({ json: native.writes[native.writes.length - 1] ?? null })),
    readPending: vi.fn(async () => ({ checks: [...native.pending] })),
    clearPending: vi.fn(async ({ ids }: { ids: string[] }) => {
      native.cleared.push(ids);
      native.pending = native.pending.filter((c) => !ids.includes(c.id));
      native.calls.push('clear');
    }),
    eraseWidget: vi.fn(async () => {
      native.erased += 1;
    }),
    shareFile: vi.fn(async () => ({ result: 'shared' })),
  },
}));

vi.mock('@capacitor/app', () => ({
  App: {
    addListener: vi.fn(async (event: string, fn: () => void) => {
      native.listeners.set(event, fn);
      return { remove: async () => void native.listeners.delete(event) };
    }),
  },
}));

/* ----------------------------------------------------------------- helpers */

const DAY = '2026-12-02'; // a Wednesday
const at = (iso: string) => Date.parse(iso);

function habit(id: string, over: Partial<Habit> = {}): Habit {
  return {
    id,
    title: id,
    emoji: '🌱',
    category: 'other',
    size: 'tiny',
    timeOfDay: 'morning',
    schedule: { kind: 'daily' },
    steps: [],
    archived: false,
    createdAt: '2026-11-01T00:00:00.000Z',
    order: 0,
    ...over,
  };
}

const done = (habitId: string, dateKey: string, lowEnergy = false): Record<string, Completion> => ({
  [completionKey(habitId, dateKey)]: { key: completionKey(habitId, dateKey), habitId, dateKey, at: `${dateKey}T06:00:00Z`, xp: 5, lowEnergy },
});

/** Morning, afternoon, anytime and evening steps, in that saved order. */
const DAYS_HABITS = [
  habit('m1', { timeOfDay: 'morning', order: 0, lowEnergy: 'One sip' }),
  habit('a1', { timeOfDay: 'afternoon', order: 1 }),
  habit('any', { timeOfDay: 'anytime', order: 2 }),
  habit('e1', { timeOfDay: 'evening', order: 3 }),
];

const input = (over: Partial<SnapshotInput> = {}): SnapshotInput => ({
  now: at(`${DAY}T09:00:00Z`),
  timeZone: 'UTC',
  dayStartHour: 0,
  petName: 'Pip',
  stage: 2,
  habits: DAYS_HABITS,
  completions: {},
  restDays: [],
  pet: { asleep: false, wokeAt: 0, tuckedAt: null },
  sleep: { bedtimeHour: 22, wakeHour: 7 },
  trip: null,
  energyOn: () => null,
  ...over,
});

/** The entry the widget shows at `t`. */
const entryAt = (s: WidgetSnapshot, t: number): WidgetEntry => [...s.entries].reverse().find((e) => e.at <= t) ?? s.entries[0]!;

const trip = (over: Partial<TripForPlan> = {}): TripForPlan => ({
  id: 'trip-1',
  kind: 'trip',
  dateKey: DAY,
  packedAt: at(`${DAY}T09:30:00Z`),
  departedAt: at(`${DAY}T10:00:00Z`),
  departedDay: DAY,
  returnedAt: null,
  ...over,
});

/* ---------------------------------------------------------------- snapshot */

describe('the snapshot: who, and the next step as Today picks it', () => {
  it('names the companion and its form, and holds the day, the state and the next step with its habit id', () => {
    const s = buildSnapshot(input());
    expect(s).toMatchObject({ v: 1, name: 'Pip', form: 2, formName: 'Budling', day: DAY, state: 'awake', next: { habitId: 'm1', title: 'm1', tiny: false } });
    expect(s.until).toBe(s.writtenAt + HORIZON_MS);
    expect(buildSnapshot(input({ petName: '  ', stage: 9 }))).toMatchObject({ name: 'Mallow', form: 5, formName: 'Prism Guardian' });
    expect(buildSnapshot(input({ stage: 0 }))).toMatchObject({ form: 0, formName: 'Seedling Pod' });
  });

  it('this part of the day first, then anytime, then the rest; a done step is skipped', () => {
    const ids = (iso: string, over: Partial<SnapshotInput> = {}) => buildSnapshot(input({ now: at(iso), ...over })).entries[0]!.steps.map((x) => x.habitId);
    expect(ids(`${DAY}T09:00:00Z`)).toEqual(['m1', 'any', 'a1', 'e1']);
    expect(ids(`${DAY}T13:00:00Z`)).toEqual(['a1', 'any', 'm1', 'e1']);
    expect(ids(`${DAY}T18:00:00Z`)).toEqual(['e1', 'any', 'm1', 'a1']);
    expect(ids(`${DAY}T23:30:00Z`)).toEqual(['e1', 'any', 'm1', 'a1']); // night counts as the evening, as on Today
    expect(ids(`${DAY}T09:00:00Z`, { completions: done('m1', DAY) })).toEqual(['any', 'a1', 'e1']);
  });

  it('agrees with Today’s own pick (useToday `recommended`) through the day, on an ordinary day and a low-energy one', () => {
    useSettings.getState().reset();
    useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0 });
    useProfile.setState({ onboarded: true, petName: 'Pip' });
    useHabits.setState({ habits: DAYS_HABITS, completions: done('a1', DAY), restDays: [] });
    vi.useFakeTimers();
    try {
      for (const energy of [null, 'low'] as const) {
        useEnergy.getState().setEnergy(DAY, energy);
        for (const iso of [`${DAY}T06:00:00Z`, `${DAY}T12:30:00Z`, `${DAY}T17:30:00Z`, `${DAY}T22:00:00Z`]) {
          vi.setSystemTime(at(iso));
          const { result, unmount } = renderHook(() => useToday());
          const snap = buildSnapshot(input({ now: at(iso), completions: useHabits.getState().completions, energyOn: (d) => useEnergy.getState().days[d] ?? null }));
          expect(snap.next?.habitId ?? null).toBe(result.current.recommended?.id ?? null);
          unmount();
        }
      }
    } finally {
      vi.useRealTimers();
      useEnergy.setState({ days: {} });
    }
  });

  it('on a low-energy day the tiny version is the step (and says so); a habit without one keeps its words; tomorrow is a full day', () => {
    const s = buildSnapshot(input({ energyOn: (d) => (d === DAY ? 'low' : null) }));
    expect(s.next).toEqual({ habitId: 'm1', title: 'One sip', tiny: true });
    expect(s.entries[0]!.steps.find((x) => x.habitId === 'a1')).toEqual({ habitId: 'a1', title: 'a1', tiny: false });
    const tomorrow = entryAt(s, at('2026-12-03T09:00:00Z'));
    expect(tomorrow.day).toBe('2026-12-03');
    expect(tomorrow.steps[0]).toEqual({ habitId: 'm1', title: 'm1', tiny: false });
  });

  it('a rest day shows no step (as Today); done and total count only what’s expected', () => {
    const rest = buildSnapshot(input({ restDays: [DAY] })).entries[0]!;
    expect(rest).toMatchObject({ rest: true, steps: [], more: 0, done: 0, total: 4 });
    const weekly = habit('w', { schedule: { kind: 'weekly', timesPerWeek: 1 }, order: 9 });
    const s = buildSnapshot(input({ habits: [...DAYS_HABITS, weekly], completions: { ...done('m1', DAY), ...done('w', '2026-11-30') } }));
    expect(s.entries[0]).toMatchObject({ done: 1, total: 4, rest: false }); // the weekly goal is met: not expected today
    expect(s.entries[0]!.steps.map((x) => x.habitId)).not.toContain('w');
  });

  it('lists at most MAX_STEPS and counts the rest; long or empty words are tidied', () => {
    const many = Array.from({ length: 7 }, (_, n) => habit(`h${n}`, { order: n }));
    expect(buildSnapshot(input({ habits: many })).entries[0]).toMatchObject({ more: 7 - MAX_STEPS });
    expect(buildSnapshot(input({ habits: many })).entries[0]!.steps).toHaveLength(MAX_STEPS);
    const long = buildSnapshot(input({ habits: [habit('long', { title: 'Water '.repeat(30) })] })).next!.title;
    expect(long.length).toBe(TITLE_MAX);
    expect(long.endsWith('…')).toBe(true);
    expect(buildSnapshot(input({ habits: [habit('blank', { title: '   ' })] })).next!.title).toBe('Tiny habit');
  });

  it('stays small with a big list of habits', () => {
    const many = Array.from({ length: 30 }, (_, n) => habit(`habit-${n}`, { order: n, title: `A rather long habit title number ${n}`, lowEnergy: 'A tiny one' }));
    expect(JSON.stringify(buildSnapshot(input({ habits: many }))).length).toBeLessThan(24_000);
  });
});

describe('the snapshot: awake, resting or out exploring, by the app’s own rules', () => {
  it('awake by day, resting from bedtime, awake again at the wake-up hour', () => {
    const s = buildSnapshot(input({ now: at(`${DAY}T12:00:00Z`) }));
    expect(entryAt(s, at(`${DAY}T21:59:00Z`)).state).toBe('awake');
    expect(entryAt(s, at(`${DAY}T22:00:00Z`)).state).toBe('asleep');
    expect(entryAt(s, at('2026-12-03T06:59:00Z')).state).toBe('asleep');
    expect(entryAt(s, at('2026-12-03T07:00:00Z')).state).toBe('awake');
  });

  it('woken at bedtime: awake for the wake grace, then resting again', () => {
    const wokeAt = at(`${DAY}T22:30:00Z`);
    const s = buildSnapshot(input({ now: at(`${DAY}T22:40:00Z`), pet: { asleep: false, wokeAt, tuckedAt: null } }));
    expect(s.state).toBe('awake');
    expect(entryAt(s, wokeAt + WAKE_GRACE_MS).state).toBe('awake');
    expect(entryAt(s, wokeAt + WAKE_GRACE_MS + 1).state).toBe('asleep');
  });

  it('tucked in: resting until its morning (even a nap lasts until the next morning, as MorningWake does)', () => {
    const tuck = (iso: string) => input({ now: at(iso), pet: { asleep: true, wokeAt: 0, tuckedAt: at(iso) } });
    const evening = buildSnapshot(tuck(`${DAY}T20:00:00Z`));
    expect(evening.state).toBe('asleep');
    expect(entryAt(evening, at('2026-12-03T06:59:00Z')).state).toBe('asleep');
    expect(entryAt(evening, at('2026-12-03T07:00:00Z')).state).toBe('awake');
    const nap = buildSnapshot(tuck(`${DAY}T14:00:00Z`));
    expect(entryAt(nap, at(`${DAY}T18:00:00Z`)).state).toBe('asleep');
    expect(entryAt(nap, at('2026-12-03T07:00:00Z')).state).toBe('awake');
  });

  it('out exploring while a trip is away, home (awake) when it’s due; a dream is resting until the morning', () => {
    const s = buildSnapshot(input({ now: at(`${DAY}T11:00:00Z`), trip: trip() }));
    expect(s.state).toBe('out');
    expect(entryAt(s, at(`${DAY}T10:00:00Z`) + RETURN_AFTER_MS - 1).state).toBe('out');
    expect(entryAt(s, at(`${DAY}T10:00:00Z`) + RETURN_AFTER_MS).state).toBe('awake');
    // packed but not set off yet: still home
    expect(buildSnapshot(input({ trip: trip({ departedAt: null, departedDay: null }) })).state).toBe('awake');
    const dream = trip({ kind: 'dream', departedAt: at(`${DAY}T21:00:00Z`), wakeDay: '2026-12-03' });
    const night = buildSnapshot(input({ now: at(`${DAY}T21:30:00Z`), trip: dream }));
    expect(night.state).toBe('asleep');
    expect(entryAt(night, at('2026-12-03T06:00:00Z')).state).toBe('asleep');
    expect(entryAt(night, at('2026-12-03T07:00:00Z')).state).toBe('awake');
    expect(companionStateAt(at('2026-12-03T07:00:00Z'), input({ trip: dream }))).toBe('awake');
  });
});

describe('the snapshot: a timeline the widget follows without the app', () => {
  it('starts now, changes only when something does, and stops at `until`', () => {
    const s = buildSnapshot(input({ now: at(`${DAY}T09:15:00Z`) }));
    expect(s.entries[0]!.at).toBe(at(`${DAY}T09:15:00Z`));
    for (let n = 1; n < s.entries.length; n += 1) {
      expect(s.entries[n]!.at).toBeGreaterThan(s.entries[n - 1]!.at);
      expect(JSON.stringify({ ...s.entries[n], at: 0 })).not.toBe(JSON.stringify({ ...s.entries[n - 1], at: 0 }));
    }
    expect(s.entries[s.entries.length - 1]!.at).toBeLessThan(s.until);
    // the afternoon brings its own step first, and a new day starts with nothing done
    expect(entryAt(s, at(`${DAY}T12:00:00Z`)).steps[0]!.habitId).toBe('a1');
    const next = entryAt(s, at('2026-12-03T00:00:00Z'));
    expect(next).toMatchObject({ day: '2026-12-03', done: 0, total: 4 });
    expect(s.entries.some((e) => e.at === at('2026-12-03T00:00:00Z'))).toBe(true);
  });

  it('follows the day start and the time zone (a late night still belongs to the day before)', () => {
    const s = buildSnapshot(input({ now: at('2026-12-03T07:00:00Z'), timeZone: 'America/New_York', dayStartHour: 4 })); // 02:00 in New York
    expect(s.day).toBe(DAY);
    expect(entryAt(s, at('2026-12-03T08:59:00Z')).day).toBe(DAY);
    expect(entryAt(s, at('2026-12-03T09:00:00Z')).day).toBe('2026-12-03'); // 04:00 in New York
  });

  it('the signature ignores when it was written, and changes when what it shows does', () => {
    const a = buildSnapshot(input({ now: at(`${DAY}T09:15:00Z`) }));
    const b = buildSnapshot(input({ now: at(`${DAY}T09:16:00Z`) }));
    expect(snapshotSignature(a)).toBe(snapshotSignature(b));
    expect(snapshotSignature(buildSnapshot(input({ now: at(`${DAY}T09:16:00Z`), completions: done('m1', DAY) })))).not.toBe(snapshotSignature(a));
  });
});

/* -------------------------------------------------------------------- glue */

describe('the glue: writing the snapshot and applying the widget’s check-ins', () => {
  beforeEach(async () => {
    const { __resetWidgetSync } = await import('@/native/widget/widgetSync');
    __resetWidgetSync();
    native.writes = [];
    native.pending = [];
    native.cleared = [];
    native.calls = [];
    native.erased = 0;
    native.listeners.clear();
    localStorage.clear();
    useSettings.getState().reset();
    useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0 });
    useProfile.setState({ onboarded: true, tutorialDone: true, petName: 'Pip' });
    useHabits.setState({ habits: DAYS_HABITS, completions: {}, restDays: [], stepChecks: {} });
    useProgress.getState().reset();
    usePet.setState({ asleep: false, wokeAt: 0 });
    useExpeditions.getState().reset();
    useEnergy.setState({ days: {} });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const check = (habitId: string, day: string, iso: string, over: Partial<PendingCheck> = {}): PendingCheck => ({ id: `${habitId}-${day}-${iso}`, habitId, day, tiny: false, at: at(iso), ...over });
  const last = () => JSON.parse(native.writes[native.writes.length - 1] ?? 'null') as WidgetSnapshot | null;

  it('nothing before onboarding (the widget’s "open the app" face); an unchanged snapshot isn’t written twice', async () => {
    const { currentSnapshot, writeSnapshotNow } = await import('@/native/widget/widgetSync');
    useProfile.setState({ onboarded: false });
    expect(currentSnapshot()).toBeNull();
    await writeSnapshotNow();
    expect(native.writes).toEqual([null]);
    useProfile.setState({ onboarded: true });
    expect(await writeSnapshotNow()).toBe(true);
    expect(last()).toMatchObject({ name: 'Pip' });
    expect(await writeSnapshotNow()).toBe(false);
    expect(await writeSnapshotNow({ force: true })).toBe(true);
    expect(native.writes).toHaveLength(3);
  });

  it('a check from the widget counts once, through completeHabit, with the tiny flag; the widget moves on before the check is cleared', async () => {
    const { applyWidgetChecks } = await import('@/native/widget/widgetSync');
    native.pending = [check('m1', DAY, `${DAY}T08:10:00Z`, { tiny: true }), check('m1', DAY, `${DAY}T08:11:00Z`, { tiny: true })];
    const n = await applyWidgetChecks(at(`${DAY}T09:00:00Z`));
    expect(n).toBe(1);
    const c = useHabits.getState().completions[completionKey('m1', DAY)];
    expect(c).toMatchObject({ habitId: 'm1', dateKey: DAY, lowEnergy: true, at: `${DAY}T08:10:00.000Z` });
    expect(useProgress.getState().showedUpDays).toContain(DAY);
    expect(native.pending).toEqual([]);
    expect(native.calls).toEqual(['write', 'clear']);
    expect(last()!.next?.habitId).toBe('any');
    // nothing waiting: nothing to do
    expect(await applyWidgetChecks(at(`${DAY}T09:05:00Z`))).toBe(0);
  });

  it('a step already checked in the app stays as it is; a deleted habit’s check is dropped; bad entries are cleared', async () => {
    const { applyWidgetChecks } = await import('@/native/widget/widgetSync');
    useHabits.setState({ completions: done('m1', DAY) });
    native.pending = [check('m1', DAY, `${DAY}T08:10:00Z`), check('gone', DAY, `${DAY}T08:12:00Z`), { id: 'bad', habitId: '', day: 'soon', tiny: false, at: Number.NaN }];
    expect(await applyWidgetChecks(at(`${DAY}T09:00:00Z`))).toBe(0);
    expect(useHabits.getState().completions[completionKey('m1', DAY)]!.at).toBe(`${DAY}T06:00:00Z`);
    expect(native.pending).toEqual([]);
  });

  it('counts for the day it was made (a check late last night is last night’s); a day that hasn’t started waits', async () => {
    const { applyWidgetChecks } = await import('@/native/widget/widgetSync');
    native.pending = [check('e1', '2026-12-01', '2026-12-01T23:30:00Z'), check('m1', '2026-12-03', `${DAY}T08:00:00Z`)];
    expect(await applyWidgetChecks(at(`${DAY}T08:30:00Z`))).toBe(1);
    expect(useHabits.getState().completions[completionKey('e1', '2026-12-01')]).toMatchObject({ dateKey: '2026-12-01', at: '2026-12-01T23:30:00.000Z' });
    expect(useHabits.getState().completions[completionKey('e1', DAY)]).toBeUndefined();
    expect(native.pending.map((c) => c.habitId)).toEqual(['m1']);
  });

  it('not before onboarding', async () => {
    const { applyWidgetChecks } = await import('@/native/widget/widgetSync');
    useProfile.setState({ onboarded: false });
    native.pending = [check('m1', DAY, `${DAY}T08:10:00Z`)];
    expect(await applyWidgetChecks(at(`${DAY}T09:00:00Z`))).toBe(0);
    expect(native.pending).toHaveLength(1);
  });

  it('running: a burst of changes is one write, leaving the app writes at once, coming back applies the checks', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(at(`${DAY}T09:00:00Z`));
    const { installWidget, WRITE_DEBOUNCE_MS } = await import('@/native/widget/widgetSync');
    const stop = installWidget();
    await vi.advanceTimersByTimeAsync(10);
    expect(native.writes).toHaveLength(1); // the start: checks applied (none), then a fresh snapshot
    useHabits.setState({ completions: done('m1', DAY) });
    useHabits.setState({ completions: { ...done('m1', DAY), ...done('any', DAY) } });
    useProfile.setState({ petName: 'Bramble' });
    await vi.advanceTimersByTimeAsync(WRITE_DEBOUNCE_MS - 100);
    expect(native.writes).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(200);
    expect(native.writes).toHaveLength(2);
    expect(last()).toMatchObject({ name: 'Bramble', next: { habitId: 'a1' } });
    // leaving: the trip that just set off is written right away
    useExpeditions.setState({ current: { ...trip(), world: 'env-meadow', storyId: 's', postcardId: null, keepsakeId: null, tripNumber: 1, toldAt: null } as never });
    const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(10);
    expect(last()!.state).toBe('out');
    hidden.mockRestore();
    // back: a check made on the widget meanwhile counts
    native.pending = [check('a1', DAY, `${DAY}T09:00:00Z`)];
    native.listeners.get('resume')!();
    await vi.advanceTimersByTimeAsync(10);
    expect(useHabits.getState().completions[completionKey('a1', DAY)]).toBeDefined();
    expect(native.pending).toEqual([]);
    stop();
  });

  it('Delete all data reaches the widget', async () => {
    const { eraseWidget } = await import('@/native/widget/widgetSync');
    await eraseWidget();
    expect(native.erased).toBe(1);
  });
});
