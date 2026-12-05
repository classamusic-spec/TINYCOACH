/**
 * b11 collection through the real app (both projects): the Supporter pack's six hats are worn from Island → Wardrobe
 * (on the companion in 3D, and off again); a whole decor set is placed from the Island shelf's Sets row with one tap
 * and taken off with the next (the world's diagnostics show all four, then the free defaults again), and it stays
 * after a reload; each island theme is chosen in Places (its own dressing on the island) and the meadow chosen back.
 * While the lock is off everyone has the pack's extras: nothing is bought, no Dewdrops move. No console errors.
 */
import { expect, test, type Page } from '@playwright/test';
import { openIsland } from './island-nav';

interface QaWindow extends Window {
  __THREE_GAME_DIAGNOSTICS__?: { decor?: { shown: string[] }; triList?: () => { name: string; tris: number }[] };
}

const HATS: [string, RegExp][] = [
  ['hat-strawberry', /^Strawberry beanie/],
  ['hat-moth', /^Lantern-moth clip/],
  ['hat-snail', /^Snail-shell cap/],
  ['hat-cloud', /^Cloud-puff beret/],
  ['hat-sprout', /^Sprout-pot hat/],
  ['hat-captain', /^Star-map captain’s hat/],
];

/** A garden that already lives on this device: a Blossom with 120 Dewdrops, on the meadow. */
async function seedGarden(page: Page) {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('tc.e2e.seeded')) return;
    sessionStorage.setItem('tc.e2e.seeded', '1');
    sessionStorage.setItem('tc.splash.seen', '1');
    localStorage.clear();
    const pad = (n: number) => String(n).padStart(2, '0');
    const now = new Date();
    const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const at = now.toISOString();
    const put = (k: string, state: unknown, version = 1) => localStorage.setItem(k, JSON.stringify({ state, version }));
    const consent = (k: string) => ({ key: k, granted: true, version: '2026-11-draft-1', at });
    put('tc.profile.v1', { onboarded: true, demo: false, displayName: 'Sam', petName: 'Mochi', goals: ['selfcare'], wantsLittleSprouts: false, tutorialDone: true, createdAt: at, consents: [consent('terms'), consent('privacy')], lastActiveDay: today, welcomedOn: null, gentleUntil: null });
    put('tc.habits.v1', { habits: [], completions: {}, stepChecks: {}, restDays: [] });
    put(
      'tc.progress.v1',
      { hatched: true, stage: 3, xpTotal: 5, dew: 120, awards: {}, claimedLevel: 1, pendingEvolution: null, evolutionHistory: [{ stage: 1, at, xp: 0 }], sunbeam: {}, postcards: [], history: [], deckSeed: 'e2eseed02', showedUpDays: [today] },
      3,
    );
    put('tc.pet.v1', { joy: 3, joyUpdatedAt: Date.now(), lastCare: {}, careCount: 0, asleep: false, wokeAt: Date.now(), owned: ['env-meadow'], equippedHat: null, environment: 'env-meadow', decor: [] }, 4);
  });
}

const pet = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('tc.pet.v1')!) as { state: { equippedHat: string | null; environment: string; decor: string[]; owned: string[] } }).state);
const dew = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('tc.progress.v1')!) as { state: { dew: number } }).state.dew);
const shown = (page: Page) => page.evaluate(() => (window as QaWindow).__THREE_GAME_DIAGNOSTICS__?.decor?.shown ?? []);
const drawn = (page: Page) => page.evaluate(() => ((window as QaWindow).__THREE_GAME_DIAGNOSTICS__?.triList?.() ?? []).map((r) => r.name));
const world = (page: Page) => page.waitForFunction(() => !!(window as QaWindow).__THREE_GAME_DIAGNOSTICS__?.decor, null, { timeout: 30_000 });

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

test('wears each Supporter pack hat from the Wardrobe, on the companion, and takes it off', async ({ page }) => {
  const errors = watchErrors(page);
  await page.clock.install({ time: new Date('2026-12-01T10:00:00') });
  await seedGarden(page);
  await openIsland(page, 'wardrobe');
  await world(page);
  for (const [id, name] of HATS) {
    const card = page.getByRole('button', { name });
    await card.scrollIntoViewIfNeeded();
    await card.click();
    await expect(card).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => (await pet(page)).equippedHat).toBe(id);
    // the hat itself is drawn on the companion (its group carries its id)
    await expect.poll(async () => (await drawn(page)).some((n) => n.includes(id)), { timeout: 10_000 }).toBe(true);
    // no buying dialog, nothing spent, nothing granted (the pack's hats are the pack's)
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  }
  const last = page.getByRole('button', { name: HATS.at(-1)![1] });
  await last.click();
  await expect(last).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(async () => (await pet(page)).equippedHat).toBeNull();
  expect(await dew(page)).toBe(120);
  // pack hats are never granted by wearing them (only the world of a form already reached is kept: b11 merge, the pack's
  // once-per-device keep pass gives this Blossom save its Honey bloom garden)
  expect((await pet(page)).owned.sort()).toEqual(['env-blossom', 'env-meadow']);
  expect(errors).toEqual([]);
});

test('places a whole decor set with one tap from the Sets row, takes it off with the next, and keeps it after a reload', async ({ page }) => {
  const errors = watchErrors(page);
  await page.clock.install({ time: new Date('2026-12-01T10:00:00') });
  await seedGarden(page);
  await openIsland(page, 'wardrobe');
  await world(page);
  await page.getByRole('heading', { name: 'Sets', exact: true }).scrollIntoViewIfNeeded();
  expect(await shown(page)).toEqual(expect.arrayContaining(['bench-classic', 'lantern-classic', 'paint-classic']));

  const seaside = ['bench-driftwood', 'lantern-buoy', 'bed-shell', 'paint-seaside'];
  await page.getByRole('button', { name: 'Place the whole set: Seaside set' }).click();
  await expect.poll(() => shown(page)).toEqual(expect.arrayContaining(seaside));
  await expect(page.getByRole('button', { name: 'Take the whole set off: Seaside set' })).toBeVisible();
  // each piece's own card says it is out
  await expect(page.getByRole('button', { name: /^Driftwood bench/ })).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'Take the whole set off: Seaside set' }).click();
  await expect.poll(() => shown(page)).toEqual(expect.arrayContaining(['bench-classic', 'lantern-classic', 'paint-classic']));
  for (const id of seaside) expect(await shown(page)).not.toContain(id);

  // the other set stays out after a reload; nothing was bought or granted
  const mushroom = ['bench-toadstool', 'lantern-glowcap', 'bed-moss', 'paint-toadstool'];
  await page.getByRole('button', { name: 'Place the whole set: Mushroom set' }).click();
  await expect.poll(() => shown(page)).toEqual(expect.arrayContaining(mushroom));
  await page.reload();
  await openIsland(page, 'wardrobe');
  await world(page);
  await expect.poll(() => shown(page)).toEqual(expect.arrayContaining(mushroom));
  await page.getByRole('heading', { name: 'Sets', exact: true }).scrollIntoViewIfNeeded();
  await expect(page.getByRole('button', { name: 'Take the whole set off: Mushroom set' })).toBeVisible();
  expect((await pet(page)).decor.sort()).toEqual([...mushroom].sort());
  // pack pieces are never granted by placing them (the Blossom save's kept world aside: see above)
  expect((await pet(page)).owned.sort()).toEqual(['env-blossom', 'env-meadow']);
  expect(await dew(page)).toBe(120);
  expect(errors).toEqual([]);
});

test('chooses each island theme in Places, with its own dressing on the island, and the meadow again', async ({ page }) => {
  const errors = watchErrors(page);
  await page.clock.install({ time: new Date('2026-12-01T10:00:00') });
  await seedGarden(page);
  await openIsland(page, 'places');
  await world(page);
  for (const [env, name, piece] of [
    ['env-cherry', /^Cherry hillside/, 'env-cherry/petal-drifts-layer/petal-drifts'],
    ['env-cove', /^Lantern cove/, 'env-cove/sand-layer/sand'],
  ] as const) {
    const card = page.getByRole('button', { name });
    await card.scrollIntoViewIfNeeded();
    await card.click();
    await expect(card).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => (await pet(page)).environment).toBe(env);
    await expect.poll(async () => (await drawn(page)).includes(piece), { timeout: 10_000 }).toBe(true);
    // the cottage (Mallow's house) stands in both
    expect(await shown(page)).toContain('paint-classic');
  }
  const meadow = page.getByRole('button', { name: /^Sunny meadow/ });
  await meadow.click();
  await expect.poll(async () => (await pet(page)).environment).toBe('env-meadow');
  await expect.poll(async () => (await drawn(page)).some((n) => n.startsWith('env-cherry') || n.startsWith('env-cove'))).toBe(false);
  expect(await dew(page)).toBe(120);
  expect(errors).toEqual([]);
});
