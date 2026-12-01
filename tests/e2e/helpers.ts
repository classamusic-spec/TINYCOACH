import { expect, type Page } from '@playwright/test';

/** The brand splash shows once per browser session; most specs start past it. */
export async function skipSplash(page: Page) {
  await page.addInitScript(() => sessionStorage.setItem('tc.splash.seen', '1'));
}

/** Leave the intro carousel for the welcome card. */
export async function skipIntro(page: Page) {
  await page.getByRole('button', { name: 'Skip', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Welcome to Tiny Coach' })).toBeVisible();
}

/** The onboarding status line screen readers hear (breaths, the hatch). */
export const onboardingStatus = (page: Page) => page.locator('main [role="status"]');

/**
 * One full breath on the hatch step: press and hold the ring through the 4 s inhale, then let go (the exhale
 * counts the breath).
 */
export async function breathe(page: Page) {
  const ring = page.getByRole('button', { name: 'Hold to breathe in' });
  const box = (await ring.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(page.getByText('…and let go')).toBeVisible({ timeout: 6_000 });
  await page.mouse.up();
}

/** The first-run Home tour appears once (after the companion's hello); dismiss it. */
export async function skipTour(page: Page) {
  const tour = page.getByRole('dialog');
  await expect(tour).toBeVisible({ timeout: 15_000 });
  await tour.getByRole('button', { name: 'Skip tour' }).click();
  await expect(tour).toHaveCount(0);
}

/**
 * Walk the whole first-run tour. In the evening (or the bedtime window) it ends with one more tip, a tuck-in for a
 * dream (trips batch): `night: 'tuck'` takes it, otherwise "Not tonight" closes the tour there.
 */
export async function finishTour(page: Page, { night = 'later' }: { night?: 'tuck' | 'later' } = {}) {
  const tour = page.getByRole('dialog');
  await expect(tour).toBeVisible({ timeout: 15_000 });
  await expect(tour).toContainText('One tiny step at a time');
  await tour.getByRole('button', { name: 'Next' }).click();
  await expect(tour).toContainText('Care, whenever you like');
  await tour.getByRole('button', { name: 'Next' }).click();
  await expect(tour).toContainText('Fill today’s Sunbeam');
  const last = tour.getByRole('button', { name: /^(Got it|Next)$/ });
  const evening = (await last.textContent())?.trim() === 'Next';
  await last.click();
  if (evening) {
    await expect(tour).toContainText('It’s late');
    await tour.getByRole('button', { name: night === 'tuck' ? /^Tuck .+ in$/ : 'Not tonight' }).click();
  }
  await expect(tour).toHaveCount(0);
}
