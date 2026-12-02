/**
 * Explore (flavor pass), through the real app on both projects (clock pinned, UTC):
 * - the day's first step packs a bag that names the place on the island it explores;
 * - a trip comes home: its story names where it went, the find card says where the find now sits on the island, and
 *   "Show me where" closes the card, shows the find on the island and asks the island camera to frame its spot;
 * - the Finds page lists it under where it sits, with Show me where.
 */
import { expect, test, type Page } from '@playwright/test';
// (relative imports: the spec runner has no '@/…' alias; both modules are plain rules)
import { findOrder, findWhere, findById } from '../../src/game/rules/finds';
import { tripPlaceById } from '../../src/game/rules/tripPlaces';
import { openIsland } from './island-nav';

test.use({ timezoneId: 'UTC' });

const NOW = new Date('2026-12-03T10:00:00Z');
const TODAY = '2026-12-03';
const SEED = 'explore-e2e';

interface Seed {
  /** A trip home with its story waiting (first week: it opens by itself), at this island place. */
  waiting?: string;
}

/** A garden on this device (Mochi the Budling, three daily habits), written before the app runs, once per test. */
async function seed(page: Page, o: Seed = {}) {
  await page.clock.install({ time: NOW });
  await page.addInitScript(
    ([o, now, today, deckSeed]: [Seed, number, string, string]) => {
      if (sessionStorage.getItem('tc.e2e.seeded')) return;
      sessionStorage.setItem('tc.e2e.seeded', '1');
      sessionStorage.setItem('tc.splash.seen', '1');
      localStorage.clear();
      const put = (k: string, state: unknown, version = 1) => localStorage.setItem(k, JSON.stringify({ state, version }));
      const iso = new Date(now).toISOString();
      const days = ['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02'];
      // everything shown, no introductions (shared contract 1's test override)
      put('tc.disclosure.v1', { all: true });
      put('tc.profile.v1', { onboarded: true, demo: false, displayName: 'Sam', petName: 'Mochi', goals: ['selfcare'], wantsLittleSprouts: false, tutorialDone: true, createdAt: iso, consents: [], lastActiveDay: days.at(-1), welcomedOn: null, gentleUntil: null });
      put('tc.habits.v1', {
        habits: ['Drink a glass of water', 'Read a page', 'Stretch for a minute'].map((title, i) => ({ id: `habit_e2e_${i}`, title, emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'anytime', schedule: { kind: 'daily' }, lowEnergy: 'Just a little', steps: [], createdAt: iso, archived: false, order: i })),
        completions: {},
        stepChecks: {},
        restDays: [],
      });
      put('tc.progress.v1', { hatched: true, stage: 2, xpTotal: 40, dew: 12, awards: {}, claimedLevel: 1, pendingEvolution: null, evolutionHistory: [{ stage: 1, at: iso, xp: 0 }, { stage: 2, at: iso, xp: 0 }], sunbeam: {}, postcards: [], history: [], deckSeed, showedUpDays: days }, 3);
      put('tc.pet.v1', { joy: 3, joyUpdatedAt: now, lastCare: {}, careCount: 0, asleep: false, wokeAt: now, owned: ['env-meadow'], equippedHat: null, environment: 'env-meadow', decor: [] });
      put('tc.memories.v1', { notes: [], themes: [], weekCardWeek: '2026-11-30' });
      put('tc.moments.v1', { celebrated: [], anniversaries: [50, 100, 200, 365] });
      const stories = o.waiting
        ? [{ id: 'trip-2026-12-02-1', kind: 'trip', world: 'env-meadow', place: o.waiting, storyId: 'trip-meadow-kite', postcardId: null, keepsakeId: null, tripNumber: 1, dateKey: '2026-12-02', packedAt: now - 86_400_000, departedAt: now - 86_000_000, departedDay: '2026-12-02', returnedAt: now - 3_600_000, toldAt: null }]
        : [];
      put('tc.expeditions.v1', { current: null, stories, history: [], keepsakes: [], tripsTaken: stories.length, tripsByWorld: stories.length ? { 'env-meadow': 1 } : {}, dreamsDreamt: 0, storiesSeen: [] }, 3);
      void today;
    },
    [o, NOW.getTime(), TODAY, SEED] as [Seed, number, string, string],
  );
}

type Diag = {
  __THREE_GAME_DIAGNOSTICS__?: {
    finds: { count: number; visible: boolean; placed: { id: string; shown: number }[]; focus: { kind: string; id: string; target: { x: number; z: number; r: number } | null } | null };
  };
};
const finds = (page: Page) => page.evaluate(() => (window as unknown as Diag).__THREE_GAME_DIAGNOSTICS__?.finds ?? null);
const saved = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('tc.expeditions.v1') ?? '{"state":{}}').state as { current: { kind: string; place?: string } | null });
const shot = (page: Page, name: string) => page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-explore-${name}.png` });

test('the day’s first step packs a bag that names the place on the island it explores', async ({ page }) => {
  await seed(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Complete Drink a glass of water' }).first().click();
  const packing = page.getByRole('dialog', { name: 'Mochi packed a little bag!' });
  await expect(packing).toBeVisible({ timeout: 15_000 });
  const current = (await saved(page)).current;
  expect(current).toMatchObject({ kind: 'trip' });
  const place = tripPlaceById(current?.place);
  expect(place, 'the bag has a place').toBeTruthy();
  await expect(packing.getByTestId('trip-destination')).toHaveText(`Off ${place!.to}`);
  await shot(page, '01-packing');
  await packing.getByRole('button', { name: 'Have a lovely trip' }).click();
  await expect(packing).toHaveCount(0);
});

test('a trip comes home: the story names the place, the find card says where it went, and Show me where frames it', async ({ page }) => {
  await seed(page, { waiting: 'reeds' });
  await page.goto('/');
  const reeds = tripPlaceById('reeds')!;

  // The first week's story opens by itself, and says where Mochi went.
  const story = page.getByRole('dialog', { name: 'Mochi is home!' });
  await expect(story).toBeVisible({ timeout: 30_000 });
  await expect(story).toContainText(`Back from ${reeds.from}`);
  await expect(story.getByTestId('trip-place')).toHaveText(reeds.label);
  await shot(page, '02-story');
  for (let i = 0; i < 2; i += 1) await story.getByRole('button', { name: 'Next' }).click();
  await story.getByRole('button', { name: 'Thank you, Mochi!' }).click();
  await expect(story).toHaveCount(0);

  // The find card says plainly where the find now sits.
  const id = findOrder(SEED)[0]!;
  const card = page.getByRole('dialog', { name: 'Mochi found something' });
  await expect(card).toBeVisible({ timeout: 30_000 });
  await expect(card).toContainText(findById(id)!.name);
  await expect(card).toContainText(`From ${reeds.from}`);
  await expect(card.getByTestId('find-where')).toHaveText(`It’s ${findWhere(id).where} now.`);
  await shot(page, '03-find-card');
  // (it waits for its card before it shows on the island)
  expect((await finds(page))?.placed.map((f) => f.id) ?? []).not.toContain(id);

  // Show me where: the card closes, the find appears at its spot, and the island camera is asked to frame it.
  await card.getByRole('button', { name: 'Show me where' }).click();
  await expect(card).toHaveCount(0);
  await expect.poll(async () => (await finds(page))?.focus?.id ?? null, { timeout: 10_000 }).toBe(id);
  const f = (await finds(page))!;
  expect(f.focus).toMatchObject({ kind: 'find', id });
  expect(f.focus!.target).toEqual(expect.objectContaining({ r: expect.any(Number) }));
  await expect.poll(async () => (await finds(page))?.placed.find((p) => p.id === id)?.shown ?? 0, { timeout: 10_000 }).toBe(1);
  await shot(page, '04-show-me');
  // the request ends by itself after the camera's hold
  await page.clock.runFor(8_000);
  await expect.poll(async () => (await finds(page))?.focus ?? null).toBeNull();
});

test('the Finds page lists the find under where it sits, with Show me where', async ({ page }) => {
  await seed(page, { waiting: 'toadstools' });
  await page.goto('/');
  const story = page.getByRole('dialog', { name: 'Mochi is home!' });
  await expect(story).toBeVisible({ timeout: 30_000 });
  await story.getByRole('button', { name: 'Close the story' }).click();
  const card = page.getByRole('dialog', { name: 'Mochi found something' });
  await expect(card).toBeVisible({ timeout: 30_000 });
  await card.getByRole('button', { name: 'Close' }).click();
  await expect(card).toHaveCount(0);

  const id = findOrder(SEED)[0]!;
  const name = findById(id)!.name;
  await openIsland(page, 'finds'); // (lead, at merge: the journal's Finds page)
  const pageBody = page.getByTestId('finds-page');
  await expect(pageBody).toBeVisible({ timeout: 30_000 });
  await expect(pageBody).toContainText('1 find');
  const group = pageBody.getByRole('region', { name: findWhere(id).label });
  await group.scrollIntoViewIfNeeded();
  await expect(group).toContainText(name);
  await expect(pageBody).not.toContainText('of 36');
  await shot(page, '05-finds-page');
  await group.getByRole('button', { name: `Show me where the ${name.toLowerCase()} is` }).click();
  await expect.poll(async () => (await finds(page))?.focus?.id ?? null, { timeout: 10_000 }).toBe(id);
  // the detail says where it sits and which trip brought it
  await group.getByRole('button', { name: `${name}, look closer` }).click();
  const detail = page.getByRole('alertdialog', { name });
  await expect(detail).toContainText(`It’s ${findWhere(id).where}.`);
  await expect(detail).toContainText(`Found on the trip ${tripPlaceById('toadstools')!.to}`);
});
