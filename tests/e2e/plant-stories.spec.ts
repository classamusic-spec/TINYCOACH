/**
 * b8 stories: every plant has a story — what it has grown, what comes next, the days its stages came and the notes the
 * person leaves for it. It opens from the journal's Plants page (each row), the habit page ("Its story") and a tap on
 * the plant on the island (a real tap; a drag never opens it). The same sections in the same order every time; a note
 * is one tap (or a line), kept on this device, shown in the story, and survives a reload; removing one asks first.
 * No console errors. Screenshots (the brief's set) go to `TC_STORY_SHOTS` when it is set.
 */
import { expect, test, type Page } from '@playwright/test';
import { addDays, daysEnding, openSeeded, TODAY } from './islands-seed';
import { plantsDiag, plantsSeed } from './plantsSeed';

test.use({ timezoneId: 'UTC' });

const READ = { id: 'h-read', title: 'Read 5 pages', emoji: '📖', category: 'learning', done: 0 };
const WALK = { id: 'h-walk', title: 'Morning walk', emoji: '🚶', category: 'movement', done: 9 };
const WATER = { id: 'h-water', title: 'Drink water', emoji: '💧', category: 'hydration', done: 30 };
const BREATHE = { id: 'h-breathe', title: 'Three slow breaths', emoji: '🧘', category: 'mindfulness', done: 70 };

/** Done days end yesterday (the seed's rule); the walk is also done today, so its story says what grew today. */
function seed(notes: unknown[] = []): Record<string, string> {
  const e = plantsSeed({
    days: 12,
    stage: 3,
    env: 'env-meadow',
    habits: [WATER, BREATHE, READ, WALK],
    islands: {
      islets: [],
      plants: [
        { habitId: 'h-water', name: 'Drink water', species: 'reeds', spot: 0, rootedOn: daysEnding(30, addDays(TODAY, -1))[20], bloomedOn: null },
        { habitId: 'h-breathe', name: 'Three slow breaths', species: 'lavender', spot: 1, rootedOn: daysEnding(70, addDays(TODAY, -1))[20], bloomedOn: daysEnding(70, addDays(TODAY, -1))[65] },
      ],
    },
  });
  const habits = JSON.parse(e['tc.habits.v1']!);
  const key = `habit:h-walk:${TODAY}`;
  habits.state.completions[key] = { key, habitId: 'h-walk', dateKey: TODAY, at: `${TODAY}T09:30:00.000Z`, xp: 5, lowEnergy: false };
  e['tc.habits.v1'] = JSON.stringify(habits);
  if (notes.length) e['tc.plantNotes.v1'] = JSON.stringify({ state: { notes }, version: 1 });
  return e;
}

const NOTES = [
  { id: 'pn-1', habitId: 'h-water', day: addDays(TODAY, -12), text: 'It was hard, and I did it.', at: `${addDays(TODAY, -12)}T20:00:00.000Z` },
  { id: 'pn-2', habitId: 'h-water', day: addDays(TODAY, -3), text: 'A glass by the window, in the sun.', at: `${addDays(TODAY, -3)}T08:00:00.000Z` },
];

/** Console errors and page errors, for the whole test. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  return errors;
}

const story = (page: Page, name: string) => page.getByRole('dialog', { name });
const phone = () => test.info().project.name === 'mobile';

/** The brief's screenshots: the sheet as it opens, and (phones) scrolled to its end. */
async function shoot(page: Page, name: string, sheetName: string) {
  const dir = process.env.TC_STORY_SHOTS;
  if (!dir) return;
  const project = test.info().project.name;
  await page.waitForTimeout(700); // (the sheet's spring)
  await page.screenshot({ path: `${dir}/${project}-${name}.png` });
  const scroller = story(page, sheetName).locator('.overflow-y-auto').first();
  const scrolls = await scroller.evaluate((el) => el.scrollHeight > el.clientHeight + 4);
  if (!scrolls) return;
  await scroller.evaluate((el) => el.scrollTo({ top: el.scrollHeight / 2 - el.clientHeight / 2 }));
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${dir}/${project}-${name}-2.png` });
  await scroller.evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${dir}/${project}-${name}-3.png` });
  await scroller.evaluate((el) => el.scrollTo({ top: 0 }));
}

/** Nothing in the sheet overflows sideways, and no two text lines sit on each other (the short phone included). */
async function fits(page: Page, name: string) {
  const problems = await story(page, name).evaluate((dialog) => {
    const out: string[] = [];
    const box = dialog.getBoundingClientRect();
    for (const el of dialog.querySelectorAll<HTMLElement>('p, li, h2, h3, button, label, span')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || el.closest('.sr-only')) continue;
      if (r.left < box.left - 1 || r.right > box.right + 1) out.push(`${el.tagName} “${(el.textContent ?? '').slice(0, 40)}” leaves the sheet`);
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== 'visible' && !el.classList.contains('truncate')) out.push(`${el.tagName} “${(el.textContent ?? '').slice(0, 40)}” is cut off`);
    }
    return out;
  });
  expect(problems).toEqual([]);
}

/** Every section, in the same order, every time. */
async function sectionsInOrder(page: Page, name: string) {
  const headings = await story(page, name).locator('h3').allTextContents();
  expect(headings.map((h) => h.trim())).toEqual(['Today and next', 'Stages', 'What it has now', 'Its story', 'A note for this plant']);
}

test('the journal’s Plants page opens every plant’s story: the same sections, counts you can count, dated milestones', async ({ page }) => {
  const errors = watchErrors(page);
  await openSeeded(page, seed(NOTES), '/island/journal/plants');
  const list = page.getByRole('region', { name: 'Plants' });
  await expect(list).toContainText('Every day you do it, its plant grows one new thing.');
  const island = list.getByRole('region', { name: 'On the island' });
  await expect(island.getByRole('listitem')).toHaveCount(4);
  // "Show me" stays beside each row
  await expect(island.getByRole('button', { name: 'Show me “Drink water” on the island' })).toBeVisible();
  if (process.env.TC_STORY_SHOTS) {
    // (phones: the island menu lifted, so the rows show)
    const lift = page.getByRole('button', { name: 'Expand the island menu' });
    if (phone() && (await lift.count())) {
      await lift.click();
      await page.waitForTimeout(600);
      await list.getByRole('heading', { name: 'On the island' }).scrollIntoViewIfNeeded();
    }
    await page.screenshot({ path: `${process.env.TC_STORY_SHOTS}/${test.info().project.name}-plants-page.png` });
  }

  // a seedling, never done yet: planted, two leaves, leafy at 7
  await island.getByRole('button', { name: 'The story of “Read 5 pages”' }).click();
  let sheet = story(page, 'Read 5 pages');
  await expect(sheet).toBeVisible();
  await sectionsInOrder(page, 'Read 5 pages');
  await expect(sheet).toContainText('round shrub · seedling');
  await expect(sheet).toContainText('Planted Aug 1');
  await expect(sheet).toContainText('Next time you do it: a little taller.');
  await expect(sheet.locator('[aria-current="step"]')).toContainText('Seedling');
  await expect(sheet).toContainText('Leafy at 7 days: 7 more.');
  await expect(sheet).toContainText('2 leaves');
  // no text field takes focus by itself (no surprise keyboard): the sheet starts on its Close button
  await expect(sheet.getByRole('button', { name: 'Close' })).toBeFocused();
  await expect(sheet.getByRole('textbox')).not.toBeFocused();
  await fits(page, 'Read 5 pages');
  await shoot(page, 'story-seedling', 'Read 5 pages');
  await sheet.getByRole('button', { name: 'Close' }).click();
  await expect(sheet).toHaveCount(0);

  // a leafy plant done today: what it grew today and what comes next
  await island.getByRole('button', { name: 'The story of “Morning walk”' }).click();
  sheet = story(page, 'Morning walk');
  await expect(sheet).toBeVisible();
  await sectionsInOrder(page, 'Morning walk');
  await expect(sheet).toContainText('young birch · leafy');
  await expect(sheet).toContainText('10 days done');
  await expect(sheet).toContainText('Today it grew a new leaf.');
  await expect(sheet).toContainText('Next time you do it: a new leaf.');
  await expect(sheet).toContainText('In bud at 14 days: 4 more.');
  await expect(sheet.getByTestId('plant-story-line')).toHaveText('Mallow says: “Morning walk” has a new leaf today. I counted it.');
  // its story: planted, the first day, leafy on its 7th, the last few days (oldest first)
  const events = sheet.locator('[data-event]');
  await expect(events.first()).toContainText('Planted');
  await expect(sheet).toContainText('First day done');
  await expect(sheet).toContainText('It’s leafy now, with five leaves.');
  // one-tap notes about today (it was done today)
  await expect(sheet.getByRole('button', { name: 'It was hard, and I did it' })).toBeVisible();
  await fits(page, 'Morning walk');
  await shoot(page, 'story-leafy', 'Morning walk');
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);

  // a rooted plant with notes: its notes on their days, in its story
  await island.getByRole('button', { name: 'The story of “Drink water”' }).click();
  sheet = story(page, 'Drink water');
  await expect(sheet).toBeVisible();
  await sectionsInOrder(page, 'Drink water');
  await expect(sheet).toContainText('reed pond · rooted');
  await expect(sheet).toContainText('In bloom at 66 days: 36 more.');
  await expect(sheet.locator('[aria-current="step"]')).toContainText('Rooted');
  await expect(sheet.locator('[data-event="note"]')).toHaveCount(2);
  await expect(sheet).toContainText('“A glass by the window, in the sun.”');
  // not done today: the one-tap notes are about the plant
  await expect(sheet.getByRole('button', { name: 'I like this plant' })).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Show me on the island' })).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Open its habit' })).toBeVisible();
  await fits(page, 'Drink water');
  await shoot(page, 'story-rooted-notes', 'Drink water');
  await sheet.getByRole('button', { name: 'Close' }).click();

  // in bloom: fully grown, and every day still counts
  await island.getByRole('button', { name: 'The story of “Three slow breaths”' }).click();
  sheet = story(page, 'Three slow breaths');
  await expect(sheet).toBeVisible();
  await sectionsInOrder(page, 'Three slow breaths');
  await expect(sheet).toContainText('lavender patch · in bloom');
  await expect(sheet).toContainText('It is fully grown. Every day you do it still counts in its story.');
  await expect(sheet).toContainText('27 flower stems in bloom');
  await expect(sheet).toContainText('A day done. It stays in bloom.');
  await fits(page, 'Three slow breaths');
  await shoot(page, 'story-bloom', 'Three slow breaths');

  // "Show me on the island" closes the story and frames the plant
  await sheet.getByRole('button', { name: 'Show me on the island' }).click();
  await expect(sheet).toHaveCount(0);
  await expect.poll(async () => (await plantsDiag(page)).focus.request, { timeout: 10_000 }).toEqual({ kind: 'plant', id: 'h-breathe' });
  await expect(page.locator('body')).not.toContainText(/missed|streak/i);
  expect(errors).toEqual([]);
});

test('the habit page’s “Its story” opens the plant’s story; dark mode reads', async ({ page }) => {
  const errors = watchErrors(page);
  await page.emulateMedia({ colorScheme: 'dark' });
  await openSeeded(page, seed(NOTES), '/habits/h-water');
  const header = page.getByTestId('habit-plant');
  await expect(header.getByRole('heading', { name: 'Its plant: reed pond · rooted' })).toBeVisible({ timeout: 30_000 });
  await header.getByRole('button', { name: 'Its story' }).click();
  const sheet = story(page, 'Drink water');
  await expect(sheet).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await sectionsInOrder(page, 'Drink water');
  // (already on its habit's page: no "Open its habit")
  await expect(sheet.getByRole('button', { name: 'Open its habit' })).toHaveCount(0);
  await fits(page, 'Drink water');
  await shoot(page, 'story-dark', 'Drink water');
  // Back closes it with the page it was opened on
  await sheet.getByRole('button', { name: 'Close' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(header.getByRole('button', { name: 'Its story' })).toBeFocused();
  expect(errors).toEqual([]);
});

/** Where a plant stands on screen (CSS px), once the camera has settled on it and nothing on the page covers it. */
async function plantOnCanvas(page: Page, habitId: string) {
  const vp = page.viewportSize()!;
  const at = async () => {
    const p = (await plantsDiag(page)).plants.find((x) => x.habitId === habitId)!.screen;
    return { x: p.x * vp.width, y: p.y * vp.height };
  };
  await expect
    .poll(
      async () => {
        const a = await at();
        await page.waitForTimeout(250);
        const b = await at();
        const still = Math.hypot(a.x - b.x, a.y - b.y) < 1;
        return still && (await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.tagName, [b.x, b.y])) === 'CANVAS';
      },
      { timeout: 15_000 },
    )
    .toBe(true);
  return at();
}

/** A tap (touch on the phone project, a click on the desktop one). */
async function tapAt(page: Page, p: { x: number; y: number }) {
  if (phone()) await page.touchscreen.tap(p.x, p.y);
  else await page.mouse.click(p.x, p.y);
}

test('a tap on a plant on the Island screen opens its story; a drag does not', async ({ page }) => {
  const errors = watchErrors(page);
  await openSeeded(page, seed(), '/island/journal/plants');
  await expect(page.getByRole('region', { name: 'Plants' })).toBeVisible({ timeout: 30_000 });
  // frame the leafy plant ("Show me"), so it stands in the island's free band, clear of the journal
  await page.getByRole('button', { name: 'Show me “Morning walk” on the island' }).click();
  await expect.poll(async () => (await plantsDiag(page)).focus.active, { timeout: 15_000 }).toBe(true);
  const p = await plantOnCanvas(page, 'h-walk');
  // a drag across the plant never opens a story
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.mouse.move(p.x + 40, p.y + 10, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(600);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // a real tap does
  await tapAt(page, p);
  const sheet = story(page, 'Morning walk');
  await expect(sheet).toBeVisible();
  // (the click after the tap doesn't close it straight away)
  await page.waitForTimeout(800);
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText('young birch · leafy');
  await sheet.getByRole('button', { name: 'Close' }).click();
  await expect(sheet).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a tap on a plant on Home opens its story', async ({ page }) => {
  const errors = watchErrors(page);
  await openSeeded(page, seed());
  // frame the rooted reed pond the way "Show me" does, so it stands in Home's free band
  await expect.poll(async () => (await plantsDiag(page)).plants.length, { timeout: 30_000 }).toBe(4);
  await page.evaluate(() => (window as unknown as { __THREE_GAME_TEST_HOOKS__: { setState: (s: string) => void } }).__THREE_GAME_TEST_HOOKS__.setState('focus=plant:h-water'));
  await expect.poll(async () => (await plantsDiag(page)).focus.active, { timeout: 15_000 }).toBe(true);
  await tapAt(page, await plantOnCanvas(page, 'h-water'));
  const sheet = story(page, 'Drink water');
  await expect(sheet).toBeVisible();
  await page.waitForTimeout(800);
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText('reed pond · rooted');
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a note for a plant: one tap keeps it, it shows in the story, survives a reload, and is removed only when asked', async ({ page }) => {
  const errors = watchErrors(page);
  await openSeeded(page, seed(), '/island/journal/plants');
  const row = page.getByRole('button', { name: 'The story of “Morning walk”' });
  await row.click();
  let sheet = story(page, 'Morning walk');
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText('Optional. Notes stay on this device.');
  await sheet.getByRole('button', { name: 'It was hard, and I did it' }).click();
  await expect(sheet.getByTestId('plant-story-today-note')).toContainText('“It was hard, and I did it.”');
  await expect(sheet.locator('[data-event="note"]')).toHaveCount(1);
  // a line in their own words replaces today's note (one a day)
  await sheet.getByLabel('In your own words').fill('Walked to the bakery and back');
  await sheet.getByRole('button', { name: 'Keep it' }).click();
  await expect(sheet.getByTestId('plant-story-today-note')).toContainText('“Walked to the bakery and back”');
  await expect(sheet.locator('[data-event="note"]')).toHaveCount(1);
  await expect(sheet.locator('[data-event="note"]')).toContainText('Walked to the bakery and back');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('tc.plantNotes.v1') ?? 'null'));
  expect(saved.state.notes).toEqual([expect.objectContaining({ habitId: 'h-walk', day: TODAY, text: 'Walked to the bakery and back' })]);

  // a reload keeps it
  await page.reload();
  await row.click();
  sheet = story(page, 'Morning walk');
  await expect(sheet.locator('[data-event="note"]')).toContainText('Walked to the bakery and back');
  // removing asks first, in place; "Keep it" keeps it
  const note = sheet.locator('[data-event="note"]');
  await note.getByRole('button', { name: /^Remove your note from / }).click();
  await expect(note).toContainText('Remove this note?');
  await note.getByRole('button', { name: 'Keep it' }).click();
  await expect(note).toHaveCount(1);
  await note.getByRole('button', { name: /^Remove your note from / }).click();
  await note.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(sheet.locator('[data-event="note"]')).toHaveCount(0);
  await expect(sheet.getByTestId('plant-story-today-note')).toHaveCount(0);
  await page.reload();
  await row.click();
  await expect(story(page, 'Morning walk').locator('[data-event="note"]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('at the largest text, in high contrast and with reduced motion, every story still fits (the short phone included)', async ({ page }) => {
  const errors = watchErrors(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const e = seed(NOTES);
  e['tc.settings.v1'] = JSON.stringify({ state: { textScale: 1.3, highContrast: true }, version: 4 });
  await openSeeded(page, e, '/island/journal/plants');
  await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
  const island = page.getByRole('region', { name: 'On the island' });
  for (const name of ['Three slow breaths', 'Drink water', 'Morning walk', 'Read 5 pages']) {
    await island.getByRole('button', { name: `The story of “${name}”` }).click();
    const sheet = story(page, name);
    await expect(sheet).toBeVisible();
    await sectionsInOrder(page, name);
    await fits(page, name);
    if (name === 'Three slow breaths') await shoot(page, 'story-large-text-hc', name);
    await sheet.getByRole('button', { name: 'Close' }).click();
    await expect(sheet).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});
