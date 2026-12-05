/**
 * b11 looks, through the real app (both projects): the Wardrobe's Looks section chooses the companion's look and the 3D
 * rig wears it (the diagnostics' `look.worn`), and it is saved; Follow the seasons follows the island's season (QA
 * `season=`), and Classic with seasons off; Glow at night shows the night look after dark (`hour=22`) and only then;
 * with the Supporter pack's lock on (`__TC_SUPPORTER__.gate(true)`) the section keeps its pictures, shows the pack's
 * label once, can't be chosen, and the rig wears classic (the pack, `unlock(true)`, brings the choice back); the Design
 * studio's look chips force a look and "As worn" lets go; QA `look=` forces one too. No console errors anywhere.
 */
import { expect, test, type Page } from '@playwright/test';
import { openSeeded, seedEntries } from './islands-seed';

test.use({ timezoneId: 'UTC' });

interface LookDiag {
  worn: string;
  fading: boolean;
  forced: string | null;
  choice: string;
  nightLook: boolean;
  supporter: boolean;
  season: string | null;
  night: number;
}
type W = Window & {
  __THREE_GAME_DIAGNOSTICS__?: { look?: LookDiag };
  __THREE_GAME_TEST_HOOKS__?: { setState: (s: string) => boolean };
  __TC_SUPPORTER__?: { gate: (on: boolean | null) => void; unlock: (on: boolean) => void; state: () => { has: boolean; gate: boolean } };
};

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  return errors;
}

const look = (page: Page) => page.evaluate(() => (window as W).__THREE_GAME_DIAGNOSTICS__?.look ?? null);
const worn = async (page: Page) => (await look(page))?.worn ?? null;
const qa = (page: Page, spec: string) => page.evaluate((s) => (window as W).__THREE_GAME_TEST_HOOKS__!.setState(s), spec);
const savedLook = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('tc.pet.v1') ?? 'null')?.state as { look: string; nightLook: boolean });

async function openWardrobe(page: Page) {
  await openSeeded(page, seedEntries({ days: 12, stage: 2, env: 'env-meadow' }), '/island/wardrobe');
  await expect(page.getByRole('heading', { name: 'Looks', exact: true })).toBeVisible({ timeout: 30_000 });
  await page.waitForFunction(() => !!(window as W).__THREE_GAME_DIAGNOSTICS__?.look, null, { timeout: 30_000 });
  await qa(page, 'wander=off;weather=clear');
}

const section = (page: Page) => page.locator('[data-looks]');
const chip = (page: Page, name: string) => section(page).getByRole('button', { name, exact: true });

test('the Wardrobe chooses each look; the companion wears it at once, and it is saved', async ({ page }) => {
  const errors = watchErrors(page);
  await openWardrobe(page);
  expect(await worn(page)).toBe('classic');
  await expect(chip(page, 'Classic')).toHaveAttribute('aria-pressed', 'true');
  // six choices with pictures, the note, the switch
  for (const name of ['Classic', 'Follow the seasons', 'Spring', 'Summer', 'Autumn', 'Winter']) await expect(chip(page, name).locator('svg').first()).toBeVisible();
  await expect(section(page).getByText('Mallow changes with the island’s season.', { exact: false })).toBeVisible();
  await expect(section(page).getByRole('switch', { name: 'Glow at night' })).toHaveAttribute('aria-checked', 'false');
  // and no Supporter pack label while the lock is off (the default)
  await expect(section(page).getByRole('link', { name: 'Supporter pack' })).toHaveCount(0);

  for (const [name, id] of [
    ['Spring', 'spring'],
    ['Summer', 'summer'],
    ['Autumn', 'autumn'],
    ['Winter', 'winter'],
    ['Classic', 'classic'],
    ['Autumn', 'autumn'],
  ] as const) {
    await chip(page, name).scrollIntoViewIfNeeded();
    await chip(page, name).click();
    await expect(chip(page, name)).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => worn(page), { timeout: 10_000 }).toBe(id);
    expect((await savedLook(page)).look).toBe(id);
  }
  // the cross-fade ends
  await expect.poll(async () => (await look(page))?.fading, { timeout: 5_000 }).toBe(false);

  // kept after a reload
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Looks', exact: true })).toBeVisible({ timeout: 30_000 });
  await page.waitForFunction(() => !!(window as W).__THREE_GAME_DIAGNOSTICS__?.look, null, { timeout: 30_000 });
  await expect(chip(page, 'Autumn')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => worn(page), { timeout: 10_000 }).toBe('autumn');
  expect(errors).toEqual([]);
});

test('Follow the seasons follows the island’s season, and wears classic with seasons off', async ({ page }) => {
  const errors = watchErrors(page);
  await openWardrobe(page);
  await chip(page, 'Follow the seasons').scrollIntoViewIfNeeded();
  await chip(page, 'Follow the seasons').click();
  expect((await savedLook(page)).look).toBe('seasons');
  for (const season of ['spring', 'summer', 'autumn', 'winter'] as const) {
    await qa(page, `season=${season}`);
    await expect.poll(() => worn(page), { timeout: 10_000 }).toBe(season);
  }
  await qa(page, 'season=off');
  await expect.poll(() => worn(page), { timeout: 10_000 }).toBe('classic');
  await expect(section(page).getByText('Seasons on the island are off in Settings', { exact: false })).toBeVisible();
  await qa(page, 'season=auto');
  expect(errors).toEqual([]);
});

test('Glow at night: the night look after dark, the chosen look by day', async ({ page }) => {
  const errors = watchErrors(page);
  await openWardrobe(page);
  await chip(page, 'Spring').scrollIntoViewIfNeeded();
  await chip(page, 'Spring').click();
  // off: night keeps the chosen look
  await qa(page, 'hour=22');
  await expect.poll(async () => (await look(page))?.night ?? 0, { timeout: 15_000 }).toBeGreaterThan(0.55);
  expect(await worn(page)).toBe('spring');
  // on: the night look after dark…
  const glow = section(page).getByRole('switch', { name: 'Glow at night' });
  await glow.scrollIntoViewIfNeeded();
  await glow.click();
  await expect(glow).toHaveAttribute('aria-checked', 'true');
  expect((await savedLook(page)).nightLook).toBe(true);
  await expect.poll(() => worn(page), { timeout: 10_000 }).toBe('night');
  // …and the chosen look again by day
  await qa(page, 'hour=11');
  await expect.poll(() => worn(page), { timeout: 20_000 }).toBe('spring');
  expect(errors).toEqual([]);
});

test('with the Supporter pack’s lock on: the label once, pictures kept, no choosing, the companion in classic', async ({ page }) => {
  const errors = watchErrors(page);
  await openWardrobe(page);
  await chip(page, 'Autumn').scrollIntoViewIfNeeded();
  await chip(page, 'Autumn').click();
  await expect.poll(() => worn(page), { timeout: 10_000 }).toBe('autumn');

  await page.evaluate(() => (window as W).__TC_SUPPORTER__!.gate(true));
  // the rig wears classic without the pack (rules/looks.ts lookNow)
  await expect.poll(() => worn(page), { timeout: 10_000 }).toBe('classic');
  expect((await look(page))?.supporter).toBe(false);
  // one calm label, leading to the pack's page; one plain reason
  await expect(section(page).getByRole('link', { name: 'Supporter pack' })).toHaveCount(1);
  await expect(section(page).getByText('Looks come with the Supporter pack.', { exact: false })).toBeVisible();
  // every picture is still there; Classic shows as worn; a tap chooses nothing
  for (const name of ['Classic', 'Follow the seasons', 'Spring', 'Summer', 'Autumn', 'Winter']) {
    await expect(chip(page, name).locator('svg').first()).toBeVisible();
    await expect(chip(page, name)).toHaveAttribute('aria-disabled', 'true');
  }
  await expect(chip(page, 'Classic')).toHaveAttribute('aria-pressed', 'true');
  // (aria-disabled: still focusable and read out; a tap does nothing)
  await chip(page, 'Winter').click({ force: true });
  await page.waitForTimeout(300);
  expect((await savedLook(page)).look).toBe('autumn');
  expect(await worn(page)).toBe('classic');
  await expect(section(page).getByRole('switch', { name: 'Glow at night' })).toBeDisabled();
  // never a price, a countdown or "limited"
  await expect(section(page)).not.toContainText(/\$|€|£|limited|only today|left/i);

  // the pack brings the choice back
  await page.evaluate(() => (window as W).__TC_SUPPORTER__!.unlock(true));
  await expect.poll(() => worn(page), { timeout: 10_000 }).toBe('autumn');
  await expect(section(page).getByRole('link', { name: 'Supporter pack' })).toHaveCount(0);
  await page.evaluate(() => {
    (window as W).__TC_SUPPORTER__!.unlock(false);
    (window as W).__TC_SUPPORTER__!.gate(null);
  });
  expect(errors).toEqual([]);
});

test('QA look= forces a look, auto lets go; the Design studio’s look chips preview each look', async ({ page }) => {
  const errors = watchErrors(page);
  await openWardrobe(page);
  await qa(page, 'look=winter');
  await expect.poll(() => worn(page), { timeout: 10_000 }).toBe('winter');
  expect((await look(page))?.forced).toBe('winter');
  await qa(page, 'look=auto');
  await expect.poll(() => worn(page), { timeout: 10_000 }).toBe('classic');

  await page.goto('/settings');
  await page.getByRole('link', { name: /^Design studio/ }).click();
  await expect(page).toHaveURL(/\/studio$/);
  await page.waitForFunction(() => !!(window as W).__THREE_GAME_DIAGNOSTICS__?.look, null, { timeout: 30_000 });
  await page.getByRole('radio', { name: 'Accessories' }).click();
  const group = page.getByRole('group', { name: 'Look' });
  await expect(group.getByRole('button', { name: 'As worn' })).toHaveAttribute('aria-pressed', 'true');
  for (const [name, id] of [
    ['Spring', 'spring'],
    ['Summer', 'summer'],
    ['Autumn', 'autumn'],
    ['Winter', 'winter'],
    ['Night', 'night'],
    ['Classic', 'classic'],
  ] as const) {
    await group.getByRole('button', { name, exact: true }).click();
    await expect.poll(() => worn(page), { timeout: 10_000 }).toBe(id);
  }
  await group.getByRole('button', { name: 'Night', exact: true }).click();
  await expect.poll(() => worn(page), { timeout: 10_000 }).toBe('night');
  await group.getByRole('button', { name: 'As worn' }).click();
  await expect.poll(() => worn(page), { timeout: 10_000 }).toBe('classic');
  expect(errors).toEqual([]);
});
