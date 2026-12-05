/**
 * b10 (Mallow's house), track "app", in the real app (mobile 390×664 and desktop 1280×800):
 * - The first tuck-in asks "Where should Mallow sleep?" with two drawn choices; Inside is saved and the tuck-in goes
 *   ahead: the 3D input's `sleepInside` (diagnostics) is true while Mallow sleeps, false once it wakes. The next tuck-in
 *   asks nothing. Settings → Time switches it back to outside. "Not now" keeps outside and never asks again.
 * - While Mallow is inside (`useStage.inside`, which the world publishes), the "inside" cue shows in Home's HUD with a
 *   Knock button that emits `house:knock`, clear of the camera's free band and of Mallow on the short phone; asleep
 *   inside it says so, and the knock gets a sleepy answer; on a visit a care tap shows "Mallow is inside. Knock to call
 *   it out." instead of acting, and its Knock gets "Coming…". The Island screen shows the cue too.
 * - No console errors.
 *
 * Forcing `inside`: the world track adds QA `house=in` and a `house` block to the diagnostics. When the world has them
 * (after the merge) the spec asks the world to go in and waits for it to publish `inside`; without them (this branch)
 * it sets the stage store directly, as the world would.
 */
import { expect, test, type Page } from '@playwright/test';
import { openSeeded, seedEntries } from './islands-seed';
import { answerSleepPlace, care, openCare } from './helpers';

test.use({ timezoneId: 'UTC' });

type Diag = { sleepInside: boolean; house?: unknown; petBox: () => { left: number; right: number; top: number; bottom: number; band: { top: number; bottom: number } | null } };
type W = Window & { __THREE_GAME_DIAGNOSTICS__?: Diag; __THREE_GAME_TEST_HOOKS__?: { setState: (s: string) => boolean }; __houseKnocks?: boolean[] };

/** Console errors and page errors, for the whole test. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  return errors;
}

/** A garden 12 days old, awake at 10:00, with where Mallow sleeps chosen or not (and the morning's news seen). */
function garden(sleepPlace?: 'outside' | 'inside'): Record<string, string> {
  const e = seedEntries({ days: 12, stage: 3, env: 'env-meadow' });
  e['tc.visitors.v1'] = JSON.stringify({ state: { firstVisits: { snail: '2026-11-25' }, greeted: ['snail'] }, version: 2 });
  e['tc.energy.v1'] = JSON.stringify({ state: { days: {}, asked: '2026-12-03', since: '2026-11-20', offered: null }, version: 1 });
  if (sleepPlace) e['tc.settings.v1'] = JSON.stringify({ state: { sleepPlace }, version: 4 });
  return e;
}

async function worldReady(page: Page) {
  await page.waitForFunction(() => !!(window as W).__THREE_GAME_DIAGNOSTICS__, null, { timeout: 30_000 });
}
const sleepInside = (page: Page) => page.evaluate(() => (window as W).__THREE_GAME_DIAGNOSTICS__!.sleepInside);
const savedPlace = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('tc.settings.v1') ?? '{}')?.state?.sleepPlace ?? null);
const card = (page: Page) => page.getByRole('alertdialog', { name: 'Where should Mallow sleep?' });

/** Tap Tuck in through the real buttons (phones: the fan), without answering anything. */
async function tapTuckIn(page: Page) {
  await openCare(page);
  await page.getByRole('button', { name: 'Tuck in Mallow' }).click();
}

/** Record every `house:knock` (the app's own event bus, the module the app uses). */
async function recordKnocks(page: Page) {
  await page.evaluate(async () => {
    const w = window as W;
    w.__houseKnocks = [];
    const { gameEvents } = (await import('/src/game/core/events.ts')) as { gameEvents: { on: (k: string, fn: (e: { inside: boolean }) => void) => void } };
    gameEvents.on('house:knock', (e) => w.__houseKnocks!.push(e.inside));
  });
}
const knocks = (page: Page) => page.evaluate(() => (window as W).__houseKnocks ?? []);

/**
 * Mallow goes inside (see the header). With the world's house (its diagnostics' `house` block): a visit is asked for
 * with QA `house=in`; asleep with inside chosen, the world walks it in by itself; either way the world publishes
 * `inside`. Without it (this branch): the stage store is set as the world would.
 */
async function goInside(page: Page, why: 'visit' | 'sleep') {
  const world = await page.evaluate((why) => {
    const w = window as W;
    if (w.__THREE_GAME_DIAGNOSTICS__?.house === undefined) return false;
    if (why === 'visit') w.__THREE_GAME_TEST_HOOKS__?.setState('house=in');
    return true;
  }, why);
  if (!world) await page.evaluate(async () => (await import('/src/game/scene/stageStore.ts')).useStage.setState({ inside: true }));
  await page.waitForFunction(async () => (await import('/src/game/scene/stageStore.ts')).useStage.getState().inside, null, { timeout: 30_000 });
}
/** Out again: with the world's house, a knock brings it out (`house=out`); without it, the stage store as the world would. */
async function comeOut(page: Page) {
  await page.evaluate(async () => {
    const w = window as W;
    if (w.__THREE_GAME_DIAGNOSTICS__?.house !== undefined) w.__THREE_GAME_TEST_HOOKS__?.setState('house=out');
    else (await import('/src/game/scene/stageStore.ts')).useStage.setState({ inside: false });
  });
}

/** Mallow's line now (the speech lane's store). */
const lineNow = (page: Page) => page.evaluate(async () => (await import('/src/features/home/ThoughtBubble.tsx')).usePetLineStore.getState().text as string | null);

test('the first tuck-in asks where Mallow sleeps, once; Inside sleeps inside; Settings switches it back', async ({ page }) => {
  const errors = watchErrors(page);
  await openSeeded(page, garden());
  await worldReady(page);
  expect(await savedPlace(page)).toBeNull();

  await tapTuckIn(page);
  const ask = card(page);
  await expect(ask).toBeVisible();
  const choices = ask.getByRole('group', { name: 'Where should Mallow sleep?' }).getByRole('button');
  await expect(choices).toHaveText(['Outside, under its quilt', 'Inside the house']);
  await expect(choices.first().locator('svg')).toBeVisible();
  await expect(ask.getByRole('button', { name: 'Not now' })).toBeVisible();
  expect(await sleepInside(page)).toBe(false); // nothing happened yet: the tuck-in waits for the answer

  await ask.getByRole('button', { name: 'Inside the house' }).click();
  await expect(ask).toHaveCount(0);
  expect(await savedPlace(page)).toBe('inside');
  await expect.poll(() => sleepInside(page)).toBe(true);

  // wake: it sleeps no more, so not inside either
  await care(page, 'wake');
  await expect.poll(() => sleepInside(page)).toBe(false);

  // the next tuck-in asks nothing: it goes ahead, inside
  await tapTuckIn(page);
  await expect.poll(() => sleepInside(page)).toBe(true);
  await expect(card(page)).toHaveCount(0);

  // Settings, beside Bedtime and Wake up: back to outside
  await page.goto('/settings');
  const setting = page.getByRole('radiogroup', { name: 'Where Mallow sleeps' });
  await setting.scrollIntoViewIfNeeded();
  await expect(setting.getByRole('radio', { name: 'Inside the house' })).toHaveAttribute('aria-checked', 'true');
  await setting.getByRole('radio', { name: 'Outside, under its quilt' }).click();
  await expect(setting.getByRole('radio', { name: 'Outside, under its quilt' })).toHaveAttribute('aria-checked', 'true');
  expect(await savedPlace(page)).toBe('outside');
  await page.goto('/');
  await worldReady(page);
  await expect.poll(() => sleepInside(page)).toBe(false); // still asleep, now outside under its quilt
  expect(errors).toEqual([]);
});

test('“Not now” keeps outside, tucks in, and the question never comes back', async ({ page }) => {
  const errors = watchErrors(page);
  await openSeeded(page, garden());
  await worldReady(page);
  await tapTuckIn(page);
  await answerSleepPlace(page, 'Not now');
  expect(await savedPlace(page)).toBe('outside');
  await care(page, 'wake');
  await tapTuckIn(page);
  await page.waitForTimeout(600);
  await expect(card(page)).toHaveCount(0);
  expect(await sleepInside(page)).toBe(false);
  expect(errors).toEqual([]);
});

test('inside on a visit: the cue, clear of Mallow’s band; a care tap shows the note instead of acting; Knock knocks', async ({ page }) => {
  const errors = watchErrors(page);
  await openSeeded(page, garden('outside'));
  await worldReady(page);
  await recordKnocks(page);
  await goInside(page, 'visit');

  const cue = page.locator('[data-house-cue]');
  await expect(cue).toHaveAttribute('data-house-cue', 'visit');
  await expect(cue).toContainText('Mallow is inside the house.');
  await expect(cue.locator('svg').first()).toBeVisible();
  const knock = cue.getByRole('button', { name: 'Knock on Mallow’s door' });
  await expect(knock).toHaveText('Knock');
  const box = (await knock.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);

  // part of the HUD, and it never covers Mallow: on phones (the short one too) the camera's free band starts below it;
  // on wide screens the band carries the HUD's bottom (`hud`), the cue included, and Mallow is framed clear of it
  await page.waitForTimeout(700); // (the band follows the HUD's new height)
  const fit = await page.evaluate(() => {
    const r = document.querySelector('[data-house-cue]')!.getBoundingClientRect();
    const p = (window as W).__THREE_GAME_DIAGNOSTICS__!.petBox();
    const band = p.band as { top: number; hud?: number } | null;
    const pet = { left: p.left * innerWidth, right: p.right * innerWidth, top: p.top * innerHeight, bottom: p.bottom * innerHeight };
    const apart = r.left >= pet.right || r.right <= pet.left || r.top >= pet.bottom || r.bottom <= pet.top;
    const edge = band ? (band.hud !== undefined ? band.hud : band.top) * innerHeight : null;
    return { cueBottom: Math.round(r.bottom), edge: edge === null ? null : Math.round(edge), apart, right: Math.round(r.right), vw: innerWidth };
  });
  expect(fit.apart).toBe(true);
  expect(fit.edge).not.toBeNull();
  expect(fit.cueBottom).toBeLessThanOrEqual(fit.edge! + 1);
  expect(fit.right).toBeLessThanOrEqual(fit.vw);

  // a care tap acts on nothing while it's inside: one plain note, with the Knock button (closed here with ×)
  await care(page, 'water');
  const note = page.getByTestId('inside-care-note');
  await expect(note).toContainText('Mallow is inside. Knock to call it out.');
  await expect(note.getByRole('button', { name: 'Knock on Mallow’s door' })).toBeVisible();
  await note.getByRole('button', { name: 'Close' }).click();
  await expect(note).toHaveCount(0);
  const lastCare = await page.evaluate(() => JSON.parse(localStorage.getItem('tc.pet.v1') ?? '{}')?.state?.lastCare ?? {});
  expect(lastCare.water).toBeUndefined();
  expect(await knocks(page)).toEqual([]);

  // the cue's Knock knocks (the world answers it: Mallow comes out), and Mallow says it is coming
  await page.evaluate(async () => (await import('/src/features/home/ThoughtBubble.tsx')).usePetLineStore.setState({ text: null }));
  await knock.click();
  await expect(knock).toHaveText('Knocked');
  expect(await knocks(page)).toEqual([true]);
  await expect.poll(() => lineNow(page)).toMatch(/^Coming/);

  // out again: the cue goes
  await comeOut(page);
  await expect(cue).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('asleep inside: “Mallow is asleep inside.”, a knock gets a sleepy answer and it stays asleep; the Island screen shows the cue too', async ({ page }) => {
  const errors = watchErrors(page);
  await openSeeded(page, garden('inside'));
  await worldReady(page);
  await recordKnocks(page);
  await care(page, 'tuck');
  await expect.poll(() => sleepInside(page)).toBe(true);
  await goInside(page, 'sleep');

  const cue = page.locator('[data-house-cue]');
  await expect(cue).toHaveAttribute('data-house-cue', 'asleep');
  await expect(cue).toContainText('Mallow is asleep inside.');
  await cue.getByRole('button', { name: 'Knock on Mallow’s door' }).click();
  expect(await knocks(page)).toEqual([true]);
  await expect.poll(() => lineNow(page)).toMatch(/^(Mm|Zzz|Sleepy)/);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tc.pet.v1') ?? '{}')?.state?.asleep)).toBe(true);

  await page.getByRole('link', { name: 'Island', exact: true }).click();
  await expect(page).toHaveURL(/\/island/);
  const islandCue = page.locator('[data-house-cue]');
  await expect(islandCue).toContainText('Mallow is asleep inside.');
  await expect(islandCue.getByRole('button', { name: 'Knock on Mallow’s door' })).toBeVisible();
  expect(errors).toEqual([]);
});
