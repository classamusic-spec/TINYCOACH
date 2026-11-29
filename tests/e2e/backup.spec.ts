/**
 * Keep Mallow safe: delete-all leaves no onboarding draft behind, a saved backup
 * restores (file and transfer code), and a fresh Home Screen app offers to
 * bring the garden over.
 */
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { skipSplash } from './helpers';

/** Demo garden, past onboarding and the tour, on Settings. */
async function gardenOnSettings(page: Page) {
  await page.goto('/welcome');
  await page.evaluate(() => localStorage.clear());
  await page.waitForFunction(() => (window as unknown as { __TC_DEV__?: unknown }).__TC_DEV__);
  await page.evaluate(() => {
    (window as unknown as { __TC_DEV__: { seedDemo: () => void } }).__TC_DEV__.seedDemo();
    const p = JSON.parse(localStorage.getItem('tc.profile.v1') ?? '{"state":{},"version":1}');
    Object.assign(p.state, { onboarded: true, tutorialDone: true, petName: 'Mallow' });
    localStorage.setItem('tc.profile.v1', JSON.stringify(p));
  });
  await page.goto('/settings');
  const section = page.getByRole('region', { name: 'Your data' });
  await section.scrollIntoViewIfNeeded();
  return section;
}

async function saveBackup(page: Page): Promise<string> {
  const section = page.getByRole('region', { name: 'Your data' });
  await expect(section.getByText('Last backup: never')).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent('download'), section.getByRole('button', { name: /Save a backup/ }).click()]);
  const file = test.info().outputPath(download.suggestedFilename());
  await download.saveAs(file);
  await expect(section.getByText('Last backup: today')).toBeVisible();
  return file;
}

/** The plain (uncompressed) transfer code for a backup file: TC1:j: + base64url(JSON). */
function plainCode(file: string): string {
  const json = JSON.stringify(JSON.parse(readFileSync(file, 'utf8')));
  return `TC1:j:${Buffer.from(json, 'utf8').toString('base64url')}`;
}

async function renamePet(page: Page, name: string) {
  await page.evaluate((name) => {
    const p = JSON.parse(localStorage.getItem('tc.profile.v1')!);
    p.state.petName = name;
    localStorage.setItem('tc.profile.v1', JSON.stringify(p));
  }, name);
  await page.reload();
}

test.beforeEach(async ({ page }) => {
  await skipSplash(page);
});

test('delete all data also clears the onboarding draft', async ({ page }) => {
  const section = await gardenOnSettings(page);
  await page.evaluate(() => sessionStorage.setItem('tc.onboarding.draft', JSON.stringify({ displayName: 'Sam', name: 'Mochi', accepted: true })));
  await section.getByRole('button', { name: /Delete all data/ }).click();
  await page.getByRole('alertdialog', { name: 'Delete everything?' }).getByRole('button', { name: 'Delete all data' }).click();
  await expect(page).toHaveURL(/\/welcome/);
  // The fresh welcome may already have saved its own empty draft; none of the old answers survive.
  const draft = await page.evaluate(() => JSON.parse(sessionStorage.getItem('tc.onboarding.draft') ?? '{}'));
  expect(draft.displayName ?? '').toBe('');
  expect(draft.name ?? '').toBe('');
  expect(draft.accepted ?? false).toBe(false);
  await page.getByRole('button', { name: 'Skip', exact: true }).click();
  await expect(page.getByRole('checkbox')).not.toBeChecked();
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Begin' }).click();
  await expect(page.getByLabel('Your name')).toHaveValue('');
});

test('save a backup, then restore it from the file and from a transfer code', async ({ page }) => {
  await gardenOnSettings(page);
  const file = await saveBackup(page);

  // From the file.
  await renamePet(page, 'Bramble');
  const section = page.getByRole('region', { name: 'Your data' });
  await section.getByRole('button', { name: /Restore from a backup/ }).click();
  await page.getByRole('dialog', { name: 'Restore from a backup' }).locator('input[type=file]').setInputFiles(file);
  const confirm = page.getByRole('alertdialog', { name: 'Restore this backup?' });
  await expect(confirm).toContainText('This replaces everything on this device with the backup from');
  await confirm.getByRole('button', { name: 'Restore backup' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('Welcome home, Mallow!')).toBeVisible({ timeout: 15_000 });
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tc.profile.v1')!).state.petName)).toBe('Mallow');

  // From a transfer code (plain form), with a bad code first.
  await page.goto('/settings');
  await renamePet(page, 'Bramble');
  await section.scrollIntoViewIfNeeded();
  await section.getByRole('button', { name: /Restore from a backup/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Restore from a backup' });
  await sheet.getByLabel('Transfer code').fill('not a code');
  await expect(sheet.getByText(/doesn’t look like a transfer code/)).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Continue' })).toBeDisabled();
  await sheet.getByLabel('Transfer code').fill(plainCode(file));
  await expect(sheet.getByText(/Found Mallow’s garden/)).toBeVisible();
  await sheet.getByRole('button', { name: 'Continue' }).click();
  await confirm.getByRole('button', { name: 'Restore backup' }).click();
  await expect(page).toHaveURL(/\/$/);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tc.profile.v1')!).state.petName)).toBe('Mallow');
});

test('a fresh Home Screen app offers to bring the garden over', async ({ page, browser }) => {
  await gardenOnSettings(page);
  const code = plainCode(await saveBackup(page));

  const app = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 390, height: 844 } });
  await app.addInitScript(() => {
    sessionStorage.setItem('tc.splash.seen', '1');
    const real = window.matchMedia.bind(window);
    window.matchMedia = (q: string) =>
      q.includes('display-mode: standalone') ? ({ matches: true, media: q, addEventListener() {}, removeEventListener() {} } as unknown as MediaQueryList) : real(q);
  });
  const fresh = await app.newPage();
  await fresh.goto('/');
  const card = fresh.getByRole('alertdialog', { name: 'Already growing a garden?' });
  await expect(card).toBeVisible();
  await card.getByLabel('Transfer code').fill(code);
  await card.getByRole('button', { name: 'Bring Mallow home' }).click();
  await expect(fresh).toHaveURL(/\/$/);
  await expect(fresh.getByText('Welcome home, Mallow!')).toBeVisible({ timeout: 15_000 });
  await expect(card).toHaveCount(0);
  await app.close();
});
