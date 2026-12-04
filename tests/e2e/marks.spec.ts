/**
 * b7 marks: every tiny step leaves a permanent mark on the island; the monthly recap card plays the month back (its
 * marks appear day by day while the camera drifts, the day counter in plain words) and makes a postcard of it; the
 * Island journal does the same for any past month. Seeded saves, pinned clock (UTC).
 */
import { expect, test, type Page } from '@playwright/test';
import { arcEntries, daysEnding, openArc } from './arcSeed';
import { openIsland } from './island-nav';

test.use({ timezoneId: 'UTC' });

// Tuesday 1 December 2026, the first open of the month: the last visit was 30 November
const DEC1 = new Date('2026-12-01T10:00:00Z');

/** A garden whose three habits (a walk, water, reading: pebbles, petals, mushrooms) were done most days of November. */
function markedNovember(recapSeen = false): Record<string, string> {
  // (26 days showed up: a Budling with no evolution waiting, which would hold the recap back)
  const base = arcEntries({ days: 26, lastDay: '2026-11-30', stage: 2, lastActiveDay: '2026-11-30', weekCardWeek: '2026-11-30' });
  const habits = [
    { id: 'h-walk', title: 'Morning walk', emoji: '🚶', category: 'movement' },
    { id: 'h-water', title: 'Drink a glass of water', emoji: '💧', category: 'hydration' },
    { id: 'h-read', title: 'Read a page', emoji: '📖', category: 'learning' },
  ];
  const completions: Record<string, unknown> = {};
  habits.forEach((h, j) => {
    daysEnding(30, '2026-11-30').forEach((d, i) => {
      if ((i + j) % 4 === 3) return;
      const key = `habit:${h.id}:${d}`;
      completions[key] = { key, habitId: h.id, dateKey: d, at: `${d}T12:00:00.000Z`, xp: 5, lowEnergy: false };
    });
  });
  base['tc.habits.v1'] = JSON.stringify({
    state: {
      habits: habits.map((h, i) => ({ ...h, size: 'small', timeOfDay: 'anytime', schedule: { kind: 'daily' }, steps: [], archived: false, createdAt: '2026-10-25T09:00:00.000Z', order: i })),
      completions,
      stepChecks: {},
      restDays: [],
    },
    version: 1,
  });
  // (the plants took root long ago, so no rooted card opens over the test)
  base['tc.islands.v1'] = JSON.stringify({ state: { islets: [], plants: habits.map((h, spot) => ({ habitId: h.id, name: h.title, species: 'shrub', spot, rootedOn: '2026-11-05', bloomedOn: '2026-11-20' })) }, version: 1 });
  if (recapSeen) {
    const m = JSON.parse(base['tc.memories.v1']!) as { state: Record<string, unknown> };
    m.state.recapMonth = '2026-11';
    base['tc.memories.v1'] = JSON.stringify(m);
  }
  return base;
}

type MarksDiag = {
  count: number;
  triangles: number;
  drawCalls: number;
  day: number | null;
  timelapse: { month: string | null; shown: string | null; framing: boolean; camera: { on: boolean; az: number } | null };
  marks: { level: number }[];
};
const marks = (page: Page) => page.evaluate(() => (window as unknown as { __THREE_GAME_DIAGNOSTICS__: { marks: unknown } }).__THREE_GAME_DIAGNOSTICS__.marks) as Promise<MarksDiag>;
const postcardMade = (page: Page) => page.evaluate(() => (window as unknown as { __TC_POSTCARD__?: { size: number; type: string; island: boolean } }).__TC_POSTCARD__ ?? null);

/** The postcard image on screen: its size in pixels. */
const postcardPixels = (page: Page) =>
  page.locator('[data-testid="timelapse-postcard"] img').evaluate(async (img: HTMLImageElement) => {
    await img.decode();
    return [img.naturalWidth, img.naturalHeight];
  });

/** Share or save it: a download where this browser can't share files (headless Chromium). */
async function saveIt(page: Page) {
  const button = page.getByTestId('timelapse-postcard').getByRole('button', { name: /^(Save|Share)$/ });
  if ((await button.textContent()) !== 'Save') return null;
  const [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
  await expect(page.getByTestId('timelapse-share-status')).toHaveText('Saved to your device.');
  return download;
}

test('a month of steps: the recap plays it back on the island, then makes its postcard', async ({ page }) => {
  await openArc(page, markedNovember(), DEC1);
  const card = page.getByRole('alertdialog', { name: 'Your November on the island' });
  await expect(card).toBeVisible({ timeout: 30_000 });
  // every step's mark is on the island, in one draw, within its budget
  const rest = await marks(page);
  expect(rest.count).toBeGreaterThan(20);
  expect(rest.triangles).toBe(rest.count * 2);
  expect(rest.triangles).toBeLessThanOrEqual(1000);
  expect(rest.marks.every((m) => m.level > 0)).toBe(true);

  await card.getByRole('button', { name: 'Play your month' }).click();
  const layer = page.getByRole('dialog', { name: 'Your November on the island' });
  await expect(layer).toBeVisible();
  // the camera frames the whole island; the island goes back to before the 1st, then fills day by day
  await expect.poll(async () => (await marks(page)).timelapse.framing, { timeout: 5000 }).toBe(true);
  const early = await marks(page);
  expect(early.day).not.toBeNull();
  await expect.poll(async () => (await marks(page)).timelapse.shown ?? '', { timeout: 6000 }).toMatch(/^2026-11-(0[4-9]|1\d)$/);
  const mid = await marks(page);
  expect(mid.day!).toBeGreaterThan(early.day!);
  expect(mid.marks.filter((m) => m.level > 0).length).toBeLessThan(rest.count + 1);
  // the nav stepped aside while it plays
  await expect(page.getByRole('navigation', { name: 'Main' })).toHaveClass(/opacity-0/);
  // the end: the last day, in plain words, and the month's line
  await expect(page.getByTestId('timelapse-end')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('timelapse-day')).toHaveText('30 November');
  await expect(page.getByTestId('timelapse-end')).toContainText('That was November.');
  const end = await marks(page);
  expect(end.marks.every((m) => m.level > 0)).toBe(true);

  // the postcard: a 1080 × 1350 JPEG under 1.5 MB with the island in it, shown before anything leaves the device
  await page.getByRole('button', { name: 'Make a postcard' }).click();
  await expect(page.getByTestId('timelapse-postcard')).toBeVisible({ timeout: 15_000 });
  const made = await postcardMade(page);
  expect(made).toMatchObject({ type: 'image/jpeg', island: true });
  expect(made!.size).toBeGreaterThan(40_000);
  expect(made!.size).toBeLessThan(1_500_000);
  expect(await postcardPixels(page)).toEqual([1080, 1350]);
  const download = await saveIt(page);
  if (download) expect(download.suggestedFilename()).toBe('tiny-coach-november-2026.jpg');

  // Done puts everything back: every mark, the camera, the nav
  await page.getByTestId('timelapse-postcard').getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByTestId('timelapse-end').getByRole('button', { name: 'Done', exact: true }).click();
  await expect(layer).toHaveCount(0, { timeout: 5000 });
  const after = await marks(page);
  expect(after.timelapse).toMatchObject({ month: null, framing: false });
  expect(after.day).toBeNull();
  await expect(page.getByRole('navigation', { name: 'Main' })).not.toHaveClass(/opacity-0/);
});

test('the Island journal plays any past month, and makes its postcard at once', async ({ page }) => {
  await openArc(page, markedNovember(true), new Date('2026-12-03T10:00:00Z'));
  await openIsland(page, 'journal');
  const months = page.getByTestId('journal-months');
  await expect(months).toBeVisible({ timeout: 15_000 });
  await expect(months).toContainText('Your month on the island');
  await expect(months).toContainText('November');
  // the month still going isn't offered
  await expect(months).not.toContainText('December');
  await months.getByRole('button', { name: 'Make a postcard of November' }).click();
  await expect(page.getByTestId('timelapse-postcard')).toBeVisible({ timeout: 20_000 });
  expect(await postcardMade(page)).toMatchObject({ type: 'image/jpeg', island: true });
  // the Island screen's own panel stepped aside for it
  await expect(page.getByRole('region', { name: 'Island menu' })).toBeHidden();
  await page.getByTestId('timelapse-postcard').getByRole('button', { name: 'Done', exact: true }).click();
  await expect(page.getByTestId('timelapse')).toHaveCount(0, { timeout: 5000 });
  await expect(page.getByRole('region', { name: 'Island menu' })).toBeVisible();
  // Play from the journal, and Escape leaves at once
  await months.getByRole('button', { name: 'Play November' }).click();
  await expect.poll(async () => (await marks(page)).timelapse.framing, { timeout: 5000 }).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('timelapse')).toHaveCount(0, { timeout: 5000 });
  expect((await marks(page)).timelapse).toMatchObject({ month: null, framing: false });
});

test('reduced motion: a few still frames that fade into each other, and no camera drift', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openArc(page, markedNovember(true), new Date('2026-12-03T10:00:00Z'));
  await expect(page.getByText('· Budling').first()).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => (window as unknown as { __TC_MOMENTS__: { recap: (m?: string) => void } }).__TC_MOMENTS__.recap('2026-11'));
  await page.getByRole('alertdialog', { name: 'Your November on the island' }).getByRole('button', { name: 'Play your month' }).click();
  await expect.poll(async () => (await marks(page)).timelapse.framing, { timeout: 5000 }).toBe(true);
  const seen = new Set<string>();
  const azs: number[] = [];
  const t0 = Date.now();
  while (Date.now() - t0 < 12_000 && !(await page.getByTestId('timelapse-end').isVisible())) {
    const d = await marks(page);
    if (d.timelapse.shown) seen.add(d.timelapse.shown);
    if (d.timelapse.camera) azs.push(d.timelapse.camera.az);
    await page.waitForTimeout(150);
  }
  await expect(page.getByTestId('timelapse-end')).toBeVisible({ timeout: 10_000 });
  // still frames: a handful of days, never the whole month day by day; the camera never turns
  expect(seen.size).toBeGreaterThanOrEqual(2);
  expect(seen.size).toBeLessThanOrEqual(4);
  expect(seen.has('2026-11-30')).toBe(true);
  expect(azs.every((a) => a === 0)).toBe(true);
});
