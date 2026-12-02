/**
 * Tasks batch, bonus quests on Today: the card opens, a quest marked done is the day's first tiny step (it packs
 * Mallow's bag: close the packing card), it pays once and stays done after a reload; a swap brings in another quest;
 * "Hide bonus quests" hides the card and Settings brings it back.
 */
import { expect, test, type Page } from '@playwright/test';
import { openGarden, saved, tasksGarden, TODAY } from './tasksSeed';

test.use({ timezoneId: 'UTC' });

const shot = (page: Page, name: string) => page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-tasks-${name}.png` });

const HABITS = [
  { id: 'h-water', title: 'Drink water', emoji: '💧', category: 'hydration', done: 0 },
  { id: 'h-keys', title: 'Put my keys in the bowl', emoji: '🔑', category: 'organization', done: 0 },
];

/** Home's Today: the sheet open on phones, the Bonus quests card scrolled into view. */
async function questsCard(page: Page) {
  await expect(page.getByRole('main', { name: 'Home' })).toBeVisible({ timeout: 30_000 });
  const expand = page.getByRole('button', { name: 'Expand today' });
  if (await expand.isVisible().catch(() => false)) await expand.click();
  const head = page.getByRole('button', { name: /^Bonus quests/ });
  await head.scrollIntoViewIfNeeded({ timeout: 20_000 });
  return head;
}

async function closePacking(page: Page) {
  const packing = page.getByRole('dialog', { name: 'Mallow packed a little bag!' });
  await expect(packing).toBeVisible({ timeout: 15_000 });
  await packing.getByRole('button', { name: 'Have a lovely trip' }).click();
  await expect(packing).toHaveCount(0);
}

const questAwards = (page: Page) =>
  page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('tc.progress.v1')!).state as { awards: Record<string, { amount: number }>; xpTotal: number; sunbeam: Record<string, { keys: string[] }>; showedUpDays: string[] };
    return { keys: Object.keys(s.awards).filter((k) => k.startsWith('quest:')), xp: s.xpTotal, sunbeam: s.sunbeam, days: s.showedUpDays };
  });

test('a bonus quest done is a tiny step: it packs the bag, pays once, and stays done', async ({ page }) => {
  await openGarden(page, tasksGarden({ habits: HABITS }));
  const head = await questsCard(page);
  await expect(head).toHaveAttribute('aria-expanded', 'false');
  await expect(head).toContainText('0 of 3 done');
  await head.click();
  const done = page.getByRole('button', { name: /^Mark done: / });
  await expect(done).toHaveCount(3);
  const label = (await done.first().getAttribute('aria-label'))!;
  const text = label.replace('Mark done: ', '');
  const before = await questAwards(page);
  await done.first().click();
  await expect(page.getByRole('button', { name: `Uncheck: ${text}` })).toHaveAttribute('aria-pressed', 'true');
  // the day's first step: Mallow packs a little bag
  await closePacking(page);
  const after = await questAwards(page);
  expect(after.keys).toHaveLength(1);
  expect(after.keys[0]).toMatch(new RegExp(`^quest:${TODAY}:q-[a-z-]+$`));
  expect(after.xp - before.xp).toBe(2);
  expect(after.days).toContain(TODAY);
  expect(after.sunbeam[TODAY]?.keys).toEqual(after.keys);
  const trip = await saved<{ current: { kind: string; dateKey: string } | null }>(page, 'tc.expeditions.v1');
  expect(trip.current).toMatchObject({ kind: 'trip', dateKey: TODAY });
  await shot(page, 'quest-done');

  // a swap brings in another quest (the done one stays)
  const swaps = page.getByRole('button', { name: /^Swap: / });
  await expect(swaps).toHaveCount(2);
  const swapped = ((await swaps.first().getAttribute('aria-label'))!).replace('Swap: ', '');
  await swaps.first().click();
  await expect(page.getByRole('button', { name: `Mark done: ${swapped}` })).toHaveCount(0);
  await expect(page.getByText('You can swap 2 more today.')).toBeVisible();

  // after a reload: still done, still one award, the card remembers being open and the swap
  await page.reload();
  const again = await questsCard(page);
  await expect(again).toHaveAttribute('aria-expanded', 'true');
  await expect(again).toContainText('1 of 3 done');
  await expect(page.getByRole('button', { name: `Uncheck: ${text}` })).toBeVisible();
  await expect(page.getByRole('button', { name: `Mark done: ${swapped}` })).toHaveCount(0);
  expect((await questAwards(page)).keys).toEqual(after.keys);
});

test('"Hide bonus quests" hides the card; the Settings switch brings it back', async ({ page }) => {
  await openGarden(page, tasksGarden({ habits: HABITS, quests: { hidden: false, open: true, day: null, slots: [], swaps: 0 } }));
  await questsCard(page);
  await page.getByRole('button', { name: 'Hide bonus quests' }).click();
  await expect(page.getByRole('button', { name: /^Bonus quests/ })).toHaveCount(0);
  expect((await saved<{ hidden: boolean }>(page, 'tc.quests.v1')).hidden).toBe(true);
  await page.goto('/settings');
  const toggle = page.getByRole('switch', { name: /^Bonus quests/ });
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await page.goto('/');
  await expect(await questsCard(page)).toBeVisible();
});
