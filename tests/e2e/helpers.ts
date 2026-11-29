import { expect, type Page } from '@playwright/test';

/** The brand splash shows once per browser session; most specs start past it. */
export async function skipSplash(page: Page) {
  await page.addInitScript(() => sessionStorage.setItem('tc.splash.seen', '1'));
}

/** Leave the intro carousel for the welcome card. */
export async function skipIntro(page: Page) {
  await page.getByRole('button', { name: 'Skip', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Tiny Coach' })).toBeVisible();
}

/** The first-run Home tour appears once; dismiss it. */
export async function skipTour(page: Page) {
  const tour = page.getByRole('dialog');
  await expect(tour).toBeVisible({ timeout: 10_000 });
  await tour.getByRole('button', { name: 'Skip tour' }).click();
  await expect(tour).toHaveCount(0);
}

/** Walk the whole first-run tour. */
export async function finishTour(page: Page) {
  const tour = page.getByRole('dialog');
  await expect(tour).toBeVisible({ timeout: 10_000 });
  await expect(tour).toContainText('One tiny step at a time');
  await tour.getByRole('button', { name: 'Next' }).click();
  await expect(tour).toContainText('Care, whenever you like');
  await tour.getByRole('button', { name: 'Next' }).click();
  await expect(tour).toContainText('Fill today’s Sunbeam');
  await tour.getByRole('button', { name: 'Got it' }).click();
  await expect(tour).toHaveCount(0);
}
