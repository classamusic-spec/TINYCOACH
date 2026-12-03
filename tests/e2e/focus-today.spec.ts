/**
 * Focus batch, on Today: "Pick one for me" then Start; "Break it down" finished with only the first step (the tiny
 * version); steps written inline in a row; the brain dump to a task; Now / Next / Later; Simplified mode with its card,
 * "Up next" and a pick. Seeded saves, the clock pinned to 10:00 (morning) on Thursday 3 Dec 2026, UTC.
 */
import { expect, test, type Page } from '@playwright/test';
import { closePacking, expandToday, focusEntries, HABITS, openFocusSeeded, saved, TODAY } from './focus-seed';

test.use({ timezoneId: 'UTC' });

const MORNING = HABITS.filter((h) => h.timeOfDay === 'morning').map((h) => h.title);
const pickCard = (page: Page) => page.getByRole('region', { name: 'Picked for you' });

/** The task on the pick card once its drum-roll is over. */
async function pickedTitle(page: Page): Promise<string> {
  const card = pickCard(page);
  await expect(card.getByText('Let’s do this one:')).toBeVisible({ timeout: 10_000 });
  return (await card.locator('p.font-display').first().textContent())!.trim();
}

test('pick one for me: a task for now, at most two re-picks, then Start opens its steps or a timer', async ({ page }) => {
  await openFocusSeeded(page, focusEntries());
  await expandToday(page);
  await page.getByRole('button', { name: 'Pick one for me' }).click();
  const first = await pickedTitle(page);
  expect(MORNING).toContain(first); // this part of the day first
  // the picked task's row is highlighted in the list
  await expect(page.locator('li[data-picked]')).toHaveCount(1);
  await pickCard(page).getByRole('button', { name: 'Another one' }).click();
  const second = await pickedTitle(page);
  await pickCard(page).getByRole('button', { name: 'Another one' }).click();
  const third = await pickedTitle(page);
  expect(new Set([first, second, third]).size).toBe(3);
  // at most two re-picks
  await expect(pickCard(page).getByRole('button', { name: 'Another one' })).toHaveCount(0);
  // nothing was completed or rewarded by picking
  expect(Object.keys((await saved(page, 'tc.habits.v1')).completions)).toHaveLength(0);
  await pickCard(page).getByRole('button', { name: 'Start', exact: true }).click();
  await expect(pickCard(page)).toHaveCount(0);
  if (third === 'Empty the dishwasher') {
    const steps = page.getByRole('dialog', { name: 'Step by step' });
    await expect(steps).toContainText('Open the dishwasher');
    await steps.getByRole('button', { name: 'Close' }).click();
  } else {
    const timer = page.getByRole('dialog', { name: `Timer for ${third}` });
    await expect(timer).toContainText('How long?');
    await timer.getByRole('button', { name: 'Start a 2-minute timer' }).click();
    await expect(timer.getByRole('timer')).toHaveAccessibleName('2 minutes left');
    await timer.getByRole('button', { name: 'Stop' }).click();
    await expect(timer).toHaveCount(0);
  }
  // Not now: the card goes away and nothing changes
  await page.getByRole('button', { name: 'Pick one for me' }).click();
  await pickedTitle(page);
  await pickCard(page).getByRole('button', { name: 'Not now' }).click();
  await expect(pickCard(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Pick one for me' })).toBeVisible();
});

test('break it down: step by step with Undo, and the first step alone counts as the tiny version', async ({ page }) => {
  await openFocusSeeded(page, focusEntries());
  await expandToday(page);
  await page.getByRole('button', { name: /^Empty the dishwasher — show options/ }).click();
  await page.getByRole('button', { name: 'Step by step: Empty the dishwasher' }).click();
  const sheet = page.getByRole('dialog', { name: 'Step by step' });
  await expect(sheet).toContainText('Step 1 of 3');
  await expect(sheet).toContainText('First:');
  await expect(sheet).toContainText('Open the dishwasher');
  // "That's enough for now" only once a step is done
  await expect(sheet.getByRole('button', { name: 'That’s enough for now' })).toHaveCount(0);
  await sheet.getByRole('button', { name: 'Done, next step' }).click();
  await expect(sheet).toContainText('Next:');
  await expect(sheet).toContainText('Put the cups away');
  await sheet.getByRole('button', { name: 'Undo' }).click();
  await expect(sheet).toContainText('Open the dishwasher');
  await expect(sheet).toContainText('Step 1 of 3');
  await sheet.getByRole('button', { name: 'Done, next step' }).click();
  await expect(sheet).toContainText('Step 2 of 3');
  await sheet.getByRole('button', { name: 'That’s enough for now' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByText('The tiny version counts. Nice.')).toBeVisible();
  // the day's first step packs the bag
  await closePacking(page);
  const habits = await saved(page, 'tc.habits.v1');
  expect(habits.completions[`habit:h-dish:${TODAY}`]).toMatchObject({ lowEnergy: true, xp: 5 });
  expect(habits.stepChecks[`h-dish:${TODAY}`]).toEqual(['s1']);
  await expect(page.getByRole('button', { name: 'Uncheck Empty the dishwasher' }).first()).toBeVisible();
});

test('steps are written inline in the row, and every step done finishes the task', async ({ page }) => {
  await openFocusSeeded(page, focusEntries());
  await expandToday(page);
  await page.getByRole('button', { name: /^Make the bed — show options/ }).click();
  await page.getByRole('button', { name: 'Add steps to Make the bed' }).click();
  const editor = page.getByRole('group', { name: 'Steps for Make the bed' });
  await editor.getByLabel('First step').fill('Pull the duvet up');
  await editor.getByLabel('First step').press('Enter');
  await editor.getByLabel('Add another step').fill('Plump the pillow');
  await editor.getByRole('button', { name: 'Add this step' }).click();
  await expect(editor.getByRole('listitem')).toHaveCount(2);
  await editor.getByRole('button', { name: 'Remove step: Plump the pillow' }).click();
  await editor.getByRole('button', { name: 'Undo: put back “Plump the pillow”' }).click();
  await editor.getByRole('button', { name: 'Done editing steps' }).click();
  await expect(editor).toHaveCount(0);
  const bed = (await saved(page, 'tc.habits.v1')).habits.find((h: { id: string }) => h.id === 'h-bed');
  expect(bed.steps.map((s: { title: string }) => s.title)).toEqual(['Pull the duvet up', 'Plump the pillow']);
  await page.getByRole('button', { name: 'Step by step: Make the bed' }).click();
  const sheet = page.getByRole('dialog', { name: 'Step by step' });
  await sheet.getByRole('button', { name: 'Done, next step' }).click();
  await sheet.getByRole('button', { name: 'Done, that was the last step' }).click();
  await expect(sheet).toHaveCount(0);
  await closePacking(page);
  expect((await saved(page, 'tc.habits.v1')).completions[`habit:h-bed:${TODAY}`]).toMatchObject({ lowEnergy: false, xp: 10 });
});

test('brain dump: write thoughts down, keep one, let one go (and undo), make one a task', async ({ page }) => {
  await openFocusSeeded(page, focusEntries());
  await page.getByRole('button', { name: 'Brain dump: write down what’s in your head' }).first().click();
  const pad = page.getByRole('dialog', { name: 'Brain dump' });
  await expect(pad).toContainText('Write down what’s in your head. You can sort it later.');
  const field = pad.getByLabel('A thought (one per line)');
  await field.fill('Water the basil');
  await field.press('Enter');
  await field.fill('Buy oat milk');
  await field.press('Enter');
  await field.fill('Reply to Jo');
  await pad.getByRole('button', { name: 'Write it down' }).click();
  await expect(pad.getByRole('region', { name: 'To sort' }).getByRole('listitem')).toHaveCount(3);
  await pad.getByRole('button', { name: 'Keep: Buy oat milk' }).click();
  await expect(pad.getByRole('region', { name: 'Kept' })).toContainText('Buy oat milk');
  await pad.getByRole('button', { name: 'Let it go: Reply to Jo' }).click();
  await expect(pad.getByRole('region', { name: 'To sort' })).not.toContainText('Reply to Jo');
  await expect(pad.getByRole('status')).toContainText('Let go: Reply to Jo');
  await pad.getByRole('button', { name: 'Undo: bring back “Reply to Jo”' }).click();
  await expect(pad.getByRole('region', { name: 'To sort' })).toContainText('Reply to Jo');
  expect((await saved(page, 'tc.braindump.v1')).items.map((x: { text: string }) => x.text)).toEqual(['Water the basil', 'Buy oat milk', 'Reply to Jo']);
  // Make it a task: the add screen opens with the thought as its name
  await pad.getByRole('button', { name: 'Make it a task: Water the basil' }).click();
  // the editor, not the tasks batch's library: `write=1` (D-099)
  await expect(page).toHaveURL(/\/habits\/new\?write=1&title=Water/);
  await expect(page.getByLabel('What’s the tiny habit?')).toHaveValue('Water the basil');
  await page.getByRole('button', { name: 'Plant this habit' }).click();
  await expect(page).toHaveURL(/\/habits$/);
  // back on Today, the thought has become that task and left the pad; the others are still there
  await page.goto('/');
  await page.getByRole('button', { name: 'Brain dump: write down what’s in your head' }).first().click();
  await expect(pad).toContainText('Buy oat milk');
  await expect(pad).toContainText('Reply to Jo');
  await expect(pad).not.toContainText('Water the basil');
  await pad.getByRole('button', { name: 'Close' }).click();
  await expect(pad).toHaveCount(0);
});

test('Now / Next / Later: All by default; a segment shows that part of the day', async ({ page }) => {
  await openFocusSeeded(page, focusEntries());
  await expandToday(page);
  const bar = page.getByRole('radiogroup', { name: 'Show tasks for' });
  await expect(bar.getByRole('radio', { name: 'All of today' })).toHaveAttribute('aria-checked', 'true');
  await expect(bar.getByRole('radio', { name: 'Now, this part of the day: 3 to do' })).toBeVisible();
  await expect(bar.getByRole('radio', { name: 'Next part of the day: 1 to do' })).toBeVisible();
  await expect(bar.getByRole('radio', { name: 'Later today: 1 to do' })).toBeVisible();
  await expect(bar.getByRole('radio', { name: 'Anytime today: 1 to do' })).toBeVisible();
  for (const part of ['Morning', 'Afternoon', 'Evening', 'Anytime']) await expect(page.getByRole('region', { name: `${part} routine` })).toBeVisible();
  await bar.getByRole('radio', { name: /^Next part/ }).click();
  await expect(page.getByRole('region', { name: 'Afternoon routine' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Morning routine' })).toHaveCount(0);
  await bar.getByRole('radio', { name: /^Now/ }).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(bar.getByRole('radio', { name: 'All of today' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('region', { name: 'Evening routine' })).toBeVisible();
});

test('Simplified mode keeps its one card, with Up next, steps or a timer, and a pick', async ({ page }) => {
  await openFocusSeeded(page, focusEntries({ experience: 'simplified' }));
  // (b4/home: on phones the sheet rests as one row; the card with Up next and Not now is on the open sheet)
  await expandToday(page);
  const card = page.getByRole('region', { name: 'Current tiny step' });
  await expect(card).toContainText('Drink a glass of water');
  await expect(page.getByText('Up next:')).toContainText('Make the bed');
  // Not now never penalizes; Up next follows
  await card.getByRole('button', { name: 'Not now' }).click();
  await expect(card).toContainText('Make the bed');
  await expect(page.getByText('Up next:')).toContainText('Empty the dishwasher');
  expect((await saved(page, 'tc.progress.v1')).xpTotal).toBe(600);
  // a pick takes the card's place; Start brings that task to the front
  await page.getByRole('button', { name: 'Pick one for me' }).click();
  const picked = await pickedTitle(page);
  await pickCard(page).getByRole('button', { name: 'Start', exact: true }).click();
  const tool = page.getByRole('dialog');
  await expect(tool).toBeVisible();
  await tool.getByRole('button', { name: /^Close/ }).first().click();
  // (b4/home: a helper's sheet lets the Today sheet rest, so on phones it is opened again to reach the card)
  await expandToday(page);
  await expect(page.getByRole('region', { name: 'Current tiny step' })).toContainText(picked);
  // Done! completes it
  await page.getByRole('button', { name: 'Done!' }).click();
  await closePacking(page);
  expect((await saved(page, 'tc.progress.v1')).xpTotal).toBeGreaterThan(600);
});
