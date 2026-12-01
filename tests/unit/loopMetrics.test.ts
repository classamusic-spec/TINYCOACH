import { createElement } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gameEvents } from '@/game/core/events';
import { completeHabit, undoHabit } from '@/game/services/habitService';
import {
  activeDayCount,
  activityStrip,
  anonymousSummary,
  applyRestDays,
  bandOf,
  bedtimeOpenShare,
  comebackCount,
  computeLoopHealth,
  finalizeLedger,
  firstStepBucket,
  installLoopMetrics,
  isBedtimeHour,
  KEEP_DAYS,
  lowEnergyShare,
  percentile,
  platformFamily,
  pruneDays,
  resetLoopLedger,
  restDaysUsed,
  retentionOutcome,
  SESSION_GAP_MS,
  sessionsP95,
  settleRetention,
  stepsPerActiveDay,
  sunbeamFillRate,
  withDay,
} from '@/game/services/loopMetrics';
import { LoopHealthPanel } from '@/features/studio/LoopHealthPanel';
import { useLittleSprouts } from '@/game/toddler/local-storage/toddlerStore';
import { useHabits } from '@/stores/habitStore';
import {
  emptyDay,
  emptyLedger,
  METRICS_STORE_KEY,
  normalizeLedger,
  useMetrics,
  type DayRecord,
  type InstallRecord,
  type MetricsLedger,
} from '@/stores/metricsStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { addDays } from '@/utils/time';

const DATE_KEY = /\d{4}-\d{2}-\d{2}/;

function ledgerWith(days: Record<string, Partial<DayRecord>>, install: Partial<InstallRecord> = {}): MetricsLedger {
  return {
    ...emptyLedger(),
    install: {
      since: '2026-03-01',
      hatchDay: '2026-03-01',
      hatchSource: 'hatch',
      display: 'browser',
      platform: 'desktop',
      ...install,
    },
    days: Object.fromEntries(Object.entries(days).map(([k, v]) => [k, { ...emptyDay(), ...v }])),
  };
}
const opened = (extra: Partial<DayRecord> = {}): Partial<DayRecord> => ({ opened: true, sessions: 1, ...extra });

describe('loop metrics — pure functions', () => {
  it('maps user agents to a platform family (iPadOS reports as a Mac with touch)', () => {
    const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
    const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15';
    const android = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';
    expect(platformFamily(iphone)).toBe('ios');
    expect(platformFamily(mac, 5)).toBe('ios');
    expect(platformFamily(mac, 0)).toBe('desktop');
    expect(platformFamily(android, 5)).toBe('android');
    expect(platformFamily('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0')).toBe('desktop');
    expect(platformFamily('Mozilla/5.0 (X11; Linux x86_64) Firefox/133.0')).toBe('desktop');
    expect(platformFamily('Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) Chrome/131.0')).toBe('desktop');
    expect(platformFamily('')).toBe('other');
  });

  it('treats 23:00 up to 05:00 as bedtime', () => {
    expect(isBedtimeHour(22.99)).toBe(false);
    expect(isBedtimeHour(23)).toBe(true);
    expect(isBedtimeHour(0)).toBe(true);
    expect(isBedtimeHour(4.99)).toBe(true);
    expect(isBedtimeHour(5)).toBe(false);
    expect(isBedtimeHour(12)).toBe(false);
  });

  it(`keeps ${KEEP_DAYS} days of records and prunes older ones`, () => {
    const today = '2026-06-30';
    const keep = addDays(today, -(KEEP_DAYS - 1));
    const drop = addDays(today, -KEEP_DAYS);
    const days = ledgerWith({ [today]: opened(), [keep]: opened(), [drop]: opened() }).days;
    expect(Object.keys(pruneDays(days, today)).sort()).toEqual([keep, today]);
    const kept = pruneDays(days, today);
    expect(pruneDays(kept, today)).toBe(kept); // nothing to prune → same object (no write)
  });

  it('never stores an all-empty day and drops one that becomes empty', () => {
    const l = emptyLedger();
    expect(withDay(l, '2026-03-02', (d) => d)).toBe(l);
    const marked = applyRestDays(l, ['2026-03-02'], '2026-03-05');
    expect(marked.days['2026-03-02']).toMatchObject({ restDay: true, opened: false });
    const unmarked = applyRestDays(marked, [], '2026-03-05');
    expect(unmarked.days['2026-03-02']).toBeUndefined();
  });

  it('mirrors only rest days up to today and inside the kept window', () => {
    const l = applyRestDays(emptyLedger(), ['2026-03-28', '2026-04-02', '2025-10-01'], '2026-03-31');
    expect(Object.keys(l.days)).toEqual(['2026-03-28']);
    expect(restDaysUsed(l, '2026-03-31')).toBe(1);
  });

  it('computes D1/D7/D30 as active / not active / not over yet', () => {
    const l = ledgerWith({ '2026-03-01': opened(), '2026-03-02': opened() });
    expect(retentionOutcome(l, 'd1', '2026-03-01')).toBeNull();
    expect(retentionOutcome(l, 'd1', '2026-03-02')).toBe(true);
    expect(retentionOutcome(l, 'd7', '2026-03-08')).toBeNull(); // day 7 in progress, nothing yet
    expect(retentionOutcome(l, 'd7', '2026-03-09')).toBe(false);
    expect(retentionOutcome(l, 'd30', '2026-03-09')).toBeNull();
    expect(retentionOutcome({ ...l, install: null }, 'd1', '2026-03-09')).toBeNull();
  });

  it('freezes D-N outcomes before pruning so old days never lose them', () => {
    const l = ledgerWith({ '2026-03-01': opened(), '2026-03-02': opened(), '2026-03-31': opened() });
    // 2026-03-31 is day 30; on 2026-07-29 it falls out of the 120-day window.
    const later = finalizeLedger(l, '2026-07-29');
    expect(later.days['2026-03-31']).toBeUndefined();
    expect(later.milestones.retained).toEqual({ d1: true, d7: false, d30: true });
    expect(retentionOutcome(later, 'd30', '2026-07-29')).toBe(true);
    const settled = settleRetention(later, '2026-07-30');
    expect(settled).toBe(later); // already settled → same object
  });

  it('computes active days, Sunbeam fill rate, steps, low-energy share and rest days', () => {
    const today = '2026-03-31';
    const l = ledgerWith({
      '2026-03-31': opened({ steps: 5, sunbeamFilled: true, lowEnergySteps: 1 }),
      '2026-03-30': opened({ steps: 2 }),
      '2026-03-29': opened(),
      '2026-03-28': { restDay: true },
      '2026-03-25': opened({ steps: 5, sunbeamFilled: true, lowEnergySteps: 2 }),
      '2026-03-10': opened({ steps: 3 }),
      '2026-02-20': opened({ steps: 4, sunbeamFilled: true }), // outside the 28-day window
    });
    expect(activeDayCount(l, today, 7)).toBe(4);
    expect(activeDayCount(l, today, 28)).toBe(5);
    expect(sunbeamFillRate(l, today)).toBeCloseTo(0.4);
    expect(bandOf(sunbeamFillRate(l, today))).toBe('below');
    expect(stepsPerActiveDay(l, today)).toBeCloseTo(3);
    expect(lowEnergyShare(l, today)).toBeCloseTo(0.2);
    expect(restDaysUsed(l, today)).toBe(1);
    expect(sunbeamFillRate(emptyLedger(), today)).toBeNull();
    expect(lowEnergyShare(emptyLedger(), today)).toBeNull();
  });

  it('places the fill rate against the 50–80% target band', () => {
    expect(bandOf(null)).toBeNull();
    expect(bandOf(0.49)).toBe('below');
    expect(bandOf(0.5)).toBe('in');
    expect(bandOf(0.8)).toBe('in');
    expect(bandOf(0.81)).toBe('above');
  });

  it('counts comebacks: a 7–30 day gap followed by a return', () => {
    const l = ledgerWith({
      '2026-01-01': opened(),
      '2026-01-08': opened(), // gap 6 → no
      '2026-01-12': { restDay: true }, // not opened: still part of the gap
      '2026-01-16': opened(), // gap 7 → comeback
      '2026-02-16': opened(), // gap 30 → comeback
      '2026-03-20': opened(), // gap 31 → too long to count
    });
    expect(comebackCount(l.days)).toBe(2);
    expect(comebackCount({})).toBe(0);
  });

  it('computes guardrails: nearest-rank P95 sessions and the bedtime-open share', () => {
    expect(percentile([], 95)).toBeNull();
    expect(percentile([3], 95)).toBe(3);
    expect(percentile(Array.from({ length: 20 }, (_, i) => 20 - i), 95)).toBe(19);
    expect(percentile(Array.from({ length: 100 }, (_, i) => i + 1), 95)).toBe(95);
    const today = '2026-03-31';
    const l = ledgerWith({
      '2026-03-31': opened({ sessions: 9, bedtimeOpens: 2 }),
      '2026-03-30': opened({ sessions: 1 }),
      '2026-03-29': opened({ sessions: 1 }),
      '2026-03-28': opened({ sessions: 2 }),
    });
    expect(sessionsP95(l, today)).toBe(9);
    expect(bedtimeOpenShare(l, today)).toBeCloseTo(2 / 13);
    expect(sessionsP95(emptyLedger(), today)).toBeNull();
  });

  it('buckets the time from hatch to the first step', () => {
    const hatch = ledgerWith({}).install!;
    expect(firstStepBucket(null, '2026-03-01', true)).toBeNull();
    expect(firstStepBucket({ ...hatch, hatchSource: 'ledger-start' }, '2026-03-01', true)).toBeNull();
    expect(firstStepBucket(hatch, '2026-03-01', true)).toBe('same-session');
    expect(firstStepBucket(hatch, '2026-03-01', false)).toBe('same-day');
    expect(firstStepBucket(hatch, '2026-03-04', false)).toBe('later');
  });

  it('builds a 35-day strip, oldest first, Sunbeam > step > rest > opened', () => {
    const today = '2026-03-31';
    const l = ledgerWith({
      '2026-03-31': opened({ steps: 5, sunbeamFilled: true }),
      '2026-03-30': opened({ steps: 1, restDay: true }),
      '2026-03-29': opened({ restDay: true }),
      '2026-03-28': opened(),
    });
    const strip = activityStrip(l, today);
    expect(strip).toHaveLength(35);
    expect(strip[0]!.day).toBe(addDays(today, -34));
    expect(strip.slice(-5).map((c) => c.level)).toEqual(['none', 'opened', 'rest', 'step', 'sunbeam']);
    expect(strip.at(-2)!.restDay).toBe(true);
    expect(strip.slice(-5).map((c) => c.opened)).toEqual([false, true, true, true, true]);
  });

  it('copies aggregates only: no dates, no IDs, milestones as day offsets', () => {
    const l: MetricsLedger = {
      ...ledgerWith({
        '2026-03-01': opened({ steps: 2 }),
        '2026-03-02': opened({ steps: 5, sunbeamFilled: true, postcards: 1, mood: true }),
      }),
      milestones: {
        firstStepDay: '2026-03-01',
        firstStepBucket: 'same-session',
        demoUsed: false,
        formDays: { '1': '2026-03-01', '2': '2026-03-02' },
        firstFullSunbeamDay: '2026-03-02',
        retained: {},
        reminderAddedDay: '2026-03-02',
        reminderCardShows: 2,
      },
    };
    const summary = anonymousSummary(l, '2026-03-02');
    expect(summary.reminders).toEqual({ addedOnDay: 1, todayCardShows: 2 });
    const json = JSON.stringify(summary);
    expect(json).not.toMatch(DATE_KEY);
    expect(summary.retention.d1).toBe(true);
    expect(summary.milestones).toEqual({
      firstStepOnDay: 0,
      firstStepBucket: 'same-session',
      demoUsed: false,
      formReachedOnDay: { '1': 0, '2': 1 },
      firstFullSunbeamOnDay: 1,
    });
    expect(summary.last28Days).toMatchObject({ activeDays: 2, sunbeamFillRate: 0.5, sunbeamBand: 'in', stepsPerActiveDay: 3.5 });
    expect(summary.device).toEqual({ platform: 'desktop', display: 'browser' });
  });

  it('loads defensively: unknown fields and bad keys are dropped', () => {
    const raw = {
      install: { since: '2026-03-01', hatchDay: 'nope', hatchSource: 'x', display: 'standalone', platform: 'beos', name: 'Ana' },
      days: { '2026-03-01': { opened: true, sessions: 'many', steps: 2, title: 'Drink water' }, junk: { opened: true } },
      milestones: { firstStepBucket: 'soon', formDays: { '2': '2026-03-02', x: 'y' }, retained: { d1: true, d7: 'yes' } },
    };
    const l = normalizeLedger(raw);
    expect(l.install).toEqual({ since: '2026-03-01', hatchDay: null, hatchSource: null, display: 'standalone', platform: 'other' });
    expect(l.days).toEqual({ '2026-03-01': { ...emptyDay(), opened: true, steps: 2 } });
    expect(l.milestones.formDays).toEqual({ '2': '2026-03-02' });
    expect(l.milestones.retained).toEqual({ d1: true });
    expect(l.milestones.firstStepBucket).toBeNull();
    expect(normalizeLedger(null)).toEqual(emptyLedger());
  });

  it('sums the 28-day context totals', () => {
    const l = ledgerWith({
      '2026-03-31': opened({ mood: true, focusSessions: 2, careActions: 3, postcards: 1, levelUps: 1 }),
      '2026-03-30': opened({ mood: true, careActions: 1 }),
    });
    expect(computeLoopHealth(l, '2026-03-31').totals28).toEqual({
      moodDays: 2,
      focusSessions: 2,
      careActions: 4,
      postcards: 1,
      levelUps: 1,
    });
  });
});

describe('loop metrics — passive listeners', () => {
  let clock = new Date('2026-03-10T09:00:00Z');
  let path = '/';
  let visible = true;
  let uninstall: (() => void) | null = null;
  const DAY = '2026-03-10';

  const install = () => {
    uninstall = installLoopMetrics({
      now: () => clock,
      pathname: () => path,
      visible: () => visible,
      display: () => 'browser',
      platform: () => 'desktop',
    });
  };
  const setVisible = (v: boolean) => {
    visible = v;
    document.dispatchEvent(new Event('visibilitychange'));
  };
  const advance = (ms: number) => {
    clock = new Date(clock.getTime() + ms);
  };
  const ledger = () => useMetrics.getState();
  const stored = () => localStorage.getItem(METRICS_STORE_KEY) ?? '';
  const addHabit = (title = 'Secret habit title') =>
    useHabits.getState().addHabit({
      title,
      emoji: '💧',
      category: 'hydration',
      size: 'small',
      timeOfDay: 'anytime',
      schedule: { kind: 'daily' },
    });

  beforeEach(() => {
    gameEvents.clear();
    clock = new Date('2026-03-10T09:00:00Z');
    path = '/';
    visible = true;
    useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0 });
    useProgress.getState().reset();
    useHabits.getState().reset();
    useProfile.getState().reset();
    useLittleSprouts.getState().endSession();
    useMetrics.getState().reset();
    localStorage.clear(); // after the resets, so nothing is persisted yet
  });
  afterEach(() => {
    uninstall?.();
    uninstall = null;
    cleanup();
  });

  it('records the install, an open, the hatch, and steps (low energy, undo recounts)', () => {
    install();
    expect(ledger().install).toEqual({
      since: DAY,
      hatchDay: null,
      hatchSource: null,
      display: 'browser',
      platform: 'desktop',
    });
    expect(ledger().days[DAY]).toMatchObject({ opened: true, sessions: 1, bedtimeOpens: 0 });

    useProgress.getState().hatch();
    expect(ledger().install).toMatchObject({ hatchDay: DAY, hatchSource: 'hatch' });
    expect(ledger().milestones.formDays).toEqual({ '1': DAY });

    const a = addHabit();
    const b = addHabit('Another private title');
    completeHabit(a.id, { lowEnergy: true, now: clock });
    completeHabit(b.id, { now: clock });
    expect(ledger().days[DAY]).toMatchObject({ steps: 2, lowEnergySteps: 1 });
    expect(ledger().milestones).toMatchObject({ firstStepDay: DAY, firstStepBucket: 'same-session' });

    undoHabit(a.id, { now: clock });
    expect(ledger().days[DAY]).toMatchObject({ steps: 1, lowEnergySteps: 0, opened: true });
    expect(ledger().milestones.firstStepDay).toBe(DAY); // a milestone stays reached
  });

  it('fills the Sunbeam: flag, postcard, level-up and the first-full-Sunbeam milestone', () => {
    install();
    useProgress.getState().hatch();
    for (let i = 0; i < 5; i += 1) completeHabit(addHabit(`Habit ${i}`).id, { now: clock });
    expect(ledger().days[DAY]).toMatchObject({ steps: 5, sunbeamFilled: true, postcards: 1, levelUps: 1 });
    expect(ledger().milestones.firstFullSunbeamDay).toBe(DAY);
  });

  it('updates counts for a step logged on another day without marking that day as opened', () => {
    install();
    const h = addHabit();
    const key = `habit:${h.id}:2026-03-08`;
    useHabits.getState().setCompletion(key, { key, habitId: h.id, dateKey: '2026-03-08', at: clock.toISOString(), xp: 10, lowEnergy: false });
    gameEvents.emit('habit:completed', { habitId: h.id, title: h.title, xp: 10, dew: 2, key });
    expect(ledger().days['2026-03-08']).toMatchObject({ steps: 1, opened: false, sessions: 0 });
    expect(computeLoopHealth(ledger(), DAY).activeDays7).toBe(1); // only today
  });

  it('counts mood, focus and care as facts only, never their content', () => {
    install();
    const h = addHabit('My very private habit');
    completeHabit(h.id, { now: clock });
    gameEvents.emit('mood:logged', { mood: 'secret-mood-value' });
    gameEvents.emit('focus:completed', { minutes: 25, xp: 25 });
    gameEvents.emit('care:done', { action: 'water', rewarded: true });
    gameEvents.emit('care:done', { action: 'pat', rewarded: false });
    expect(ledger().days[DAY]).toMatchObject({ mood: true, focusSessions: 1, careActions: 2, steps: 1 });
    const raw = stored();
    for (const secret of ['secret-mood-value', 'My very private habit', 'hydration', h.id, 'water', 'pat', 'T09:']) {
      expect(raw).not.toContain(secret);
    }
    // Only day keys as keys; values are numbers / booleans.
    const persisted = JSON.parse(raw).state as MetricsLedger;
    for (const [key, rec] of Object.entries(persisted.days)) {
      expect(key).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      for (const v of Object.values(rec)) expect(['number', 'boolean']).toContain(typeof v);
    }
  });

  it('counts sessions: a quick return is the same session, 5+ minutes away starts a new one', () => {
    clock = new Date('2026-03-10T23:30:00Z');
    install();
    expect(ledger().days[DAY]).toMatchObject({ sessions: 1, bedtimeOpens: 1 });
    setVisible(false);
    advance(2 * 60_000);
    setVisible(true);
    expect(ledger().days[DAY]!.sessions).toBe(1);
    setVisible(false);
    advance(SESSION_GAP_MS);
    setVisible(true);
    expect(ledger().days[DAY]).toMatchObject({ sessions: 2, bedtimeOpens: 2 });
    setVisible(false);
    clock = new Date('2026-03-11T10:00:00Z');
    setVisible(true);
    expect(ledger().days['2026-03-11']).toMatchObject({ opened: true, sessions: 1, bedtimeOpens: 0 });
  });

  it('records nothing while Little Sprouts is active (session flag or route)', () => {
    install();
    useProgress.getState().hatch();
    const before = stored();
    expect(before).not.toBe('');

    useLittleSprouts.getState().startSession();
    const h = addHabit();
    completeHabit(h.id, { now: clock });
    gameEvents.emit('care:done', { action: 'pat', rewarded: true });
    gameEvents.emit('mood:logged', { mood: 'calm' });
    useHabits.getState().toggleRestDay(DAY);
    setVisible(false);
    advance(SESSION_GAP_MS * 2);
    setVisible(true);
    expect(stored()).toBe(before);
    useLittleSprouts.getState().endSession();

    path = '/little-sprouts/garden';
    gameEvents.emit('care:done', { action: 'pat', rewarded: true });
    setVisible(false);
    advance(SESSION_GAP_MS * 2);
    setVisible(true);
    expect(stored()).toBe(before);
  });

  it('starts nothing at all when the app opens straight into Little Sprouts', () => {
    useLittleSprouts.getState().startSession();
    install();
    expect(ledger().install).toBeNull();
    expect(ledger().days).toEqual({});
    expect(localStorage.getItem(METRICS_STORE_KEY)).toBeNull();
  });

  it('ignores studio previews and only counts forms the progress store really reached', () => {
    install();
    useProgress.getState().hatch();
    path = '/studio';
    gameEvents.emit('care:done', { action: 'pat', rewarded: true });
    gameEvents.emit('evolution:complete', { stage: 4 });
    expect(ledger().days[DAY]!.careActions).toBe(0);
    path = '/';
    gameEvents.emit('evolution:complete', { stage: 3 }); // preview card for a form not reached
    expect(ledger().milestones.formDays['3']).toBeUndefined();

    clock = new Date('2026-03-12T09:00:00Z');
    // Forms are reached by days showed up (D-048): two days → Budling.
    useProgress.getState().markShowedUp('2026-03-11');
    useProgress.getState().markShowedUp('2026-03-12');
    expect(useProgress.getState().completeEvolution()).toBe(2);
    expect(ledger().milestones.formDays).toEqual({ '1': DAY, '2': '2026-03-12' });
  });

  it('mirrors rest days and the demo flag', () => {
    install();
    useHabits.getState().toggleRestDay(DAY);
    expect(ledger().days[DAY]!.restDay).toBe(true);
    useHabits.getState().toggleRestDay(DAY);
    expect(ledger().days[DAY]!.restDay).toBe(false);
    expect(ledger().milestones.demoUsed).toBe(false);
    useProfile.getState().set({ demo: true });
    expect(ledger().milestones.demoUsed).toBe(true);
  });

  it('uses the ledger start as day 0 when the companion hatched before the ledger existed', () => {
    useProgress.getState().hatch();
    install();
    expect(ledger().install).toMatchObject({ hatchDay: DAY, hatchSource: 'ledger-start' });
    completeHabit(addHabit().id, { now: clock });
    expect(ledger().milestones).toMatchObject({ firstStepDay: DAY, firstStepBucket: null });
  });

  it('settles D1 on a later open and keeps it after old days are pruned', () => {
    install();
    useProgress.getState().hatch();
    setVisible(false);
    clock = new Date('2026-03-11T08:00:00Z'); // day 1
    setVisible(true);
    setVisible(false);
    clock = new Date('2026-09-30T08:00:00Z'); // long break
    setVisible(true);
    expect(ledger().milestones.retained).toEqual({ d1: true, d7: false, d30: false });
    expect(Object.keys(ledger().days)).toEqual(['2026-09-30']);
    expect(computeLoopHealth(ledger(), '2026-09-30').retention).toEqual({ d1: true, d7: false, d30: false });
  });

  it('never breaks the app when the ledger cannot be saved (full or blocked storage)', () => {
    install();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const setItem = Storage.prototype.setItem;
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) {
      if (k === METRICS_STORE_KEY) throw new DOMException('full', 'QuotaExceededError');
      setItem.call(this, k, v);
    });
    try {
      expect(() => useProgress.getState().hatch()).not.toThrow();
      expect(useProgress.getState().hatched).toBe(true);
      const h = addHabit();
      expect(completeHabit(h.id, { now: clock }).status).toBe('completed');
      expect(() => useHabits.getState().toggleRestDay(DAY)).not.toThrow();
    } finally {
      spy.mockRestore();
      warn.mockRestore();
    }
  });

  it('is installed once and can be reset to a fresh ledger', () => {
    install();
    const again = installLoopMetrics();
    expect(again).toBe(uninstall);
    expect(ledger().days[DAY]!.sessions).toBe(1);
    useProgress.getState().hatch();
    completeHabit(addHabit().id, { now: clock });
    resetLoopLedger();
    expect(ledger().install).toMatchObject({ since: DAY, hatchDay: DAY, hatchSource: 'ledger-start' });
    expect(ledger().days).toEqual({ [DAY]: { ...emptyDay(), opened: true, sessions: 1 } });
    expect(ledger().milestones.firstStepDay).toBeNull();
  });

  it('renders the studio panel, copies an anonymous summary and resets on a second tap', async () => {
    install();
    useProgress.getState().hatch();
    completeHabit(addHabit('Panel private title').id, { now: clock });
    const writeText = vi.fn(async (text: string) => {
      void text;
    });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });

    render(createElement(LoopHealthPanel));
    expect(screen.getByRole('region', { name: 'Loop health' })).toBeInTheDocument();
    expect(screen.getByText('Sunbeam fill')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Last 35 days/ })).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Copy anonymous summary/ }));
    });
    expect(writeText).toHaveBeenCalledTimes(1);
    const copied = writeText.mock.calls[0]![0];
    expect(JSON.parse(copied).kind).toBe('tiny-coach/loop-health');
    expect(copied).not.toMatch(DATE_KEY);
    expect(copied).not.toContain('Panel private title');

    fireEvent.click(screen.getByRole('button', { name: /Reset ledger/ }));
    expect(ledger().milestones.firstStepDay).not.toBeNull(); // first tap only asks
    fireEvent.click(screen.getByRole('button', { name: /Tap again to erase/ }));
    expect(ledger().milestones.firstStepDay).toBeNull();
  });
});
