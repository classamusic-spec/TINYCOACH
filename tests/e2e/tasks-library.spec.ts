/**
 * Tasks batch, the library (/habits/new): find a task by search and add it with one tap (Undo takes it back), and add
 * a routine from its calm sheet (untick any; what's in the plan is skipped), then see them in the plan.
 */
import { expect, test, type Page } from '@playwright/test';
import { openGarden, saved, tasksGarden, type SavedHabit } from './tasksSeed';

test.use({ timezoneId: 'UTC' });

const shot = (page: Page, name: string) => page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-tasks-${name}.png` });
const plan = async (page: Page) => (await saved<{ habits: SavedHabit[] }>(page, 'tc.habits.v1')).habits;

const TEETH = { id: 'h-teeth', title: 'Brush teeth', emoji: '🪥', category: 'personal-care', done: 0 };

test('find a task by search and add it with one tap; Undo takes it back', async ({ page }) => {
  await openGarden(page, tasksGarden({ habits: [TEETH] }), '/habits');
  await page.getByRole('button', { name: 'New habit' }).first().click();
  await expect(page).toHaveURL(/\/habits\/new$/);
  await expect(page.getByRole('heading', { name: 'Add a tiny habit' })).toBeVisible();
  await page.getByRole('searchbox', { name: 'Search tasks' }).fill('keys');
  await expect(page.getByText(/^\d+ (task matches|tasks match) “keys”$/)).toBeVisible();
  const card = page.getByRole('listitem').filter({ hasText: 'Put my keys in the bowl' });
  await expect(card).toContainText('Evening · 1 min');
  await expect(card).toContainText('Tiny version: Put my keys by the door');
  await card.getByRole('button', { name: /^Put my keys in the bowl/ }).click();
  await expect(card.getByText('Drop them in the bowl')).toBeVisible();
  await card.getByRole('button', { name: 'Add Put my keys in the bowl' }).click();
  await expect(card.getByText('In your plan')).toBeVisible();
  await expect(page.getByText('Added to your plan').last()).toBeVisible();
  await shot(page, 'library-search-added');
  expect((await plan(page)).map((h) => h.title)).toEqual(['Brush teeth', 'Put my keys in the bowl']);
  const keys = (await plan(page))[1]!;
  expect(keys).toMatchObject({ timeOfDay: 'evening', schedule: { kind: 'daily' }, category: 'organization' });
  expect(keys.steps.map((s) => s.title)).toEqual(['Pick up my keys', 'Drop them in the bowl']);

  // a second one, taken back with the toast's Undo
  await page.getByRole('searchbox', { name: 'Search tasks' }).fill('voice note');
  await page.getByRole('button', { name: 'Add Send a voice note to a friend' }).click();
  await expect(page.getByText('Send a voice note to a friend · on today’s list')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).last().click();
  await expect(page.getByRole('button', { name: 'Add Send a voice note to a friend' })).toBeVisible();
  expect((await plan(page)).map((h) => h.title)).toEqual(['Brush teeth', 'Put my keys in the bowl']);

  // it's in the plan for real: the Habits list shows it
  await page.goto('/habits');
  await page.getByRole('radio', { name: 'All habits' }).click();
  await expect(page.getByText('Put my keys in the bowl')).toBeVisible();
});

test('add a routine: untick one, skip what is already in the plan, one button', async ({ page }) => {
  await openGarden(page, tasksGarden({ habits: [TEETH] }), '/habits/new');
  await page.getByRole('radio', { name: 'Routines' }).click();
  await expect(page.getByRole('region', { name: 'When you need it' })).toBeVisible();
  await page.getByRole('button', { name: 'See the 4 tasks in Wind-down' }).click();
  const sheet = page.getByRole('dialog', { name: 'Wind-down' });
  await expect(sheet.getByText('Already in your plan')).toBeVisible();
  await expect(sheet.getByRole('checkbox')).toHaveCount(3);
  await sheet.getByRole('checkbox', { name: /Put my phone away before bed/ }).click();
  await shot(page, 'library-routine-sheet');
  await sheet.getByRole('button', { name: 'Add 2 tasks' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByText('Added 2 tasks')).toBeVisible();
  const habits = await plan(page);
  expect(habits.map((h) => [h.title, h.timeOfDay])).toEqual([
    ['Brush teeth', 'anytime'],
    ['Dim the lights', 'evening'],
    ['Put a glass of water by my bed', 'evening'],
  ]);
  // a weekly routine plants on its day
  await page.getByRole('button', { name: 'See the 5 tasks in Sunday reset' }).click();
  const sunday = page.getByRole('dialog', { name: 'Sunday reset' });
  await expect(sunday).toContainText('Every Sunday');
  await sunday.getByRole('button', { name: 'Add 5 tasks' }).click();
  await expect(page.getByText('Sunday reset shows up on Sunday.')).toBeVisible();
  const after = await plan(page);
  expect(after).toHaveLength(8);
  expect(after.slice(3).every((h) => h.schedule.kind === 'days' && h.schedule.days?.join() === '0')).toBe(true);
  await expect(page.getByRole('button', { name: 'All in your plan · See the tasks in Sunday reset' })).toBeVisible();
});
