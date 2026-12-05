/**
 * Island decor through the real app (both projects): buying a piece in Garden → Wardrobe → Island spends its price
 * once and stands it on the island (the world's diagnostics), taking it off brings the slot's default back, the
 * Dewdrop balance follows every step, a completed postcard set offers its frame free, the Garden camera frames the
 * slot you chose, and everything you placed is still there after a reload.
 */
import { expect, test, type Page } from '@playwright/test';
import { openIsland } from './island-nav';

interface QaWindow extends Window {
  __THREE_GAME_DIAGNOSTICS__?: { decor?: { placed: string[]; shown: string[]; focus: string | null } };
}

const MEADOW = ['pc-acorn', 'pc-snail', 'pc-clover', 'pc-mushroom', 'pc-leaf', 'pc-bee', 'pc-ladybug', 'pc-meadow-butterfly', 'pc-meadow-strawberry', 'pc-meadow-sunflower'];

/** A garden that already lives on this device: a Blossom with 250 Dewdrops and the whole Meadow finds set. */
async function seedGarden(page: Page) {
  await page.addInitScript((meadow: string[]) => {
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
      {
        hatched: true,
        stage: 3,
        xpTotal: 5,
        dew: 250,
        awards: { 'hatch:first-step': { amount: 5, dew: 1, reason: 'bonus', dateKey: today, at } },
        claimedLevel: 1,
        pendingEvolution: null,
        evolutionHistory: [{ stage: 1, at, xp: 0 }],
        sunbeam: {},
        postcards: meadow.map((id) => ({ id, at, dateKey: today })),
        history: [],
        deckSeed: 'e2eseed01',
        showedUpDays: [today],
      },
      3,
    );
    // a garden saved before island decor (pet v1): its always-on lanterns are now the free glass lantern
    put('tc.pet.v1', { joy: 3, joyUpdatedAt: Date.now(), lastCare: {}, careCount: 0, asleep: false, wokeAt: Date.now(), owned: ['env-meadow', 'decor-lanterns'], equippedHat: null, environment: 'env-meadow', decor: ['decor-lanterns'] });
  }, MEADOW);
}

const decor = (page: Page) => page.evaluate(() => (window as QaWindow).__THREE_GAME_DIAGNOSTICS__?.decor ?? { placed: [], shown: [], focus: null });
const shown = async (page: Page) => (await decor(page)).shown;

async function dew(page: Page): Promise<number> {
  const label = (await page.locator('#tc-dew-target').getAttribute('aria-label')) ?? '';
  return Number(label.match(/(\d+) Dewdrops/)?.[1] ?? Number.NaN);
}

async function openShelf(page: Page) {
  // (journal track: the Garden is the Island screen; decor is in its Wardrobe, under "Island pieces")
  await openIsland(page, 'wardrobe');
  await page.waitForFunction(() => !!(window as QaWindow).__THREE_GAME_DIAGNOSTICS__?.decor, null, { timeout: 30_000 });
  await page.getByRole('heading', { name: 'Island pieces', exact: true }).scrollIntoViewIfNeeded();
}

test('island decor: buy and place, take off, a free frame for a finished set, and it all stays after a reload', async ({ page }) => {
  // (a Tuesday morning in winter; nothing about decor depends on the day, the seed's "today" follows this clock)
  await page.clock.install({ time: new Date('2026-12-01T10:00:00') });
  await seedGarden(page);
  await openShelf(page);
  // a v1 garden loads with nothing placed: the classic bench, the glass lantern and the cream cottage
  expect(await shown(page)).toEqual(expect.arrayContaining(['bench-classic', 'lantern-classic', 'paint-classic']));
  expect(await dew(page)).toBe(250);

  // buy the swing seat: charged once, placed at once, and the camera frames the bench
  await page.getByRole('button', { name: /^Swing seat/ }).click();
  const dialog = page.getByRole('alertdialog', { name: 'Swing seat' });
  await expect(dialog).toContainText('You have 250 Dewdrops');
  await dialog.getByRole('button', { name: /Buy for 180/ }).click();
  await expect(dialog).toHaveCount(0);
  await expect.poll(() => shown(page)).toContain('bench-swing');
  await expect(page.getByRole('button', { name: /^Swing seat/ })).toHaveAttribute('aria-pressed', 'true');
  expect(await dew(page)).toBe(70);
  await expect.poll(async () => (await decor(page)).focus).toBe('bench');

  // take it off: the garden bench is back, nothing is charged; put it back for free
  await page.getByRole('button', { name: /^Swing seat/ }).click();
  await expect.poll(() => shown(page)).toContain('bench-classic');
  expect(await shown(page)).not.toContain('bench-swing');
  await page.getByRole('button', { name: /^Swing seat/ }).click();
  await expect.poll(() => shown(page)).toContain('bench-swing');
  expect(await dew(page)).toBe(70);

  // something too dear says how many more it needs, and never charges
  await page.getByRole('button', { name: /^Painted bench/ }).click();
  const painted = page.getByRole('alertdialog', { name: 'Painted bench' });
  await expect(painted.getByRole('button', { name: /Need 60 more/ })).toBeDisabled();
  await painted.getByRole('button', { name: 'Maybe later' }).click();
  await expect(painted).toHaveCount(0);
  expect(await dew(page)).toBe(70);
  expect(await shown(page)).toContain('bench-swing');

  // the finished Meadow finds set: its frame is free and hangs on the cottage
  const frame = page.getByRole('button', { name: /^Meadow finds, framed/ });
  await expect(frame).toContainText('Free');
  await frame.click();
  await expect.poll(() => shown(page)).toContain('frame-meadow');
  await expect(frame).toHaveAttribute('aria-pressed', 'true');
  expect(await dew(page)).toBe(70);
  // (journal track, hidden until earned: an unfinished set's frame isn't on the shelf yet)
  await expect(page.getByRole('button', { name: /^Pond friends, framed/ })).toHaveCount(0);

  // a reload keeps everything placed and everything bought
  await page.reload();
  await openShelf(page);
  await expect.poll(() => shown(page)).toEqual(expect.arrayContaining(['bench-swing', 'frame-meadow', 'lantern-classic']));
  await expect(page.getByRole('button', { name: /^Swing seat/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: /^Meadow finds, framed/ })).toHaveAttribute('aria-pressed', 'true');
  expect(await dew(page)).toBe(70);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('tc.pet.v1')!) as { version: number; state: { decor: string[]; owned: string[] } });
  // (decor moved the pet store to v2; the care batch's snacks to v3; b11's look and room to v4: the decor itself is unchanged)
  expect(saved.version).toBe(4);
  expect(saved.state.decor.sort()).toEqual(['bench-swing', 'frame-meadow']);
  expect(saved.state.owned).toEqual(expect.arrayContaining(['bench-swing', 'frame-meadow']));
});
