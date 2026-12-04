/**
 * b7 together, "Do it together" (Mallow as a body double), with the clock pinned: from a Today row, Mallow does a small
 * version of the task on the island (checked in the 3D world's diagnostics: the clip and its prop), the sheet closes to
 * a pill in the HUD and comes back, and "We did it" checks the task off (the full version) and puts the props away. A
 * session survives a reload (Mallow picks it up again, with its gentle timer), and "Just the tiny version" checks off
 * the tiny version.
 */
import { expect, test, type Page } from '@playwright/test';
import { closePacking, expandToday, focusEntries, openFocusSeeded, saved, TODAY } from './focus-seed';

test.use({ timezoneId: 'UTC' });

type Together = { want: { clip: string; variant: string; still: boolean } | null; playing: string | null; props: { id: string; tris: number }[]; tris: number; draws: number };
const together = (page: Page) =>
  page.evaluate(() => (window as unknown as { __THREE_GAME_DIAGNOSTICS__?: { together?: Together } }).__THREE_GAME_DIAGNOSTICS__?.together ?? null);
/** What Mallow is doing on the island, in short: its clip and the props out. */
const mimic = async (page: Page) => {
  const t = await together(page);
  return t ? { want: t.want ? `${t.want.clip}/${t.want.variant}` : null, playing: t.playing, props: t.props.map((p) => p.id).join('+') } : null;
};

async function startTogether(page: Page, title: string) {
  await expandToday(page);
  await page.getByRole('button', { name: new RegExp(`^${title} — show options`) }).click();
  await page.getByRole('button', { name: `Do it together: ${title}` }).click();
}

test('from a row: Mallow sips from a dewdrop cup beside you, the sheet closes to a pill, and “We did it” checks it off', async ({ page }) => {
  await openFocusSeeded(page, focusEntries());
  await startTogether(page, 'Drink a glass of water');
  const sheet = page.getByRole('dialog', { name: 'Doing Drink a glass of water together' });
  await expect(sheet).toContainText('Mallow is sipping dew from a little cup.');
  await expect(sheet.getByRole('button', { name: 'No timer, just company' })).toHaveAttribute('aria-pressed', 'true');
  // saved, so leaving the app keeps it
  expect((await saved(page, 'tc.together.v1')).session).toMatchObject({ habitId: 'h-water', day: TODAY, timer: null });
  // Mallow does its small version on the island: the sip clip with its cup (the 3D world's diagnostics)
  await expect.poll(() => mimic(page), { timeout: 20_000 }).toEqual({ want: 'sip/cup', playing: 'mimic-sip', props: 'cup' });
  const t = (await together(page))!;
  expect(t.draws).toBeLessThanOrEqual(3);
  expect(t.tris).toBeLessThanOrEqual(1500);
  // closing keeps it going; the HUD's pill brings it back
  await sheet.getByRole('button', { name: 'Close. Mallow keeps you company' }).click();
  await expect(sheet).toHaveCount(0);
  const pill = page.getByRole('button', { name: 'Doing Drink a glass of water together with Mallow. Open' });
  await expect(pill).toBeVisible();
  await expect.poll(() => mimic(page).then((m) => m?.want)).toBe('sip/cup');
  await pill.click();
  await expect(sheet).toBeVisible();
  // We did it: checked off as the full version; the session ends and the props go
  await sheet.getByRole('button', { name: 'We did it: check off Drink a glass of water' }).click();
  await expect(sheet).toHaveCount(0);
  await closePacking(page);
  expect((await saved(page, 'tc.habits.v1')).completions[`habit:h-water:${TODAY}`]).toMatchObject({ lowEnergy: false });
  expect((await saved(page, 'tc.together.v1')).session).toBeNull();
  await expect(pill).toHaveCount(0);
  await expect.poll(() => mimic(page), { timeout: 10_000 }).toMatchObject({ want: null, props: '' });
});

test('a session survives a reload with its gentle timer; Mallow sweeps again, and the tiny version checks it off', async ({ page }) => {
  await openFocusSeeded(page, focusEntries());
  await startTogether(page, 'Make the bed');
  const sheet = page.getByRole('dialog', { name: 'Doing Make the bed together' });
  await sheet.getByRole('button', { name: 'A 5-minute timer' }).click();
  await expect(sheet.getByRole('timer')).toHaveAccessibleName('5 minutes left');
  await page.reload();
  const pill = page.getByRole('button', { name: /^Doing Make the bed together with Mallow: 5 minutes left/ });
  await expect(pill).toBeVisible({ timeout: 20_000 });
  await expect(pill).toContainText('Together · 5 min');
  // picked up again: the household clip, a twig broom in its hands
  await expect.poll(() => mimic(page), { timeout: 20_000 }).toEqual({ want: 'sweep/broom', playing: 'mimic-sweep', props: 'broom' });
  await pill.click();
  await sheet.getByRole('button', { name: 'Just the tiny version: Straighten the pillow' }).click();
  await expect(sheet).toHaveCount(0);
  await closePacking(page);
  expect((await saved(page, 'tc.habits.v1')).completions[`habit:h-bed:${TODAY}`]).toMatchObject({ lowEnergy: true });
  expect((await saved(page, 'tc.together.v1')).session).toBeNull();
});
