/**
 * Seeded saves for the focus specs: a Blossom on day 12 with six habits across the day (one with steps), loaded into
 * localStorage once per tab before the app starts, with the clock pinned (UTC, 10:00 on Thursday 3 Dec 2026). The
 * once-ever moments a save of this age would bring (anniversaries, winter's arrival) and the day's morning reveal are
 * marked as already seen.
 */
import { expect, type Page } from '@playwright/test';

export const TODAY = '2026-12-03';
export const NOW = new Date(`${TODAY}T10:00:00Z`);

function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export const HABITS = [
  { id: 'h-water', title: 'Drink a glass of water', emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'morning', lowEnergy: 'Take one sip', steps: [] },
  { id: 'h-bed', title: 'Make the bed', emoji: '🛏️', category: 'household', size: 'small', timeOfDay: 'morning', lowEnergy: 'Straighten the pillow', steps: [] },
  {
    id: 'h-dish',
    title: 'Empty the dishwasher',
    emoji: '🍽️',
    category: 'household',
    size: 'small',
    timeOfDay: 'morning',
    lowEnergy: 'Put away the cups',
    steps: [
      { id: 's1', title: 'Open the dishwasher' },
      { id: 's2', title: 'Put the cups away' },
      { id: 's3', title: 'Put the plates away' },
    ],
  },
  { id: 'h-walk', title: '10-minute walk', emoji: '🚶', category: 'movement', size: 'big', timeOfDay: 'afternoon', lowEnergy: 'Walk to the end of the hall', steps: [] },
  { id: 'h-tidy', title: 'Tidy one surface', emoji: '🧺', category: 'household', size: 'small', timeOfDay: 'evening', lowEnergy: 'Put away one item', steps: [] },
  { id: 'h-breathe', title: 'Three slow breaths', emoji: '🫧', category: 'mindfulness', size: 'tiny', timeOfDay: 'anytime', lowEnergy: 'One slow breath', steps: [] },
];

export function focusEntries({ experience = 'standard' }: { experience?: 'standard' | 'simplified' } = {}): Record<string, string> {
  const showed = Array.from({ length: 11 }, (_, i) => addDays(TODAY, -(11 - i)));
  const monday = addDays(TODAY, -((new Date(`${TODAY}T00:00:00Z`).getUTCDay() + 6) % 7));
  const e: Record<string, unknown> = {
    'tc.profile.v1': { state: { onboarded: true, demo: false, displayName: 'Sam', petName: 'Mallow', goals: [], wantsLittleSprouts: false, tutorialDone: true, createdAt: `${showed[0]}T09:00:00.000Z`, consents: [], lastActiveDay: addDays(TODAY, -1), welcomedOn: null, gentleUntil: null }, version: 1 },
    'tc.progress.v1': {
      state: {
        hatched: true,
        stage: 3,
        xpTotal: 600,
        dew: 90,
        awards: {},
        claimedLevel: 13,
        pendingEvolution: null,
        evolutionHistory: [
          { stage: 1, at: `${showed[0]}T12:00:00.000Z`, xp: 0 },
          { stage: 2, at: `${showed[2]}T12:00:00.000Z`, xp: 100 },
          { stage: 3, at: `${showed[7]}T12:00:00.000Z`, xp: 300 },
        ],
        sunbeam: {},
        postcards: [],
        history: [],
        deckSeed: 'focus-e2e',
        showedUpDays: showed,
      },
      version: 3,
    },
    'tc.pet.v1': { state: { joy: 4, joyUpdatedAt: NOW.getTime(), lastCare: {}, careCount: 5, asleep: false, wokeAt: 0, owned: ['env-meadow'], equippedHat: null, environment: 'env-meadow', decor: [] }, version: 1 },
    'tc.habits.v1': {
      state: {
        habits: HABITS.map((h, i) => ({ ...h, schedule: { kind: 'daily' }, archived: false, createdAt: '2026-11-20T09:00:00.000Z', order: i })),
        completions: {},
        stepChecks: {},
        restDays: [],
      },
      version: 1,
    },
    'tc.memories.v1': { state: { notes: [], themes: [], weekCardWeek: monday }, version: 1 },
    // (b7: and today's morning reveal already shown — due, it played mid-flow and the day's bag card waited behind it,
    // sometimes past a spec's 15 s; the reveal has its own specs)
    'tc.moments.v1': { state: { celebrated: [], anniversaries: [50, 100, 200, 365], morningOn: TODAY }, version: 1 },
    // winter's arrival was already said (its toast would sit over the sheet)
    'tc.seasons.v1': { state: { island: true, arrivals: ['2026-winter'], solstices: [], fullMoons: [], trees: [] }, version: 1 },
  };
  if (experience === 'simplified') e['tc.settings.v1'] = { state: { experience: 'simplified' }, version: 3 };
  return Object.fromEntries(Object.entries(e).map(([k, v]) => [k, JSON.stringify(v)]));
}

/** Seed once per tab (a reload keeps what the app saved), skip the splash, pin the clock, open Home. */
export async function openFocusSeeded(page: Page, entries: Record<string, string>, path = '/') {
  await page.addInitScript((entries) => {
    sessionStorage.setItem('tc.splash.seen', '1');
    if (!sessionStorage.getItem('qa.seeded')) {
      localStorage.clear();
      for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v);
      sessionStorage.setItem('qa.seeded', '1');
    }
  }, entries);
  await page.clock.install({ time: NOW });
  await page.goto(path);
  await expect(page.getByRole('heading', { name: /^(Today|One thing at a time)$/ })).toBeVisible({ timeout: 30_000 });
}

/** Phones: pull the Today sheet up so the whole list is in reach. */
export async function expandToday(page: Page) {
  const handle = page.getByRole('button', { name: 'Expand today' });
  if (await handle.isVisible()) await handle.click();
  await page.waitForTimeout(500);
}

/**
 * The day's first step packs Mallow's bag: its card comes up after the step's own feedback. (b7: this seed opens on the
 * first calm open of a day, so the morning reveal is still due; it goes first in the day's order, after the step's
 * line, and the bag follows it and the calm gap — on a short phone about 12–16 s after the check, hence the wait.)
 */
export async function closePacking(page: Page) {
  const packing = page.getByRole('dialog', { name: 'Mallow packed a little bag!' });
  await expect(packing).toBeVisible({ timeout: 25_000 });
  await packing.getByRole('button', { name: 'Have a lovely trip' }).click();
  await expect(packing).toHaveCount(0);
}

/** What the app saved (read straight from storage). */
export const saved = (page: Page, key: string) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '{"state":{}}').state, key);
