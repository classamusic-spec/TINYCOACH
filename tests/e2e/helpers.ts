import { expect, type Page } from '@playwright/test';

/** The brand splash shows once per browser session; most specs start past it. */
export async function skipSplash(page: Page) {
  await page.addInitScript(() => sessionStorage.setItem('tc.splash.seen', '1'));
}

/** Leave the intro carousel for the welcome card. */
export async function skipIntro(page: Page) {
  await page.getByRole('button', { name: 'Skip', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Welcome to Mallow Days' })).toBeVisible();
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

/**
 * b4/home (give the island room on phones): care through the real buttons on any screen. Phones have one round care
 * button that fans out the five (CareFan.tsx: "Care for <name>", aria-expanded); wide screens keep the dock's five.
 * `care(page, 'water')` opens the fan when there is one and it's closed, then taps the care.
 */
export type CareName = 'water' | 'sunshine' | 'feed' | 'play' | 'tuck' | 'wake';
const CARE_LABEL: Record<CareName, RegExp> = { water: /^Water /, sunshine: /^Sunshine /, feed: /^Feed /, play: /^Play /, tuck: /^Tuck in /, wake: /^Wake / };

/** Open the phones' care fan (a no-op on wide screens, or when it's open already). */
export async function openCare(page: Page) {
  const trigger = page.getByRole('button', { name: /^Care for / });
  if ((await trigger.count()) === 0) return;
  if ((await trigger.getAttribute('aria-expanded')) !== 'true') await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
}

/** One care action through the real buttons (phones: the fan; wide screens: the dock). */
export async function care(page: Page, name: CareName) {
  await openCare(page);
  await page.getByRole('button', { name: CARE_LABEL[name] }).click();
  // b10 (Mallow's house): the first tuck-in asks where Mallow sleeps; specs that aren't about the house keep it outside,
  // as every tuck-in before b10 did (tests/e2e/house-choice.spec.ts answers the question itself)
  if (name === 'tuck') await answerSleepPlace(page);
}

/**
 * b10 (Mallow's house): after a tap on Tuck in, either the one-time "Where should Mallow sleep?" card asks first, or the
 * tuck-in goes ahead at once (Mallow sleeps). If the card asks, answer it: "Not now" (it keeps outside) by default.
 */
export async function answerSleepPlace(page: Page, answer: 'Not now' | 'Outside, under its quilt' | 'Inside the house' = 'Not now') {
  await page.waitForFunction(() => {
    if (document.querySelector('[data-testid="sleep-place-card"]')) return true;
    try {
      return JSON.parse(localStorage.getItem('tc.pet.v1') ?? '{}')?.state?.asleep === true;
    } catch {
      return false;
    }
  });
  const card = page.getByRole('alertdialog', { name: /^Where should .+ sleep\?$/ });
  if ((await card.count()) === 0) return;
  await card.getByRole('button', { name: answer }).click();
  await expect(card).toHaveCount(0);
}

/** A care button by name, made reachable first (phones open the fan): for checks on the button itself. */
export async function careButton(page: Page, name: CareName) {
  await openCare(page);
  return page.getByRole('button', { name: CARE_LABEL[name] });
}

/**
 * b4/home: on phones the Today sheet rests as a one-row peek (its handle, any note, the next step). Open it to reach
 * the rest (the list, the Sunbeam, the header's "+" and brain dump…); wide screens show everything already.
 */
export async function openToday(page: Page) {
  const handle = page.getByRole('button', { name: 'Expand today' });
  if ((await handle.count()) === 0 || !(await handle.isVisible())) return;
  await handle.click();
  await expect(page.getByRole('button', { name: 'Collapse today' })).toHaveAttribute('aria-expanded', 'true');
  await page.waitForTimeout(500); // (the sheet's spring)
}

/**
 * Let the phones' Today sheet rest again (its one-row peek): a tap on its handle. (b4 r3: right after a check in the
 * open sheet it may instead be resting for the tiny step's moment — `data-open` says the person still has it open, and
 * it would come back by itself — or a rest may begin just as the tap lands: then the app's own "rest the Today sheet"
 * event (the focus batch's TODAY_REST_EVENT) closes it, as the person's pull down would.)
 */
export async function restToday(page: Page) {
  const sheet = page.getByRole('region', { name: "Today's tiny steps" });
  const handle = page.locator('[data-sheet-handle]');
  if ((await handle.count()) === 0 || !(await handle.isVisible()) || (await sheet.getAttribute('data-open')) === null) return;
  if ((await handle.getAttribute('aria-label')) === 'Collapse today') {
    await handle.click();
    await page.waitForTimeout(250);
  }
  if ((await sheet.getAttribute('data-open')) !== null) await page.evaluate(() => window.dispatchEvent(new Event('tc:today-rest')));
  await expect(sheet).not.toHaveAttribute('data-open');
  await expect(handle).toHaveAttribute('aria-label', 'Expand today');
  await page.waitForTimeout(500);
}

/**
 * b7 energy: the day's energy question comes on the first calm open of a day, from the day after this device first knew
 * it. A spec that moves on to a new day and isn't about the question records it as already asked that day (before the
 * reload), so it stays about its own subject; the question's own spec is energy-day.spec.ts.
 */
export async function energyAskedOn(page: Page, day: string) {
  await page.evaluate((d) => localStorage.setItem('tc.energy.v1', JSON.stringify({ state: { days: {}, asked: d, since: null, offered: null }, version: 1 })), day);
}
