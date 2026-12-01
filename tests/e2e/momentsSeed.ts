/**
 * Saves for the moments specs: a hatched companion with a little history, in New York days (the specs pin the clock
 * and the time zone). Every value is a store envelope { state, version } written before the app loads.
 */
import type { Page } from '@playwright/test';

export const TZ = 'America/New_York';

export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d) + n * 86_400_000).toISOString().slice(0, 10);
}
/** A New York wall-clock time in December (EST, UTC−5). */
export function nyAt(key: string, hh: number, mm = 0): Date {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d, hh + 5, mm));
}
const monday = (key: string) => {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  return addDays(key, -((new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7));
};

export interface SeedOptions {
  today: string;
  now: Date;
  hatchDaysAgo?: number;
  stage?: number;
  lastActive?: number;
  /** days ago → habit ids done that day (0 = today) */
  done?: Record<number, string[]>;
  postcards?: string[];
  pressed?: { id: string; daysAgo: number }[];
  welcomedDaysAgo?: number;
  freshStartDaysAgo?: number;
  experience?: 'standard' | 'simplified';
  asleep?: { tuckHoursAgo: number };
  visitors?: { firstVisits?: Record<string, number>; greeted?: string[] };
  weekSeen?: boolean;
  nudgeDays?: number[];
}

const HABITS = [
  { id: 'h-water', title: 'Drink a glass of water', emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'morning', lowEnergy: 'Take one sip' },
  { id: 'h-stretch', title: 'Stretch for 2 minutes', emoji: '🤸', category: 'movement', size: 'small', timeOfDay: 'morning', lowEnergy: 'One big reach' },
  { id: 'h-read', title: 'Read 5 pages', emoji: '📖', category: 'learning', size: 'small', timeOfDay: 'evening', lowEnergy: 'Read one paragraph' },
];

export function buildSave(o: SeedOptions): Record<string, string> {
  const env = (state: unknown, version: number) => JSON.stringify({ state, version });
  const { today } = o;
  const hatchDay = addDays(today, -(o.hatchDaysAgo ?? 12));
  const done = o.done ?? { 1: ['h-read'], 2: ['h-read'] };
  const completions: Record<string, unknown> = {};
  const showed = new Set([hatchDay]);
  for (const [ago, ids] of Object.entries(done)) {
    const day = addDays(today, -Number(ago));
    for (const id of ids) {
      const key = `habit:${id}:${day}`;
      completions[key] = { key, habitId: id, dateKey: day, at: `${day}T15:00:00.000Z`, xp: 10, lowEnergy: false };
    }
    showed.add(day);
  }
  const stepsToday = done[0] ?? [];
  return {
    'tc.profile.v1': env(
      {
        onboarded: true,
        demo: false,
        displayName: 'Sam',
        petName: 'Mallow',
        goals: ['routines'],
        wantsLittleSprouts: false,
        tutorialDone: true,
        createdAt: nyAt(hatchDay, 9).toISOString(),
        consents: [],
        lastActiveDay: addDays(today, -(o.lastActive ?? 1)),
        welcomedOn: o.welcomedDaysAgo == null ? null : addDays(today, -o.welcomedDaysAgo),
        gentleUntil: null,
        freshStartOn: o.freshStartDaysAgo == null ? null : addDays(today, -o.freshStartDaysAgo),
        pressedFlowers: (o.pressed ?? []).map((p) => ({ id: p.id, day: addDays(today, -p.daysAgo) })),
      },
      2,
    ),
    'tc.progress.v1': env(
      {
        hatched: true,
        stage: o.stage ?? 2,
        xpTotal: 120,
        dew: 40,
        awards: {},
        claimedLevel: 3,
        pendingEvolution: null,
        evolutionHistory: [
          { stage: 1, at: nyAt(hatchDay, 9).toISOString(), xp: 0 },
          ...((o.stage ?? 2) >= 2 ? [{ stage: 2, at: nyAt(addDays(hatchDay, 1), 10).toISOString(), xp: 20 }] : []),
          ...((o.stage ?? 2) >= 3 ? [{ stage: 3, at: nyAt(addDays(hatchDay, 6), 10).toISOString(), xp: 60 }] : []),
        ],
        sunbeam: stepsToday.length ? { [today]: { keys: stepsToday.map((id) => `habit:${id}:${today}`), claimed: false, goal: 3 } } : {},
        postcards: (o.postcards ?? []).map((id, i) => ({ id, at: nyAt(addDays(today, -(i + 1)), 12).toISOString(), dateKey: addDays(today, -(i + 1)) })),
        history: [],
        deckSeed: 'e2e-seed',
        showedUpDays: [...showed].sort(),
      },
      3,
    ),
    'tc.habits.v1': env(
      {
        habits: HABITS.map((h, i) => ({ ...h, schedule: { kind: 'daily' }, steps: [], archived: false, createdAt: nyAt(hatchDay, 9).toISOString(), order: i })),
        completions,
        stepChecks: {},
        restDays: [],
      },
      1,
    ),
    'tc.settings.v1': env(
      {
        theme: 'light',
        highContrast: false,
        textScale: 1,
        motion: 'system',
        haptics: false,
        experience: o.experience ?? 'standard',
        graphics: 'auto',
        sound: { muted: true, master: 0.8, categories: { ui: 0.8, pet: 0.9, reward: 0.9, ambient: 0.45, voice: 1, toddler: 0.6, notification: 0.8 }, ambient: false, voice: false },
        notifications: {
          enabled: false,
          habitReminders: true,
          dailyCheckin: true,
          focusReminders: false,
          quietStart: '21:30',
          quietEnd: '08:00',
          maxPerDay: 3,
          reminderTime: '09:00',
          ...(o.nudgeDays ? { calendarNudgeDays: o.nudgeDays.map((a) => addDays(today, -a)).sort() } : {}),
        },
        timeZone: null,
        timeZoneInherited: false,
        dayStartHour: 0,
        bedtimeHour: 22,
        wakeHour: 7,
      },
      3,
    ),
    'tc.pet.v1': env(
      {
        joy: 3,
        joyUpdatedAt: o.now.getTime(),
        lastCare: o.asleep ? { tuck: o.now.getTime() - o.asleep.tuckHoursAgo * 3_600_000 } : {},
        careCount: 2,
        asleep: !!o.asleep,
        wokeAt: 0,
        owned: ['env-meadow', 'decor-lanterns'],
        equippedHat: null,
        environment: 'env-meadow',
        decor: ['decor-lanterns'],
      },
      1,
    ),
    'tc.memories.v1': env({ notes: [], noteOfferedOn: null, happyOfferedOn: null, weekCardWeek: o.weekSeen === false ? null : monday(today), themes: [] }, 1),
    'tc.visitors.v1': env(
      {
        firstVisits: Object.fromEntries(Object.entries(o.visitors?.firstVisits ?? { snail: 10 }).map(([k, a]) => [k, addDays(today, -a)])),
        greeted: o.visitors?.greeted ?? Object.keys(o.visitors?.firstVisits ?? { snail: 10 }),
      },
      2,
    ),
  };
}

/** Pin the clock, write the save (and skip the splash), then open `path`. */
export async function openSeeded(page: Page, now: Date, save: Record<string, string>, path = '/') {
  await page.clock.install({ time: now });
  await page.goto('/legal/terms');
  await page.evaluate((s) => {
    localStorage.clear();
    sessionStorage.setItem('tc.splash.seen', '1');
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v);
  }, save);
  await page.goto(path);
}

/** A saved store's state, read back. */
export const saved = (page: Page, key: string) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null')?.state, key);
