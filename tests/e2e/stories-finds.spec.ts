/**
 * Stories batch, through the real app (both projects):
 * - a cold start straight into a waiting story: its words load in their own chunk and the card opens on the first
 *   page (never blank, never the stand-in);
 * - telling the story brings a daily find, and the "found something" card follows the story;
 * - the Curiosity cabinet in Garden → Keepsakes shows it (with its note and the trip it came from);
 * - a reload (and another visit to Home) never brings the same trip's find twice.
 */
import { expect, test, type Page } from '@playwright/test';
import { openIsland } from './island-nav';

/** Thu 3 Dec 2026, mid-afternoon (the browser's own time zone). */
const NOW = new Date('2026-12-03T15:00:00');

/**
 * A garden on this device with one trip home and waiting to be told: onboarded, tour done, hatched today (so no
 * week card or welcome back). Written before the app's first script, once per test.
 */
async function seedWaitingStory(page: Page) {
  await page.addInitScript(() => {
    // Record whether the story's stand-in ("Unpacking the story…") is ever on screen.
    (window as unknown as { __standIn: boolean }).__standIn = false;
    new MutationObserver(() => {
      if (document.body?.textContent?.includes('Unpacking the story')) (window as unknown as { __standIn: boolean }).__standIn = true;
    }).observe(document, { subtree: true, childList: true, characterData: true });

    if (sessionStorage.getItem('tc.e2e.seeded')) return;
    sessionStorage.setItem('tc.e2e.seeded', '1');
    sessionStorage.setItem('tc.splash.seen', '1');
    localStorage.clear();
    // flavor pass: everything shown, no introductions (shared contract 1's test override)
    localStorage.setItem('tc.disclosure.v1', JSON.stringify({ state: { all: true }, version: 1 }));
    const pad = (n: number) => String(n).padStart(2, '0');
    const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const now = new Date();
    const today = key(now);
    const yesterday = key(new Date(now.getTime() - 86_400_000));
    const at = now.toISOString();
    const put = (k: string, state: unknown, version = 1) => localStorage.setItem(k, JSON.stringify({ state, version }));
    const consent = (k: string) => ({ key: k, granted: true, version: '2026-11-draft-1', at });
    put('tc.profile.v1', {
      onboarded: true,
      demo: false,
      displayName: 'Sam',
      petName: 'Mochi',
      goals: ['selfcare'],
      wantsLittleSprouts: false,
      tutorialDone: true,
      createdAt: at,
      consents: [consent('terms'), consent('privacy')],
      lastActiveDay: today,
      welcomedOn: null,
      gentleUntil: null,
    });
    put('tc.habits.v1', {
      habits: [
        {
          id: 'habit_e2e_water',
          title: 'Drink a glass of water',
          emoji: '💧',
          category: 'hydration',
          size: 'tiny',
          timeOfDay: 'morning',
          schedule: { kind: 'daily' },
          lowEnergy: 'Take one sip',
          steps: [],
          createdAt: at,
          archived: false,
          order: 0,
        },
      ],
      completions: {},
      stepChecks: {},
      restDays: [],
    });
    put(
      'tc.progress.v1',
      {
        hatched: true,
        stage: 1,
        xpTotal: 5,
        dew: 1,
        awards: { 'hatch:first-step': { amount: 5, dew: 1, reason: 'bonus', dateKey: today, at } },
        claimedLevel: 1,
        pendingEvolution: null,
        evolutionHistory: [{ stage: 1, at, xp: 0 }],
        sunbeam: { [today]: { keys: ['hatch:first-step'], claimed: false, goal: 3 } },
        postcards: [],
        history: [],
        deckSeed: 'e2eseed01',
        showedUpDays: [today],
      },
      3,
    );
    put('tc.pet.v1', {
      joy: 3,
      joyUpdatedAt: Date.now(),
      lastCare: {},
      careCount: 0,
      asleep: false,
      wokeAt: Date.now(),
      owned: ['env-meadow'],
      equippedHat: null,
      environment: 'env-meadow',
      decor: [],
    });
    // Yesterday's trip to the meadow came home this morning; its story waits on Home.
    const packed = now.getTime() - 26 * 3_600_000;
    put('tc.expeditions.v1', {
      current: null,
      stories: [
        {
          id: `trip-${yesterday}-1`,
          kind: 'trip',
          world: 'env-meadow',
          storyId: 'trip-meadow-kite',
          postcardId: null,
          keepsakeId: null,
          tripNumber: 1,
          dateKey: yesterday,
          packedAt: packed,
          departedAt: packed + 600_000,
          departedDay: yesterday,
          returnedAt: now.getTime() - 3_600_000,
          toldAt: null,
        },
      ],
      history: [],
      keepsakes: [],
      tripsTaken: 1,
      tripsByWorld: { 'env-meadow': 1 },
      dreamsDreamt: 0,
      storiesSeen: [],
    });
  });
}

const savedFinds = (page: Page) =>
  page.evaluate(() => {
    const raw = localStorage.getItem('tc.finds.v1');
    const s = raw ? (JSON.parse(raw).state as { found: { id: string; expeditionId: string }[]; unseen: string[] }) : null;
    return { found: s?.found.length ?? 0, unseen: s?.unseen.length ?? 0, trips: s?.found.map((f) => f.expeditionId) ?? [] };
  });

test('a cold start opens straight into the waiting story; telling it brings a find, kept once in the cabinet', async ({ page }) => {
  await page.clock.install({ time: NOW });
  await seedWaitingStory(page);
  await page.goto('/');

  // The story text isn't in the first load: on a production build it is never modulepreloaded.
  const preloads = await page.evaluate(() => [...document.querySelectorAll('link[rel="modulepreload"]')].map((l) => l.getAttribute('href') ?? ''));
  expect(preloads.filter((h) => /expeditionStoryText|FindCard|finds-/.test(h))).toEqual([]);

  // Cold start → the story opens on its first page, with its words.
  const story = page.getByRole('dialog', { name: 'Mochi is home!' });
  await expect(story).toBeVisible({ timeout: 30_000 });
  await expect(story).toContainText('The kite in the tree');
  await expect(story).toContainText('A kite was caught in the old tree, flapping hello.');
  await story.getByRole('button', { name: 'Next' }).click();
  await expect(story).toContainText('A bird and I wiggled it free, one string at a time.');
  await story.getByRole('button', { name: 'Next' }).click();
  await expect(story).toContainText('Then we flew it together. It waved at every cloud.');
  await story.getByRole('button', { name: 'Thank you, Mochi!' }).click();
  await expect(story).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { __standIn: boolean }).__standIn)).toBe(false);

  // The find card follows the story, once things are calm.
  const card = page.getByRole('dialog', { name: 'Mochi found something' });
  await expect(card).toBeVisible({ timeout: 30_000 });
  const name = ((await card.locator('h3').textContent()) ?? '').trim();
  expect(name.length).toBeGreaterThan(2);
  // explore: it says where the find went on the island
  await expect(card.getByTestId('find-where')).toHaveText(/^It’s (by|on|in|under|at) .+ now\.$/);
  expect(await savedFinds(page)).toMatchObject({ found: 1, unseen: 1 });
  await card.getByRole('button', { name: 'Close' }).click();
  await expect(card).toHaveCount(0);
  const first = await savedFinds(page);
  expect(first).toMatchObject({ found: 1, unseen: 0 });

  // The journal's Finds page shows it, with its note and the trip it came from (journal: openIsland; explore: the page
  // lists only what you have; the page template carries the "Finds" title, the cabinet mounts with heading={false}).
  await openIsland(page, 'finds');
  await expect(page.getByRole('heading', { name: 'Finds', exact: true })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('1 find on the island')).toHaveCount(1);
  const tile = page.getByRole('button', { name: `${name}, look closer` });
  await tile.scrollIntoViewIfNeeded();
  await expect(tile).toBeVisible();
  await tile.click();
  const detail = page.getByRole('alertdialog', { name });
  await expect(detail).toContainText('Found on the trip to the Sunny meadow');
  await detail.getByRole('button', { name: 'Back to finds' }).click();
  // (b4 r2 home: after the page.goto above, the pinned clock's performance.now() runs ~10 s ahead of the new page's frame
  // times, so the dialog's exit animation waits ~10 s before it plays — on the base build too, measured 10.6–11.4 s; under
  // load that crossed the default 15 s)
  await expect(detail).toHaveCount(0, { timeout: 30_000 });

  // A reload never brings that trip's find again, on Garden or back on Home.
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Finds', exact: true })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('1 find on the island')).toHaveCount(1);
  await page.goto('/');
  await page.clock.runFor(8_000);
  await expect(page.getByRole('dialog', { name: /found something/ })).toHaveCount(0);
  expect(await savedFinds(page)).toEqual(first);
});
