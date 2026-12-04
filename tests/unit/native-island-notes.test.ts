/**
 * The island note (b7 native): a morning hello in Mallow's voice when the island's own weather is special
 * (rules/weather.ts `islandWeather`, `SPECIAL_WEATHER`, `night`), on the first day of it only, opt-in with the other
 * hellos, at most one a day and never a nag. The weather contract is a placeholder (always clear) until the morning
 * track's rules merge, so it is mocked here: a test names the weather of each day.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ISLAND_NOTE_FALLBACK, ISLAND_NOTE_LINES } from '@/features/home/lines/notifications';
import type { WeatherKind } from '@/game/rules/weather';
import {
  IDS,
  ISLAND_NOTE_AFTER_WAKE_MIN,
  isOurId,
  islandNews,
  islandNoteLine,
  planReminders,
  type PlanInput,
  type ReminderPrefs,
} from '@/native/reminders/plan';

const sky = vi.hoisted(() => ({ byDay: new Map<string, string>(), seeds: new Set<string>() }));

vi.mock('@/game/rules/weather', async (orig) => {
  const real = await orig<typeof import('@/game/rules/weather')>();
  return {
    ...real,
    islandWeather: (day: string, seed: string) => {
      sky.seeds.add(seed);
      const kind = (sky.byDay.get(day) ?? 'clear') as WeatherKind;
      return { day, kind, strength: 0.6, night: kind === 'shooting-stars' || kind === 'aurora' };
    },
  };
});

vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: {
    checkPermissions: vi.fn(async () => ({ display: 'granted' })),
    getPending: vi.fn(async () => ({ notifications: [] })),
    schedule: vi.fn(async () => ({ notifications: [] })),
    cancel: vi.fn(async () => undefined),
    addListener: vi.fn(async () => ({ remove: async () => undefined })),
    createChannel: vi.fn(async () => undefined),
  },
}));

const DAY = '2026-12-02'; // a Wednesday; the plan starts here
const at = (iso: string) => Date.parse(iso);
const iso = (t: number) => new Date(t).toISOString();

const prefs = (over: Partial<ReminderPrefs> = {}): ReminderPrefs => ({
  enabled: true,
  habitReminders: true,
  dailyCheckin: false,
  mailbox: true,
  reminderTime: '09:00',
  quietStart: '21:30',
  quietEnd: '06:00',
  maxPerDay: 2,
  ...over,
});

const input = (over: Partial<PlanInput> = {}): PlanInput => ({
  now: at(`${DAY}T10:00:00Z`),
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
  weatherSeed: 'seed-1',
  ...over,
});

const islandNotes = (over: Partial<PlanInput> = {}) => planReminders(input(over)).filter((r) => r.kind === 'island');

beforeEach(() => {
  sky.byDay.clear();
  sky.seeds.clear();
});

describe('the island note', () => {
  it('a rainbow: one note that morning, after the wake-up hour, in the companion’s name and voice', () => {
    sky.byDay.set('2026-12-04', 'rainbow');
    const notes = islandNotes();
    expect(notes).toHaveLength(1);
    const n = notes[0]!;
    expect(n).toMatchObject({ kind: 'island', day: '2026-12-04', title: 'Pip' });
    expect(iso(n.at)).toBe(`2026-12-04T07:${String(ISLAND_NOTE_AFTER_WAKE_MIN).padStart(2, '0')}:00.000Z`);
    expect(ISLAND_NOTE_LINES.rainbow).toContain(n.body);
    expect(n.body.length).toBeLessThanOrEqual(64);
    expect(isOurId(n.id)).toBe(true);
    expect(n.id).toBeGreaterThanOrEqual(IDS.islandBase);
    expect(n.id).toBeLessThan(IDS.mailbox);
    expect(sky.seeds).toEqual(new Set(['seed-1'])); // the save's own seed, never anything else
  });

  it('three snowy days are one note (the first); a night sky’s note says tonight', () => {
    for (const d of ['2026-12-05', '2026-12-06', '2026-12-07']) sky.byDay.set(d, 'snow');
    sky.byDay.set('2026-12-09', 'shooting-stars');
    sky.byDay.set('2026-12-12', 'aurora');
    const notes = islandNotes();
    expect(notes.map((r) => r.day)).toEqual(['2026-12-05', '2026-12-09', '2026-12-12']);
    expect(ISLAND_NOTE_LINES.snow).toContain(notes[0]!.body);
    expect(notes[1]!.body).toMatch(/tonight/);
    expect(notes[2]!.body).toMatch(/tonight/);
    expect(islandNews('2026-12-06', 'seed-1')).toBeNull();
    expect(islandNews('2026-12-05', 'seed-1')?.kind).toBe('snow');
  });

  it('never for today (the app is open, the island is right there), and never for ordinary weather', () => {
    sky.byDay.set(DAY, 'rainbow');
    sky.byDay.set('2026-12-03', 'mist');
    sky.byDay.set('2026-12-08', 'rain');
    expect(islandNotes({ now: at(`${DAY}T05:00:00Z`) })).toEqual([]);
  });

  it('opt-in: off with its own switch, with hellos off, and without a seed', () => {
    sky.byDay.set('2026-12-04', 'rainbow');
    expect(islandNotes({ prefs: prefs({ island: false }) })).toEqual([]);
    expect(islandNotes({ prefs: prefs({ enabled: false }) })).toEqual([]);
    expect(islandNotes({ weatherSeed: undefined })).toEqual([]);
    // an older save without the switch counts as on
    const { island: _absent, ...older } = prefs();
    expect(islandNotes({ prefs: older as ReminderPrefs })).toHaveLength(1);
  });

  it('never a nag: after quiet hours (and only in the morning), not at bedtime, not next to another hello, last in line for the cap', () => {
    sky.byDay.set('2026-12-04', 'rainbow');
    // the default quiet hours (21:30–08:00) with the default wake-up (7:00): it waits for 8:00
    expect(islandNotes({ prefs: prefs({ quietStart: '21:30', quietEnd: '08:00' }) }).map((r) => iso(r.at))).toEqual(['2026-12-04T08:00:00.000Z']);
    expect(islandNotes({ prefs: prefs({ quietStart: '21:30', quietEnd: '12:30' }) })).toEqual([]); // not a morning note any more
    // quiet hours push it to 9:30, inside a bedtime window that starts at 9 (a night shift): not sent
    expect(islandNotes({ prefs: prefs({ quietStart: '21:30', quietEnd: '09:30' }), sleep: { bedtimeHour: 9, wakeHour: 7 } })).toEqual([]);
    const near = [{ id: 'h', title: 'Stretch', emoji: '🌱', category: 'other' as const, size: 'tiny' as const, timeOfDay: 'morning' as const, schedule: { kind: 'daily' as const }, steps: [], archived: false, createdAt: '2026-11-01T00:00:00Z', order: 0, reminder: '07:45' }];
    expect(islandNotes({ habits: near })).toEqual([]);
    const later = [{ ...near[0]!, reminder: '18:00' }];
    expect(islandNotes({ habits: later })).toHaveLength(1);
    expect(islandNotes({ habits: later, prefs: prefs({ maxPerDay: 1 }) })).toEqual([]);
    const day = planReminders(input({ habits: later, prefs: prefs({ maxPerDay: 1 }) })).filter((r) => r.day === '2026-12-04');
    expect(day.map((r) => r.kind)).toEqual(['habit']);
  });

  it('a special kind without its own lines uses the fallback for its time of day', () => {
    expect(ISLAND_NOTE_FALLBACK.night).toContain(islandNoteLine({ day: DAY, kind: 'mist', strength: 1, night: true }, 3));
    expect(ISLAND_NOTE_FALLBACK.day).toContain(islandNoteLine({ day: DAY, kind: 'rain', strength: 1, night: false }, 3));
  });

  it('the phone’s plan reads the save’s seed (progress deckSeed)', async () => {
    const { useProgress } = await import('@/stores/progressStore');
    const { useProfile } = await import('@/stores/profileStore');
    const { useSettings } = await import('@/stores/settingsStore');
    const { currentPlan } = await import('@/native/reminders/scheduler');
    useSettings.getState().reset();
    useSettings.getState().set({ timeZone: 'UTC' });
    useSettings.getState().setNotifications({ enabled: true });
    useProfile.setState({ onboarded: true, petName: 'Pip' });
    useProgress.setState({ deckSeed: 'garden-42' });
    sky.byDay.set('2026-12-04', 'aurora');
    const plan = currentPlan(at(`${DAY}T10:00:00Z`));
    expect(sky.seeds).toEqual(new Set(['garden-42']));
    expect(plan.filter((r) => r.kind === 'island').map((r) => r.day)).toEqual(['2026-12-04']);
  });
});
