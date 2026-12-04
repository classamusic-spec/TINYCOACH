/**
 * Real reminders in the phone app (b4/native, retention 2): the plan (times, days, quiet hours, caps, merging, the
 * daily hello, the mailbox notice timed by the app's own `isDueHome`) and the scheduler that hands it to the phone
 * (a mocked @capacitor/local-notifications): permission, diffs, rescheduling when habits change, the test hello, taps.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REMINDER_LINES } from '@/features/settings/reminderIcs';
import { HABIT_HELLO_LINES, MAILBOX_LINES, TEST_HELLO_LINE } from '@/features/home/lines/notifications';
import { isDueHome, RETURN_AFTER_MS, type Clock } from '@/game/services/expeditions';
import type { Expedition } from '@/stores/expeditionStore';
import { useExpeditions } from '@/stores/expeditionStore';
import { completionKey, useHabits, type Completion, type Habit } from '@/stores/habitStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { localHour } from '@/utils/time';
import {
  HARD_DAILY_CAP,
  IDS,
  inQuietHours,
  isOurId,
  mailboxReadyAt,
  planReminders,
  testHello,
  zonedEpoch,
  type PlanInput,
  type ReminderPrefs,
  type TripForPlan,
} from '@/native/reminders/plan';

/* ------------------------------------------------------------- plugin mock */

const fake = vi.hoisted(() => {
  type N = { id: number; title: string; body: string; schedule?: { at: Date }; extra?: Record<string, unknown>; [k: string]: unknown };
  const state = {
    perm: 'granted' as string,
    grant: true,
    pending: new Map<number, N>(),
    listeners: new Map<string, (...a: unknown[]) => void>(),
    calls: { schedule: 0, cancel: 0, request: 0, channel: 0 },
    last: [] as N[],
  };
  return state;
});

vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: {
    checkPermissions: vi.fn(async () => ({ display: fake.perm })),
    requestPermissions: vi.fn(async () => {
      fake.calls.request += 1;
      fake.perm = fake.grant ? 'granted' : 'denied';
      return { display: fake.perm };
    }),
    getPending: vi.fn(async () => ({ notifications: [...fake.pending.values()] })),
    schedule: vi.fn(async ({ notifications }: { notifications: { id: number; title: string; body: string }[] }) => {
      fake.calls.schedule += 1;
      fake.last = notifications as never;
      for (const n of notifications) fake.pending.set(n.id, n as never);
      return { notifications: notifications.map((n) => ({ id: n.id })) };
    }),
    cancel: vi.fn(async ({ notifications }: { notifications: { id: number }[] }) => {
      fake.calls.cancel += 1;
      for (const n of notifications) fake.pending.delete(n.id);
    }),
    addListener: vi.fn(async (event: string, fn: (...a: unknown[]) => void) => {
      fake.listeners.set(event, fn);
      return { remove: async () => fake.listeners.delete(event) };
    }),
    createChannel: vi.fn(async () => {
      fake.calls.channel += 1;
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

const prefs = (over: Partial<ReminderPrefs> = {}): ReminderPrefs => ({
  enabled: true,
  habitReminders: true,
  dailyCheckin: false,
  mailbox: true,
  reminderTime: '09:00',
  quietStart: '21:30',
  quietEnd: '08:00',
  maxPerDay: 3,
  ...over,
});

const input = (over: Partial<PlanInput> = {}): PlanInput => ({
  now: at(`${DAY}T07:00:00Z`),
  timeZone: 'UTC',
  dayStartHour: 0,
  prefs: prefs(),
  habits: [],
  completions: {},
  restDays: [],
  stepsToday: 0,
  trip: null,
  sleep: { bedtimeHour: 22, wakeHour: 7 },
  petName: 'Pip',
  ...over,
});

const done = (habitId: string, dateKey: string): Record<string, Completion> => ({
  [completionKey(habitId, dateKey)]: { key: completionKey(habitId, dateKey), habitId, dateKey, at: `${dateKey}T06:00:00Z`, xp: 5, lowEnergy: false },
});

const iso = (t: number) => new Date(t).toISOString();

/* -------------------------------------------------------------------- plan */

describe('the plan: which hellos, when', () => {
  it('sends nothing while reminders are off, or with a cap of 0', () => {
    const habits = [habit('Stretch', { reminder: '09:00' })];
    expect(planReminders(input({ habits, prefs: prefs({ enabled: false }) }))).toEqual([]);
    expect(planReminders(input({ habits, prefs: prefs({ maxPerDay: 0 }) }))).toEqual([]);
    expect(planReminders(input({ habits, prefs: prefs({ habitReminders: false }) }))).toEqual([]);
  });

  it('says hello at a habit’s own time every day for two weeks, with stable unique ids and Mallow’s lines', () => {
    const plan = planReminders(input({ habits: [habit('Stretch', { reminder: '09:00' })] }));
    expect(plan).toHaveLength(14);
    expect(plan.map((r) => iso(r.at))).toEqual(Array.from({ length: 14 }, (_, d) => `2026-12-${String(2 + d).padStart(2, '0')}T09:00:00.000Z`));
    expect(new Set(plan.map((r) => r.id)).size).toBe(14);
    for (const r of plan) {
      expect(r.kind).toBe('habit');
      expect(r.title).toBe('Stretch');
      expect(HABIT_HELLO_LINES).toContain(r.body);
      expect(r.body.length).toBeLessThanOrEqual(64);
      expect(isOurId(r.id)).toBe(true);
    }
    // planned again an hour later: the same ids, times and words
    const again = planReminders(input({ now: at(`${DAY}T08:00:00Z`), habits: [habit('Stretch', { reminder: '09:00' })] }));
    expect(again.map((r) => [r.id, r.at, r.body])).toEqual(plan.map((r) => [r.id, r.at, r.body]));
  });

  it('only on the habit’s days, and never a habit without a reminder time', () => {
    const plan = planReminders(
      input({ habits: [habit('MWF', { reminder: '18:00', schedule: { kind: 'days', days: [1, 3, 5] } }), habit('No time')] }),
    );
    const weekdays = plan.map((r) => new Date(r.at).getUTCDay());
    expect(new Set(weekdays)).toEqual(new Set([1, 3, 5]));
    expect(plan.every((r) => r.title === 'MWF')).toBe(true);
  });

  it('a weekly habit stops once its goal is met this week, and comes back on Monday', () => {
    const h = habit('Twice', { reminder: '10:00', schedule: { kind: 'weekly', timesPerWeek: 2 } });
    const completions = { ...done('Twice', '2026-11-30'), ...done('Twice', '2026-12-01') }; // Monday, Tuesday
    const plan = planReminders(input({ habits: [h], completions }));
    expect(plan[0]!.day).toBe('2026-12-07'); // next Monday
  });

  it('skips a habit already done that day, past times, rest days and quiet hours', () => {
    const habits = [habit('Done', { reminder: '09:00' }), habit('Early', { reminder: '06:30' }), habit('Late', { reminder: '22:00' })];
    const plan = planReminders(input({ habits, completions: done('Done', DAY), restDays: ['2026-12-03'] }));
    expect(plan.some((r) => r.day === DAY && r.title === 'Done')).toBe(false); // done today
    expect(plan.some((r) => r.day === '2026-12-04' && r.title === 'Done')).toBe(true);
    expect(plan.some((r) => r.day === '2026-12-03')).toBe(false); // rest day
    expect(plan.some((r) => r.title === 'Early' || r.title === 'Late')).toBe(false); // inside 21:30–08:00
    const after = planReminders(input({ now: at(`${DAY}T09:30:00Z`), habits: [habit('Morning', { reminder: '09:00' })] }));
    expect(after[0]!.day).toBe('2026-12-03'); // 09:00 today has passed
  });

  it('reads quiet hours across midnight, inside the day, or not at all', () => {
    expect(inQuietHours(23 * 60, '21:30', '08:00')).toBe(true);
    expect(inQuietHours(7 * 60 + 59, '21:30', '08:00')).toBe(true);
    expect(inQuietHours(8 * 60, '21:30', '08:00')).toBe(false);
    expect(inQuietHours(13 * 60, '12:00', '14:00')).toBe(true);
    expect(inQuietHours(14 * 60, '12:00', '14:00')).toBe(false);
    expect(inQuietHours(3 * 60, '08:00', '08:00')).toBe(false);
  });

  it('never more than a couple a day, and at most the chosen number', () => {
    const habits = [habit('A', { reminder: '09:00' }), habit('B', { reminder: '12:00' }), habit('C', { reminder: '18:00' })];
    const perDay = (plan: ReturnType<typeof planReminders>) => {
      const m = new Map<string, number>();
      for (const r of plan) m.set(r.day, (m.get(r.day) ?? 0) + 1);
      return Math.max(...m.values());
    };
    expect(perDay(planReminders(input({ habits, prefs: prefs({ maxPerDay: 5 }) })))).toBe(HARD_DAILY_CAP);
    const one = planReminders(input({ habits, prefs: prefs({ maxPerDay: 1 }) }));
    expect(perDay(one)).toBe(1);
    expect(one.every((r) => r.title === 'A')).toBe(true); // the earliest habit hello
  });

  it('joins hellos within half an hour into one', () => {
    const habits = [habit('Stretch', { reminder: '09:00' }), habit('Water', { reminder: '09:20' }), habit('Read', { reminder: '09:25' })];
    const plan = planReminders(input({ habits }));
    expect(plan.filter((r) => r.day === DAY)).toHaveLength(1);
    expect(plan[0]!.title).toBe('Stretch, Water and 1 more');
    expect(plan[0]!.habitIds).toEqual(['Stretch', 'Water', 'Read']);
    const two = planReminders(input({ habits: habits.slice(0, 2) }));
    expect(two[0]!.title).toBe('Stretch and Water');
  });

  it('the daily hello: the calendar notes’ weekday line, not on a day with a step, not beside a habit hello', () => {
    const daily = planReminders(input({ prefs: prefs({ dailyCheckin: true, habitReminders: false }) }));
    expect(daily).toHaveLength(14);
    expect(daily[0]!).toMatchObject({ kind: 'daily', title: 'Pip', body: REMINDER_LINES[2] }); // Wednesday
    expect(daily[5]!.body).toBe(REMINDER_LINES[0]); // Monday
    const stepped = planReminders(input({ stepsToday: 1, prefs: prefs({ dailyCheckin: true }) }));
    expect(stepped[0]!.day).toBe('2026-12-03');
    const near = planReminders(input({ habits: [habit('Stretch', { reminder: '09:15' })], prefs: prefs({ dailyCheckin: true }) }));
    expect(near.every((r) => r.kind === 'habit')).toBe(true);
    const apart = planReminders(input({ habits: [habit('Stretch', { reminder: '18:00' })], prefs: prefs({ dailyCheckin: true }) }));
    expect(apart.filter((r) => r.day === DAY).map((r) => r.kind)).toEqual(['daily', 'habit']);
  });

  it('when a day is full: habit hellos first, then the mailbox, then the daily hello', () => {
    const trip = tripAway(at(`${DAY}T07:30:00Z`));
    const plan = planReminders(
      input({ habits: [habit('Stretch', { reminder: '18:00' })], trip, prefs: prefs({ dailyCheckin: true, reminderTime: '10:00', maxPerDay: 2 }) }),
    );
    expect(plan.filter((r) => r.day === DAY).map((r) => r.kind)).toEqual(['mailbox', 'habit']);
  });

  it('plans at most 29 hellos (iOS keeps 64)', () => {
    const habits = Array.from({ length: 10 }, (_, i) => habit(`H${i}`, { reminder: `${String(9 + i).padStart(2, '0')}:00` }));
    const plan = planReminders(input({ habits, trip: tripAway(at(`${DAY}T07:30:00Z`)), prefs: prefs({ dailyCheckin: true, maxPerDay: 5 }) }));
    expect(plan.length).toBeLessThanOrEqual(29);
  });

  it('follows the day-start hour and the time zone, through a DST change', () => {
    // 01:00 belongs to the night after its logical day when the day starts at 4
    const night = planReminders(input({ dayStartHour: 4, habits: [habit('Night', { reminder: '01:00' })], prefs: prefs({ quietStart: '08:00', quietEnd: '08:00' }) }));
    expect(night[0]).toMatchObject({ day: DAY });
    expect(iso(night[0]!.at)).toBe('2026-12-03T01:00:00.000Z');
    // New York: 09:00 is 14:00Z in winter and 13:00Z once daylight time starts (2027-03-14)
    expect(iso(zonedEpoch('2027-03-13', 9 * 60, 'America/New_York'))).toBe('2027-03-13T14:00:00.000Z');
    expect(iso(zonedEpoch('2027-03-14', 9 * 60, 'America/New_York'))).toBe('2027-03-14T13:00:00.000Z');
    const ny = planReminders(input({ now: at('2027-03-12T12:00:00Z'), timeZone: 'America/New_York', habits: [habit('NY', { reminder: '09:00' })] }));
    expect(ny.slice(0, 3).map((r) => iso(r.at))).toEqual(['2027-03-12T14:00:00.000Z', '2027-03-13T14:00:00.000Z', '2027-03-14T13:00:00.000Z']);
  });
});

/* ------------------------------------------------------------ the mailbox */

function tripAway(departedAt: number, over: Partial<Expedition> = {}): Expedition {
  return {
    id: 'trip-1',
    kind: 'trip',
    world: 'env-meadow',
    storyId: 'meadow-1',
    postcardId: null,
    keepsakeId: null,
    tripNumber: 3,
    dateKey: DAY,
    packedAt: departedAt - 60_000,
    departedAt,
    departedDay: DAY,
    returnedAt: null,
    toldAt: null,
    ...over,
  };
}

const clockAt = (now: number, sleep = { bedtimeHour: 22, wakeHour: 7 }): Clock => ({
  now,
  today: new Date(now).toISOString().slice(0, 10),
  hour: localHour(new Date(now), 'UTC'),
  sleep,
});

describe('the mailbox notice: never before the story is really there', () => {
  const sleep = { bedtimeHour: 22, wakeHour: 7 };

  it('a trip that set off: 4 hours later, exactly when the app would bring it home', () => {
    const trip = tripAway(at(`${DAY}T09:00:00Z`));
    const ready = mailboxReadyAt(trip as TripForPlan, 'UTC', 0, sleep)!;
    expect(ready).toBe(trip.departedAt! + RETURN_AFTER_MS);
    expect(isDueHome(trip, clockAt(ready - 60_000))).toBe(false);
    expect(isDueHome(trip, clockAt(ready))).toBe(true);
    const [notice] = planReminders(input({ now: at(`${DAY}T09:05:00Z`), trip }));
    expect(notice).toMatchObject({ kind: 'mailbox', id: IDS.mailbox, title: 'Pip' });
    expect(MAILBOX_LINES.trip).toContain(notice!.body);
    expect(notice!.at).toBeGreaterThanOrEqual(ready);
    expect(isDueHome(trip, clockAt(notice!.at))).toBe(true);
  });

  it('a late trip comes home at the new day, and quiet hours hold the notice until they end', () => {
    const trip = tripAway(at(`${DAY}T21:00:00Z`));
    expect(iso(mailboxReadyAt(trip as TripForPlan, 'UTC', 0, sleep)!)).toBe('2026-12-03T00:00:00.000Z');
    const [notice] = planReminders(input({ now: at(`${DAY}T21:05:00Z`), trip }));
    expect(iso(notice!.at)).toBe('2026-12-03T08:01:00.000Z');
    expect(isDueHome(trip, clockAt(notice!.at))).toBe(true);
  });

  it('a bag not yet set off counts from the next day (always true, wherever it really sets off)', () => {
    const packed = tripAway(at(`${DAY}T10:00:00Z`), { departedAt: null, departedDay: null, packedAt: at(`${DAY}T10:00:00Z`) });
    const ready = mailboxReadyAt(packed as TripForPlan, 'UTC', 0, sleep)!;
    expect(iso(ready)).toBe('2026-12-03T00:00:00.000Z');
    for (const leaves of ['T10:00:00Z', 'T15:00:00Z', 'T23:59:00Z']) {
      expect(isDueHome({ ...packed, departedAt: at(`${DAY}${leaves}`), departedDay: DAY }, clockAt(ready))).toBe(true);
    }
  });

  it('a dream waits for the morning of its wake day', () => {
    const dream = tripAway(at(`${DAY}T22:30:00Z`), { id: 'dream-1', kind: 'dream', wakeDay: '2026-12-03' });
    const ready = mailboxReadyAt(dream as TripForPlan, 'UTC', 0, sleep)!;
    expect(iso(ready)).toBe('2026-12-03T07:00:00.000Z');
    expect(isDueHome(dream, clockAt(ready - 60_000))).toBe(false);
    expect(isDueHome(dream, clockAt(ready))).toBe(true);
    const [notice] = planReminders(input({ now: at(`${DAY}T22:35:00Z`), trip: dream }));
    expect(MAILBOX_LINES.dream).toContain(notice!.body);
    expect(iso(notice!.at)).toBe('2026-12-03T08:01:00.000Z'); // after quiet hours
  });

  it('nothing for a story already home, or with the mailbox hello off', () => {
    const home = tripAway(at(`${DAY}T06:00:00Z`), { returnedAt: at(`${DAY}T10:00:00Z`) });
    expect(planReminders(input({ trip: home }))).toEqual([]);
    expect(planReminders(input({ trip: tripAway(at(`${DAY}T09:00:00Z`)), prefs: prefs({ mailbox: false }) }))).toEqual([]);
  });

  it('the test hello comes a few seconds from now', () => {
    expect(testHello(1000, 'Pip')).toMatchObject({ id: IDS.test, at: 6000, kind: 'test', title: 'Pip', body: TEST_HELLO_LINE });
  });
});

/* -------------------------------------------------------------- scheduler */

describe('the scheduler: the phone’s pending hellos follow the plan', () => {
  let sched: typeof import('@/native/reminders/scheduler');
  let stop: (() => void) | null = null;

  beforeEach(async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date(`${DAY}T07:00:00Z`));
    (globalThis as Record<string, unknown>).Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios' };
    fake.perm = 'granted';
    fake.grant = true;
    fake.pending.clear();
    fake.listeners.clear();
    fake.calls = { schedule: 0, cancel: 0, request: 0, channel: 0 };
    localStorage.clear();
    useSettings.getState().reset();
    useSettings.getState().set({ timeZone: 'UTC' });
    // (b7: the island's news is off here, so these count the hellos alone; native-island-notes and
    // native-island-weather-agree test the island note. A fixed seed keeps the plan the same on every run.)
    useSettings.getState().setNotifications({ enabled: true, habitReminders: true, dailyCheckin: false, island: false });
    useProfile.setState({ onboarded: true, petName: 'Pip' });
    useHabits.setState({ habits: [habit('Stretch', { reminder: '09:00' })], completions: {}, restDays: [] });
    useExpeditions.setState({ current: null });
    useProgress.setState({ sunbeam: {}, deckSeed: 'scheduler-test-seed' });
    sched = await import('@/native/reminders/scheduler');
  });

  afterEach(() => {
    stop?.();
    stop = null;
    vi.useRealTimers();
    delete (globalThis as Record<string, unknown>).Capacitor;
  });

  it('schedules the plan once, as gentle inexact hellos, and lists what’s coming', async () => {
    await sched.rescheduleNow();
    expect(fake.pending.size).toBe(14);
    const first = [...fake.pending.values()].sort((a, b) => +a.schedule!.at - +b.schedule!.at)[0]!;
    expect(first).toMatchObject({ title: 'Stretch', isExactNotification: false, foreground: false });
    expect(first.schedule).toMatchObject({ allowWhileIdle: true });
    expect(first.extra).toMatchObject({ kind: 'habit' });
    expect(sched.useNativeReminders.getState().coming[0]).toMatchObject({ title: 'Stretch', kind: 'habit', at: at(`${DAY}T09:00:00Z`) });
    // nothing changed: nothing is sent again
    const calls = { ...fake.calls };
    await sched.rescheduleNow();
    expect(fake.calls.schedule).toBe(calls.schedule);
    expect(fake.calls.cancel).toBe(calls.cancel);
  });

  it('only what changed is cancelled and re-sent; turning hellos off removes ours and nothing else', async () => {
    fake.pending.set(42, { id: 42, title: 'not ours', body: '' });
    await sched.rescheduleNow();
    useHabits.setState({ completions: done('Stretch', DAY) }); // today's hello goes
    await sched.rescheduleNow();
    expect(fake.pending.size).toBe(14); // 13 of ours + id 42
    useSettings.getState().setNotifications({ enabled: false });
    await sched.rescheduleNow();
    expect([...fake.pending.keys()]).toEqual([42]);
  });

  it('asks for permission only when asked; without it nothing is scheduled', async () => {
    fake.perm = 'prompt';
    await sched.rescheduleNow();
    expect(fake.calls.request).toBe(0);
    expect(fake.pending.size).toBe(0);
    fake.grant = false;
    expect(await sched.askPermission()).toBe(false);
    expect(sched.useNativeReminders.getState().permission).toBe('denied');
    fake.perm = 'prompt';
    fake.grant = true;
    expect(await sched.askPermission()).toBe(true);
    await sched.rescheduleNow();
    expect(fake.pending.size).toBe(14);
  });

  it('re-plans by itself when a habit changes, when a trip sets off and when it comes home', async () => {
    stop = sched.installReminders();
    await vi.advanceTimersByTimeAsync(10);
    expect(fake.pending.size).toBe(14);
    useHabits.setState({ habits: [habit('Stretch', { reminder: '19:00' })] });
    await vi.advanceTimersByTimeAsync(600);
    await sched.rescheduleNow();
    expect([...fake.pending.values()].every((n) => new Date(n.schedule!.at).getUTCHours() === 19)).toBe(true);

    useExpeditions.setState({ current: tripAway(at(`${DAY}T07:00:00Z`)) });
    await vi.advanceTimersByTimeAsync(600);
    await sched.rescheduleNow();
    expect(fake.pending.get(IDS.mailbox)).toMatchObject({ title: 'Pip' });
    useExpeditions.setState({ current: null });
    await vi.advanceTimersByTimeAsync(600);
    await sched.rescheduleNow();
    expect(fake.pending.has(IDS.mailbox)).toBe(false);
  });

  it('the test hello shows even with the app open; cancelling all removes only ours', async () => {
    expect(await sched.sendTestHello()).toBe(true);
    expect(fake.pending.get(IDS.test)).toMatchObject({ foreground: true, title: 'Pip' });
    fake.pending.set(7, { id: 7, title: 'other', body: '' });
    await sched.cancelAllHellos();
    expect([...fake.pending.keys()]).toEqual([7]);
  });

  it('tapping a hello opens Home', async () => {
    stop = sched.installReminders();
    await vi.advanceTimersByTimeAsync(10);
    window.history.pushState(null, '', '/settings');
    fake.listeners.get('localNotificationActionPerformed')!({});
    expect(window.location.pathname).toBe('/');
  });

  it('Android: one "Hellos" channel, used by every hello', async () => {
    (globalThis as Record<string, unknown>).Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android' };
    stop = sched.installReminders();
    await vi.advanceTimersByTimeAsync(10);
    await sched.rescheduleNow();
    expect(fake.calls.channel).toBe(1);
    expect([...fake.pending.values()].every((n) => n.channelId === 'hellos')).toBe(true);
  });
});
