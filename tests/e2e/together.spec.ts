/**
 * b7 together, "Do it together" (Mallow as a body double), with the clock pinned: from a Today row, Mallow does a small
 * version of the task on the island (checked in the 3D world's diagnostics: the clip and its prop), the sheet closes to
 * a pill in the HUD and comes back, and "We did it" checks the task off (the full version) and puts the props away. A
 * session survives a reload (Mallow picks it up again, with its gentle timer), and "Just the tiny version" checks off
 * the tiny version. (b7 audit) A line of the session's that waited behind another one is never said once the session
 * has ended.
 */
import { expect, test, type Page } from '@playwright/test';
import { closePacking, expandToday, focusEntries, openFocusSeeded, saved, TODAY } from './focus-seed';
import { allTogetherLines } from '../../src/features/home/lines/together';

test.use({ timezoneId: 'UTC' });

type Together = { want: { clip: string; variant: string; still: boolean } | null; playing: string | null; props: { id: string; tris: number }[]; tris: number; draws: number };
const together = (page: Page) =>
  page.evaluate(() => (window as unknown as { __THREE_GAME_DIAGNOSTICS__?: { together?: Together } }).__THREE_GAME_DIAGNOSTICS__?.together ?? null);
/** What Mallow is doing on the island, in short: its clip and the props out. */
const mimic = async (page: Page) => {
  const t = await together(page);
  return t ? { want: t.want ? `${t.want.clip}/${t.want.variant}` : null, playing: t.playing, props: t.props.map((p) => p.id).join('+') } : null;
};

async function startTogether(page: Page, title: string) {
  await expandToday(page);
  await page.getByRole('button', { name: new RegExp(`^${title} — show options`) }).click();
  await page.getByRole('button', { name: `Do it together: ${title}` }).click();
}

test('from a row: Mallow sips from a dewdrop cup beside you, the sheet closes to a pill, and “We did it” checks it off', async ({ page }) => {
  await openFocusSeeded(page, focusEntries());
  await startTogether(page, 'Drink a glass of water');
  const sheet = page.getByRole('dialog', { name: 'Doing Drink a glass of water together' });
  await expect(sheet).toContainText('Mallow is sipping dew from a little cup.');
  await expect(sheet.getByRole('button', { name: 'No timer, just company' })).toHaveAttribute('aria-pressed', 'true');
  // saved, so leaving the app keeps it
  expect((await saved(page, 'tc.together.v1')).session).toMatchObject({ habitId: 'h-water', day: TODAY, timer: null });
  // Mallow does its small version on the island: the sip clip with its cup (the 3D world's diagnostics)
  await expect.poll(() => mimic(page), { timeout: 20_000 }).toEqual({ want: 'sip/cup', playing: 'mimic-sip', props: 'cup' });
  const t = (await together(page))!;
  expect(t.draws).toBeLessThanOrEqual(3);
  expect(t.tris).toBeLessThanOrEqual(1500);
  // closing keeps it going; the HUD's pill brings it back
  await sheet.getByRole('button', { name: 'Close. Mallow keeps you company' }).click();
  await expect(sheet).toHaveCount(0);
  const pill = page.getByRole('button', { name: 'Doing Drink a glass of water together with Mallow. Open' });
  await expect(pill).toBeVisible();
  await expect.poll(() => mimic(page).then((m) => m?.want)).toBe('sip/cup');
  await pill.click();
  await expect(sheet).toBeVisible();
  // We did it: checked off as the full version; the session ends and the props go
  await sheet.getByRole('button', { name: 'We did it: check off Drink a glass of water' }).click();
  await expect(sheet).toHaveCount(0);
  await closePacking(page);
  expect((await saved(page, 'tc.habits.v1')).completions[`habit:h-water:${TODAY}`]).toMatchObject({ lowEnergy: false });
  expect((await saved(page, 'tc.together.v1')).session).toBeNull();
  await expect(pill).toHaveCount(0);
  await expect.poll(() => mimic(page), { timeout: 10_000 }).toMatchObject({ want: null, props: '' });
});

test('a session survives a reload with its gentle timer; Mallow sweeps again, and the tiny version checks it off', async ({ page }) => {
  await openFocusSeeded(page, focusEntries());
  await startTogether(page, 'Make the bed');
  const sheet = page.getByRole('dialog', { name: 'Doing Make the bed together' });
  await sheet.getByRole('button', { name: 'A 5-minute timer' }).click();
  await expect(sheet.getByRole('timer')).toHaveAccessibleName('5 minutes left');
  await page.reload();
  const pill = page.getByRole('button', { name: /^Doing Make the bed together with Mallow: 5 minutes left/ });
  await expect(pill).toBeVisible({ timeout: 20_000 });
  await expect(pill).toContainText('Together · 5 min');
  // picked up again: the household clip, a twig broom in its hands
  await expect.poll(() => mimic(page), { timeout: 20_000 }).toEqual({ want: 'sweep/broom', playing: 'mimic-sweep', props: 'broom' });
  await pill.click();
  await sheet.getByRole('button', { name: 'Just the tiny version: Straighten the pillow' }).click();
  await expect(sheet).toHaveCount(0);
  await closePacking(page);
  expect((await saved(page, 'tc.habits.v1')).completions[`habit:h-bed:${TODAY}`]).toMatchObject({ lowEnergy: true });
  expect((await saved(page, 'tc.together.v1')).session).toBeNull();
});

/** The sheet against Mallow's whole box (home-r4's measure: the rects apart, and a 7×7 grid over the box with nothing painted above the canvas). */
async function againstMallow(page: Page) {
  return page.evaluate(() => {
    const D = (window as unknown as { __THREE_GAME_DIAGNOSTICS__: { petBox: () => { left: number; right: number; top: number; bottom: number } } }).__THREE_GAME_DIAGNOSTICS__;
    const q = document.querySelector('[role=dialog][data-home-card]')!.getBoundingClientRect();
    const b = D.petBox();
    const pet = { left: b.left * innerWidth, right: b.right * innerWidth, top: b.top * innerHeight, bottom: b.bottom * innerHeight };
    const apart = q.left >= pet.right || q.right <= pet.left || q.top >= pet.bottom || q.bottom <= pet.top;
    const alpha = (c: string) => {
      const m = /rgba?\(([^)]+)\)/.exec(c);
      if (!m) return 0;
      const p = m[1]!.split(',');
      return p.length === 4 ? Number(p[3]) : 1;
    };
    const paints = (e: Element) => {
      const cs = getComputedStyle(e);
      if (cs.visibility === 'hidden' || Number(cs.opacity) < 0.2) return false;
      const r = e.getBoundingClientRect();
      if (r.width >= innerWidth * 0.95 && r.height >= innerHeight * 0.95) return alpha(cs.backgroundColor) > 0.6;
      return alpha(cs.backgroundColor) > 0.35 || (cs.backdropFilter && cs.backdropFilter !== 'none') || (cs.backgroundImage && cs.backgroundImage !== 'none') || /^(svg|path|img|button)$/i.test(e.tagName) || [...e.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim());
    };
    const canvas = document.querySelector('canvas');
    let covered = 0;
    let on = 0;
    for (let i = 0; i < 7; i += 1)
      for (let j = 0; j < 7; j += 1) {
        const x = pet.left + ((pet.right - pet.left) * (i + 0.5)) / 7;
        const y = pet.top + ((pet.bottom - pet.top) * (j + 0.5)) / 7;
        if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
        on += 1;
        for (const e of document.elementsFromPoint(x, y)) {
          if (e === canvas || (canvas && e.contains(canvas))) break;
          if (e === document.body || e === document.documentElement) continue;
          if (paints(e)) {
            covered += 1;
            break;
          }
        }
      }
    return { apart, covered, on, sheetTop: Math.round(q.top), petTop: Math.round(pet.top), petBottom: Math.round(pet.bottom) };
  });
}

test('the sheet leaves Mallow in view (steps and all), and ticking the last step is “We did it”', async ({ page }) => {
  await openFocusSeeded(page, focusEntries());
  await startTogether(page, 'Empty the dishwasher');
  const sheet = page.getByRole('dialog', { name: 'Doing Empty the dishwasher together' });
  await expect(sheet).toContainText('First · step 1 of 3');
  if (await together(page)) {
    // (phones: the camera reframes to the band above the sheet, a Home card; wait until it has)
    await expect.poll(async () => { const m = await againstMallow(page); return m.apart && m.covered === 0 && m.on === 49; }, { timeout: 15_000, intervals: [250] }).toBe(true);
    await expect.poll(() => mimic(page), { timeout: 20_000 }).toEqual({ want: 'sweep/broom', playing: 'mimic-sweep', props: 'broom' });
  }
  await sheet.getByRole('button', { name: 'Done, next step' }).click();
  await expect(sheet).toContainText('Put the cups away');
  await sheet.getByRole('button', { name: 'Done, next step' }).click();
  await expect(sheet).toContainText('Last · step 3 of 3');
  await sheet.getByRole('button', { name: 'Done, that was the last step' }).click();
  await expect(sheet).toHaveCount(0);
  await closePacking(page);
  expect((await saved(page, 'tc.habits.v1')).completions[`habit:h-dish:${TODAY}`]).toMatchObject({ lowEnergy: false });
  expect((await saved(page, 'tc.habits.v1')).stepChecks[`h-dish:${TODAY}`]).toEqual(['s1', 's2', 's3']);
});

test('a line that waited never comes after the session has ended (b7 audit: the start line came over the bag’s card)', async ({ page }) => {
  await openFocusSeeded(page, focusEntries());
  // every line Mallow says from now on, as screen readers hear it, in order
  await page.evaluate(() => {
    const w = window as unknown as { __heard: string[] };
    w.__heard = [];
    const live = document.querySelector('main div.fixed.inset-0.z-20 > p.sr-only[aria-live="polite"]')!;
    new MutationObserver(() => {
      const t = live.textContent ?? '';
      if (t && t !== w.__heard.at(-1)) w.__heard.push(t);
    }).observe(live, { childList: true, characterData: true, subtree: true });
  });
  const heard = () => page.evaluate(() => (window as unknown as { __heard: string[] }).__heard);
  const together = (lines: string[]) => lines.filter((l) => allTogetherLines().includes(l));
  // a check: its line shows (behind its toast, then for its own time)
  await expandToday(page);
  await page.getByRole('button', { name: 'Complete Make the bed' }).first().click();
  await expect.poll(async () => (await heard()).length, { timeout: 5_000 }).toBeGreaterThan(0);
  // while it shows: do another task together, and finish it at once
  await page.evaluate(() => window.dispatchEvent(new Event('tc:today-rest')));
  await startTogether(page, 'Drink a glass of water');
  const sheet = page.getByRole('dialog', { name: 'Doing Drink a glass of water together' });
  await expect(sheet).toBeVisible();
  // (the session's start line is waiting behind the check's line: not said yet)
  expect(together(await heard())).toEqual([]);
  await sheet.getByRole('button', { name: 'We did it: check off Drink a glass of water' }).click();
  await expect(sheet).toHaveCount(0);
  expect((await saved(page, 'tc.together.v1')).session).toBeNull();
  // the check's line ends, the bag's card comes; the session's line never does
  await page.waitForTimeout(14_000);
  expect(together(await heard())).toEqual([]);
  await closePacking(page);
});
