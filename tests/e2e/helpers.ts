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
 * Walk the whole first-run tour. Day one's tour is two tips (flavor pass, calm by design: the next step and care); once
 * trips are shown (a demo, a garden from before) the Sunbeam's tip follows, and in the evening (or the bedtime window)
 * the tour ends with one more tip, a tuck-in for a dream (trips batch): `night: 'tuck'` takes it, otherwise "Not
 * tonight" closes the tour there. Returns how many tips it had.
 */
export async function finishTour(page: Page, { night = 'later' }: { night?: 'tuck' | 'later' } = {}): Promise<number> {
  const tour = page.getByRole('dialog');
  await expect(tour).toBeVisible({ timeout: 15_000 });
  const tips = ['One tiny step at a time', 'Care, whenever you like', 'Fill today’s Sunbeam'];
  let seen = 0;
  for (const tip of tips) {
    await expect(tour).toContainText(tip);
    seen += 1;
    const button = tour.getByRole('button', { name: /^(Got it|Next)$/ });
    const last = (await button.textContent())?.trim() === 'Got it';
    await button.click();
    if (last) {
      await expect(tour).toHaveCount(0);
      return seen;
    }
  }
  await expect(tour).toContainText('It’s late');
  await tour.getByRole('button', { name: night === 'tuck' ? /^Tuck .+ in$/ : 'Not tonight' }).click();
  await expect(tour).toHaveCount(0);
  return seen + 1;
}

/**
 * Flavor pass (shell): what's shown yet. The override shows everything with no introductions (`tc.disclosure.v1`);
 * add it to a seeded save when a spec isn't about the first days.
 */
export const SHOW_EVERYTHING = { 'tc.disclosure.v1': '{"state":{"all":true},"version":1}' } as const;
