/**
 * Flavor pass, shell: gardens for the calm-by-design specs (New York days, December 2026; the specs pin the clock and
 * the time zone), the onboarding walk, and the disclosure QA hook (`window.__TC_DISCLOSURE__`).
 */
import { expect, type Page } from '@playwright/test';
import { skipIntro } from './helpers';

export const TZ = 'America/New_York';

/** A New York wall-clock time on a December 2026 day (EST, UTC−5). */
export const ny = (day: number, hour = 10, minute = 0) => new Date(Date.UTC(2026, 11, day, hour + 5, minute));
export const dec = (day: number) => `2026-12-${String(day).padStart(2, '0')}`;

export interface Disclosure {
  all: boolean;
  origin: 'new' | 'kept' | null;
  unlocked: Record<string, string>;
  introduced: Record<string, string>;
  moved: 'due' | 'seen' | null;
}
type Qa = { __TC_DISCLOSURE__?: { state: () => Disclosure; asked: () => string[]; set: (s: string) => Promise<boolean> } };

export const disclosure = (page: Page) => page.evaluate(() => (window as unknown as Qa).__TC_DISCLOSURE__!.state());
/** Keys another track's code asked about (its own gate is in place). */
export const askedKeys = (page: Page) => page.evaluate(() => (window as unknown as Qa).__TC_DISCLOSURE__!.asked());

/** The tab bar's labels, in order. */
export const tabs = (page: Page) => page.getByRole('navigation', { name: 'Main' }).getByRole('link').allTextContents();

/**
 * A garden started with this version (`origin: 'new'`): hatched on `days[0]`, a step on each of `days`, the tour done,
 * Mallow a Sprout (or `stage`); this season's arrival, the snail's first visit and the anniversaries already seen, so only what a
 * spec looks at happens. `disclosure` is the saved record (default: new, nothing shown yet).
 */
export function newGarden(days: number[], disclosureState: Partial<Disclosure> = {}, { stage = 1 }: { stage?: number } = {}): Record<string, string> {
  const env = (state: unknown, version: number) => JSON.stringify({ state, version });
  const first = dec(days[0]!);
  const last = dec(days[days.length - 1]!);
  const habits = [
    { id: 'h-water', title: 'Drink a glass of water', emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'anytime', lowEnergy: 'Take one sip' },
    { id: 'h-stretch', title: 'Stretch for a minute', emoji: '🤸', category: 'movement', size: 'tiny', timeOfDay: 'anytime' },
  ];
  const completions: Record<string, unknown> = {};
  const awards: Record<string, unknown> = { 'hatch:first-step': { amount: 5, dew: 1, reason: 'bonus', dateKey: first, at: ny(days[0]!).toISOString() } };
  for (const d of days) {
    const key = `habit:h-water:${dec(d)}`;
    completions[key] = { key, habitId: 'h-water', dateKey: dec(d), at: ny(d, 9).toISOString(), xp: 5, lowEnergy: false };
    awards[key] = { amount: 5, dew: 1, reason: 'habit', dateKey: dec(d), at: ny(d, 9).toISOString() };
  }
  return {
    'tc.profile.v1': env(
      {
        onboarded: true,
        demo: false,
        displayName: 'Sam',
        petName: 'Mallow',
        goals: ['selfcare'],
        wantsLittleSprouts: false,
        tutorialDone: true,
        createdAt: ny(days[0]!, 9).toISOString(),
        consents: [],
        lastActiveDay: last,
        welcomedOn: null,
        gentleUntil: null,
      },
      1,
    ),
    'tc.progress.v1': env(
      {
        hatched: true,
        stage,
        xpTotal: 5 + 5 * days.length,
        dew: 1 + days.length,
        awards,
        claimedLevel: 1,
        pendingEvolution: null,
        evolutionHistory: Array.from({ length: stage }, (_, i) => ({ stage: i + 1, at: ny(days[0]!, 9 + i).toISOString(), xp: 0 })),
        sunbeam: {},
        postcards: [],
        history: [],
        deckSeed: 'shell-e2e',
        showedUpDays: days.map(dec),
      },
      3,
    ),
    'tc.habits.v1': env(
      {
        habits: habits.map((h, i) => ({ ...h, schedule: { kind: 'daily' }, steps: [], archived: false, createdAt: ny(days[0]!, 9).toISOString(), order: i })),
        completions,
        stepChecks: {},
        restDays: [],
      },
      1,
    ),
    // (no week card seen yet: before Week in bloom is shown, nothing marks one — a new week's card shows on its first day)
    'tc.memories.v1': env({ notes: [], themes: [], weekCardWeek: null }, 1),
    'tc.seasons.v1': env({ island: true, arrivals: ['2026-winter'], solstices: [], fullMoons: [], trees: [] }, 1),
    'tc.visitors.v1': env({ firstVisits: { snail: first }, greeted: ['snail'] }, 2),
    'tc.moments.v1': env({ celebrated: [], anniversaries: [50, 100, 200, 365] }, 1),
    'tc.disclosure.v1': env({ origin: 'new', unlocked: {}, introduced: {}, ...disclosureState }, 1),
  };
}

/** Seed once per tab (a reload keeps what the app saved), skip the splash, pin the clock, open `path`. */
export async function openSeeded(page: Page, entries: Record<string, string>, now: Date, path = '/') {
  // (b7 morning: that day's morning reveal already shown — these specs are about what appears when)
  entries = { ...entries, 'tc.moments.v1': withMorningShown(entries['tc.moments.v1'], now) };
  await page.addInitScript((entries) => {
    sessionStorage.setItem('tc.splash.seen', '1');
    if (!sessionStorage.getItem('qa.seeded')) {
      localStorage.clear();
      for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v);
      sessionStorage.setItem('qa.seeded', '1');
    }
  }, entries);
  await page.clock.install({ time: now });
  await page.goto(path);
}

/** (b7 morning) A moments record with the morning reveal shown on `now`'s New York day. */
export function withMorningShown(env: string | undefined, now: Date): string {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(now);
  const parsed = JSON.parse(env ?? '{"state":{}}') as { state: Record<string, unknown> };
  return JSON.stringify({ state: { celebrated: [], anniversaries: [], ...parsed.state, morningOn: day }, version: 1 });
}

/** (b7 morning) Mark the morning reveal shown on `now`'s day in the running app's save (before a reload into that day). */
export async function markMorningShown(page: Page, now: Date): Promise<void> {
  const env = await page.evaluate(() => localStorage.getItem('tc.moments.v1'));
  const next = withMorningShown(env ?? undefined, now);
  await page.evaluate((v) => localStorage.setItem('tc.moments.v1', v), next);
}

/** A fresh onboarding through the real screens: one habit (water), the pet named, three tapped breaths, Home. */
export async function onboardFresh(page: Page, pet = 'Mochi') {
  await page.goto('/welcome');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/welcome');
  await skipIntro(page);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Begin' }).click();
  await page.getByLabel('Your name').fill('Sam');
  await page.getByLabel('Your name').press('Enter');
  await page.getByRole('button', { name: /Practice self.care/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'What helps you?' })).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Plant 1 habit' }).click();
  await page.getByLabel('Companion name').fill(pet);
  await page.getByLabel('Companion name').press('Enter');
  for (let i = 0; i < 3; i += 1) {
    await page.getByRole('button', { name: 'Tap instead' }).click();
    await page.waitForTimeout(400);
  }
  await expect(page.getByRole('heading', { name: `Meet ${pet}!` })).toBeVisible({ timeout: 25_000 });
  await page.getByRole('button', { name: 'Let’s grow together' }).click();
  await expect(page).toHaveURL(/\/$/);
}

/** Close whatever card opened by itself (a packing card, a postcard): Escape closes the topmost layer. */
export async function closeCards(page: Page, waitMs = 2500) {
  await page.waitForTimeout(waitMs);
  for (let i = 0; i < 3 && (await page.getByRole('dialog').or(page.getByRole('alertdialog')).count()) > 0; i += 1) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(700);
  }
}

/** Walk a "Show me" spotlight to its end; returns its tips' titles. */
export async function walkSpotlight(page: Page): Promise<string[]> {
  const spot = page.getByRole('dialog');
  await expect(spot).toBeVisible();
  const titles: string[] = [];
  for (let i = 0; i < 6; i += 1) {
    const title = (await spot.getByRole('heading').textContent())?.trim() ?? '';
    titles.push(title);
    const button = spot.getByRole('button', { name: /^(Got it|Next)$/ });
    const last = (await button.textContent())?.trim() === 'Got it';
    await button.click();
    if (last) break;
    await expect(spot.getByRole('heading')).not.toHaveText(title);
  }
  await expect(spot).toHaveCount(0);
  return titles;
}
