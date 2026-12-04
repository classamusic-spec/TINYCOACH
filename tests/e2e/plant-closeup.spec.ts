/**
 * b6 (world, Materials): the plant close-up in the running app. The previous review: "the soil looks rough and the
 * habit's sign gets cut off at the edge". After a check, while the camera holds on the habit's plant, the plant's name
 * tag (the board and its stake) stays wholly inside the free band with a margin, nothing on the page covers it, and the
 * board faces the lens: from the peek or the list (phones and desktop) and from the keyboard in the open Today list on
 * phones, where the sheet only lowers half way (390×664 and 390×844).
 * The page reads the world's diagnostics every animation frame (step.plant.tag: the board's box on screen), so a busy
 * machine never decides the result.
 */
import { expect, test, type Page } from '@playwright/test';
import { closePackingIfAny, plantsSeed } from './plantsSeed';
import { openSeeded as openIslands } from './islands-seed';

const PHONES = [
  { width: 390, height: 664 },
  { width: 390, height: 844 },
] as const;
const WALK = { id: 'h-walk', title: 'Morning walk', emoji: '🚶', category: 'movement', done: 3 };
const WATER = { id: 'h-water', title: 'Drink water', emoji: '💧', category: 'hydration', done: 3 };
const READ = { id: 'h-read', title: 'Read 5 pages', emoji: '📖', category: 'learning', done: 3 };

type Box = { x0: number; x1: number; y0: number; y1: number };
type Band = { top: number; bottom: number; left: number; right: number };
type Row = { glance: number; tag: Box | null; facing: number; band: Band | null; covered: string[] };
type QaWindow = {
  __THREE_GAME_TEST_HOOKS__?: { setState: (s: string) => void };
  __THREE_GAME_DIAGNOSTICS__?: { petBox: () => { band: Band | null }; step: { glance: number; plant: { tag: Box; facing: number } | null } };
  __rows?: Row[];
  __done?: boolean;
};

const sheet = (page: Page) => page.getByRole('region', { name: "Today's tiny steps" });
const handle = (page: Page) => page.locator('[data-sheet-handle]');

/** A garden with three steps; the day's first is done from the peek (its bag's card closed), so the next is a later one. */
async function openGarden(page: Page) {
  await openIslands(page, plantsSeed({ days: 30, stage: 3, env: 'env-meadow', habits: [WALK, WATER, READ] }));
  await page.waitForFunction(() => !!(window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__?.petBox && !!(window as unknown as QaWindow).__THREE_GAME_TEST_HOOKS__, null, { timeout: 30_000 });
  await page.evaluate(() => (window as unknown as QaWindow).__THREE_GAME_TEST_HOOKS__!.setState('wander=off'));
  await page.waitForTimeout(1500);
  await page.getByRole('region', { name: 'Your next tiny step' }).getByRole('button', { name: /^Complete / }).click();
  await closePackingIfAny(page, 30_000);
  await expect(page.getByRole('dialog').or(page.getByRole('alertdialog'))).toHaveCount(0, { timeout: 15_000 });
  await page.waitForTimeout(3500);
}

/** From the next input, read every frame for `ms`: the glance, the tag's box, how it faces, the band, what covers it. */
async function sample(page: Page, ms: number) {
  await page.evaluate((ms) => {
    const w = window as unknown as QaWindow;
    w.__rows = [];
    w.__done = false;
    const start = () => {
      const t0 = performance.now();
      const frame = () => {
        const d = w.__THREE_GAME_DIAGNOSTICS__!;
        const s = d.step;
        const tag = s.plant?.tag ?? null;
        const covered: string[] = [];
        if (tag && s.glance >= 0.999) {
          for (let i = 0; i < 5; i += 1) {
            for (let j = 0; j < 3; j += 1) {
              const el = document.elementFromPoint((tag.x0 + ((tag.x1 - tag.x0) * (i + 0.5)) / 5) * innerWidth, (tag.y0 + ((tag.y1 - tag.y0) * (j + 0.5)) / 3) * innerHeight);
              if (el && el.tagName !== 'CANVAS') covered.push(el.tagName.toLowerCase());
            }
          }
        }
        w.__rows!.push({ glance: s.glance, tag, facing: s.plant?.facing ?? 0, band: d.petBox().band, covered });
        if (performance.now() - t0 < ms) requestAnimationFrame(frame);
        else w.__done = true;
      };
      requestAnimationFrame(frame);
    };
    window.addEventListener('keydown', start, { once: true, capture: true });
    window.addEventListener('pointerdown', start, { once: true, capture: true });
  }, ms);
}
async function rows(page: Page): Promise<Row[]> {
  await page.waitForFunction(() => (window as unknown as QaWindow).__done === true, null, { timeout: 30_000 });
  return page.evaluate(() => (window as unknown as QaWindow).__rows!);
}

/** While the camera holds on the plant (after a short settle), the tag is whole in the band with a margin, uncovered, facing the lens. */
function expectTagFramed(all: Row[]) {
  const held = all.filter((r) => r.glance >= 0.999);
  expect(held.length, 'the close-up held').toBeGreaterThan(30);
  // (the camera glides in for a few frames after the glance's weight reaches 1)
  for (const r of held.slice(12)) {
    const at = JSON.stringify(r);
    expect(r.tag, at).not.toBeNull();
    expect(r.band, at).not.toBeNull();
    const t = r.tag!;
    const b = r.band!;
    expect(t.y0 - b.top, `top margin ${at}`).toBeGreaterThan(0.02);
    expect(b.bottom - t.y1, `bottom margin ${at}`).toBeGreaterThan(0.02);
    expect(t.x0 - b.left, `left margin ${at}`).toBeGreaterThan(0.02);
    expect(b.right - t.x1, `right margin ${at}`).toBeGreaterThan(0.02);
    expect(r.covered, `covered ${at}`).toEqual([]);
    expect(r.facing, `facing ${at}`).toBeGreaterThan(0.5);
  }
}

test.describe('the plant close-up keeps the habit’s name tag in view', () => {
  test.use({ timezoneId: 'UTC' });

  test('a check from the peek (phones) or the list (desktop): the tag whole in the band, uncovered, facing the lens', async ({ page }, info) => {
    test.setTimeout(150_000);
    await openGarden(page);
    await sample(page, 4500);
    const wide = (page.viewportSize()?.width ?? 0) >= 1024;
    const btn = wide
      ? page.getByRole('region', { name: 'Anytime routine' }).getByRole('button', { name: /^Complete / }).first()
      : page.getByRole('region', { name: 'Your next tiny step' }).getByRole('button', { name: /^Complete / });
    await btn.click();
    const all = await rows(page);
    await info.attach('held', { body: JSON.stringify(all.filter((r) => r.glance >= 0.999).filter((_, i) => i % 6 === 0), null, 1), contentType: 'application/json' });
    expectTagFramed(all);
  });
});

test.describe('the keyboard list path: the sheet half up, the close-up still frames the tag', () => {
  for (const vp of PHONES) {
    test.describe(`${vp.width}×${vp.height}`, () => {
      test.use({ viewport: vp, timezoneId: 'UTC' });

      test('Tab to a row in the open list and press Space', async ({ page }, info) => {
        test.skip(info.project.name !== 'mobile', 'phones only');
        test.setTimeout(150_000);
        await openGarden(page);
        await handle(page).focus();
        await page.keyboard.press('Enter');
        await expect(handle(page)).toHaveAttribute('aria-label', 'Collapse today');
        await page.waitForTimeout(700);
        const target = page.getByRole('region', { name: 'Anytime routine' }).getByRole('button', { name: 'Complete Drink water' });
        for (let i = 0; i < 40 && !(await target.evaluate((el) => el === document.activeElement)); i += 1) await page.keyboard.press('Tab');
        await expect(target).toBeFocused();
        await page.waitForTimeout(500);
        await sample(page, 6500);
        await page.keyboard.press('Space');
        const all = await rows(page);
        await info.attach('held', { body: JSON.stringify(all.filter((r) => r.glance >= 0.999).filter((_, i) => i % 6 === 0), null, 1), contentType: 'application/json' });
        // (the sheet made way: the band ends half way down)
        const held = all.filter((r) => r.glance >= 0.999 && r.band);
        expect(held.length).toBeGreaterThan(0);
        expect(held[0]!.band!.bottom).toBeLessThan(0.6);
        await expect(sheet(page)).toBeVisible();
        expectTagFramed(all);
      });
    });
  }
});
