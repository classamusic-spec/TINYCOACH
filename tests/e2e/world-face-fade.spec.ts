/**
 * The face fade (world, b4 round 2): no prop ever hides Mallow's face. A kit prop between the camera and the companion's
 * face dithers away (its material's twin, compiled ahead of time); nothing fades in an ordinary Home view, so the
 * everyday programs keep no discard. The QA hook `faceAt=x:y:z:r` puts a face straight behind the mailbox, so the check
 * does not wait on a stroll; Mallow's own materials never take part. Seeded saves, pinned clock (UTC).
 */
import { expect, test, type Page } from '@playwright/test';
import { openSeeded, seedEntries } from './islands-seed';

test.use({ timezoneId: 'UTC' });

type Fade = { on: number; items: number; fading: number; warmed: number; names: string[]; camera: number[]; face: number[] };

const diag = async <T>(page: Page, expr: string): Promise<T> => {
  await page.waitForFunction(() => !!(window as unknown as { __THREE_GAME_DIAGNOSTICS__?: unknown }).__THREE_GAME_DIAGNOSTICS__, null, { timeout: 30_000 });
  return page.evaluate(`window.__THREE_GAME_DIAGNOSTICS__.${expr}`) as Promise<T>;
};
const fade = (page: Page) => diag<Fade>(page, 'kit.fade');
const qa = async (page: Page, spec: string) => {
  await page.waitForFunction(() => !!(window as unknown as { __THREE_GAME_TEST_HOOKS__?: unknown }).__THREE_GAME_TEST_HOOKS__, null, { timeout: 30_000 });
  return page.evaluate((s) => (window as unknown as { __THREE_GAME_TEST_HOOKS__: { setState: (x: string) => boolean } }).__THREE_GAME_TEST_HOOKS__.setState(s), spec);
};

/** The camera held still (the returning settle flies it in first). */
async function settledCamera(page: Page): Promise<number[]> {
  let cam: number[] | null = null;
  for (let i = 0; i < 40; i += 1) {
    const c = (await fade(page)).camera;
    if (cam && Math.hypot(c[0]! - cam[0]!, c[1]! - cam[1]!, c[2]! - cam[2]!) < 1e-3) return c;
    cam = c;
    await page.waitForTimeout(300);
  }
  return cam!;
}

/** How many of the canvas's pixels around a screen point (0..1) are the mailbox's coral. */
async function coral(page: Page, at: { x: number; y: number }): Promise<number> {
  const vp = page.viewportSize()!;
  const half = 34;
  const clip = { x: Math.max(0, at.x * vp.width - half), y: Math.max(0, at.y * vp.height - half), width: half * 2, height: half * 2 };
  const png = await page.screenshot({ clip });
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = new OffscreenCanvas(img.width, img.height);
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, img.width, img.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i]! > 165 && d[i + 1]! > 60 && d[i + 1]! < 150 && d[i + 2]! > 50 && d[i + 2]! < 140 && d[i]! - d[i + 1]! > 60) n += 1;
    return n;
  }, png.toString('base64'));
}

test('a prop between the camera and the companion’s face dithers away; Mallow’s own materials never do', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openSeeded(page, seedEntries({ days: 12, stage: 2, env: 'env-meadow' }));
  await qa(page, 'stage=2;env=env-meadow;hour=11;season=off;visitors=none;wander=off');
  await page.waitForTimeout(2500);
  const cam = await settledCamera(page);
  const home = await fade(page);
  expect(home.on).toBe(1);
  expect(home.items).toBeGreaterThan(10);
  // the companion at home: nothing stands in front of its face (the everyday programs, no discard)
  expect(home.fading).toBe(0);
  // the twins compiled ahead of their first use
  await expect.poll(async () => (await fade(page)).warmed, { timeout: 10_000 }).toBeGreaterThan(0);

  // a face straight behind the mailbox, along the camera's line through it
  const box = [1.25, 0.52, 1.75];
  const face = box.map((v, i) => v + (v - cam[i]!) * 0.35);
  await qa(page, `faceAt=${face.map((v) => v.toFixed(3)).join(':')}:0.16`);
  await page.waitForTimeout(700);
  const behind = await fade(page);
  expect(behind.names).toContain('mailbox/mailbox');
  // Mallow's own body, leaves, arms and ink are not kit materials: never in the list
  for (const n of behind.names) expect(n, n).not.toMatch(/^(body|leaf|arm|head)/);
  const at = await diag<{ x: number; y: number }>(page, `project(${box.join(',')})`);
  const faded = await coral(page, at);
  await qa(page, 'fade=0');
  await page.waitForTimeout(500);
  const plain = await coral(page, at);
  // (measured: most of the mailbox's coral goes with the dither, a faint ghost stays)
  expect(plain).toBeGreaterThan(40);
  expect(faded).toBeLessThan(plain * 0.55);
  // back to the companion's own face: nothing fades again
  await qa(page, 'fade=1;faceAt=');
  await page.waitForTimeout(600);
  expect((await fade(page)).fading).toBe(0);
});

test('no prop fades in an ordinary Home view of any place', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openSeeded(page, seedEntries({ days: 12, stage: 3 }));
  for (const env of ['env-meadow', 'env-woodland', 'env-blossom', 'env-prism']) {
    await qa(page, `stage=3;env=${env};hour=11;season=off;wander=off;visitors=none`);
    await page.waitForTimeout(1800);
    const f = await fade(page);
    expect(f.fading, `${env}: ${f.names.join(', ')}`).toBe(0);
  }
  expect(errors).toEqual([]);
});
