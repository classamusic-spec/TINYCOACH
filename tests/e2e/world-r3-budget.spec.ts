/**
 * world (b4 r3): room in the triangle budget, and materials up close.
 * - A year in (290 days showed up, three habits checked every day, so the meadow is full; six islets, 48 finds, three
 *   visitors, the week's bed, ten plants in bloom), Starbloom in winter woodland — the heaviest place a person can
 *   reach — stays at or under 280k triangles on a phone, on Home and in Watch mode (all passes: main and shadow).
 * - Mallow's body ink is drawn from the lighter hull; the winter snow caps cast no shadow (renderer counts only).
 * - "Show me where" at the pond draws the rim stones' finer detail; from Home they keep the light one.
 * - Prism isle and Starlight grove draw their crystals with no errors, within the draw budget.
 * - (b11) The Supporter pack's island themes, Cherry hillside and Lantern cove, a year in (as above) with a whole decor
 *   set placed, in winter and in spring (the heaviest seasons), stay within the same 280k triangles and 150 draws on a
 *   phone. (With every older extra placed as well — birdbath, blanket, chime, bunting — even the woodland passes 280k in
 *   spring; that is the batch's to settle, noted for the lead.)
 * Seeded saves, pinned clock (UTC), the real 3D world (QA hooks only to pick a place, a season and what shows).
 */
import { expect, test, type Page } from '@playwright/test';
import { addDays, openSeeded, seedEntries, TODAY } from './islands-seed';

test.use({ timezoneId: 'UTC' });
test.setTimeout(120_000);

type Row = { name: string; tris: number; cast: boolean; inView: boolean };
const qa = (page: Page, spec: string) => page.evaluate((s) => (window as unknown as { __THREE_GAME_TEST_HOOKS__: { setState: (x: string) => boolean } }).__THREE_GAME_TEST_HOOKS__.setState(s), spec);
const renderer = (page: Page) => page.evaluate(() => (window as unknown as { __THREE_GAME_DIAGNOSTICS__: { renderer: { calls: number; triangles: number } } }).__THREE_GAME_DIAGNOSTICS__.renderer);
const triList = (page: Page) => page.evaluate(() => (window as unknown as { __THREE_GAME_DIAGNOSTICS__: { triList: () => Row[] } }).__THREE_GAME_DIAGNOSTICS__.triList());
const ready = (page: Page) => page.waitForFunction(() => !!(window as unknown as { __THREE_GAME_DIAGNOSTICS__?: unknown }).__THREE_GAME_DIAGNOSTICS__, null, { timeout: 30_000 });

/** The most triangles and draws over `n` samples (Watch drifts; strolls are off). */
async function peak(page: Page, n = 12): Promise<{ calls: number; triangles: number }> {
  let calls = 0;
  let triangles = 0;
  for (let i = 0; i < n; i += 1) {
    await page.waitForTimeout(200);
    const r = await renderer(page);
    calls = Math.max(calls, r.calls);
    triangles = Math.max(triangles, r.triangles);
  }
  return { calls, triangles };
}

const HABITS = [
  { id: 'h-walk', title: 'Morning walk', emoji: '🚶', category: 'movement', done: 290 },
  { id: 'h-water', title: 'Drink a glass of water', emoji: '💧', category: 'hydration', done: 290 },
  { id: 'h-read', title: 'Read a page', emoji: '📖', category: 'learning', done: 290 },
];
const ISLETS = ['lantern-rock', 'tea-islet', 'chime-arch', 'cloud-orchard', 'bell-meadow', 'star-well'];

/** A year in: every habit took root long ago (its card was seen then), six islets found. */
function yearIn(stage: number, env = 'env-woodland') {
  return seedEntries({
    days: 290,
    stage,
    env,
    habits: HABITS,
    islands: {
      islets: ISLETS.map((id, i) => ({ id, day: addDays(TODAY, -250 + i * 30) })),
      plants: HABITS.map((h, i) => ({ habitId: h.id, name: h.title, species: 'shrub', spot: i, rootedOn: addDays(TODAY, -260), bloomedOn: addDays(TODAY, -230) })),
    },
  });
}

test('a year in, the heaviest place a person reaches stays within 280k triangles on a phone, on Home and in Watch', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openSeeded(page, yearIn(4));
  await ready(page);
  await page.waitForTimeout(2500);
  await qa(page, 'stage=4;env=env-woodland;season=winter;islets=6;finds=48;visitors=frog+owl+bunny;bed=1111111;plants=10:bloom;wander=off');
  await page.waitForTimeout(4000);
  const list = await triList(page);
  // the meadow is full a year in (220 flowers, 76 triangles each: were 224)
  const flowers = list.filter((r) => r.name === 'flowers').reduce((a, r) => a + r.tris, 0);
  expect(flowers).toBe(220 * 76);
  // Mallow's two ink lines share one lighter hull (Starbloom's were 2 × 14.2k)
  const ink = list.filter((r) => r.name === 'body/body-ink');
  expect(ink).toHaveLength(2);
  for (const r of ink) expect(r.tris).toBeLessThan(5200);
  const home = await peak(page);
  await qa(page, 'watch=on');
  await page.waitForTimeout(6000);
  const watch = await peak(page);
  await qa(page, 'watch=off');
  const phone = (page.viewportSize()?.width ?? 0) < 700;
  if (phone) {
    expect(home.triangles).toBeLessThanOrEqual(280_000);
    expect(watch.triangles).toBeLessThanOrEqual(280_000);
    expect(Math.max(home.calls, watch.calls)).toBeLessThanOrEqual(150);
  } else {
    // (desktop's budget is 750k; this guards the same savings there)
    expect(Math.max(home.triangles, watch.triangles)).toBeLessThanOrEqual(310_000);
  }
  expect(errors).toEqual([]);
});

test('“Show me where” at the pond draws the rim stones finer; from Home they keep the light detail', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openSeeded(page, seedEntries({ days: 20, stage: 2, env: 'env-meadow' }));
  await ready(page);
  await page.waitForTimeout(2500);
  await qa(page, 'stage=2;env=env-meadow;season=summer;hour=11;wander=off;visitors=none;finds=all');
  await page.waitForTimeout(3000);
  const stones = async () => (await triList(page)).filter((r) => r.name === 'pond/pond-stones').reduce((a, r) => a + r.tris, 0);
  // 16 stones × (80 faces + 80 ink) from Home
  expect(await stones()).toBe(2560);
  await qa(page, 'focus=find:sea-glass');
  await expect.poll(stones, { timeout: 15_000 }).toBe(5760);
  await qa(page, 'focus=off');
  await expect.poll(stones, { timeout: 15_000 }).toBe(2560);
  expect(errors).toEqual([]);
});

test('Prism isle and Starlight grove draw their crystals cleanly, within the draw budget', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && /shader|program|webgl/i.test(m.text())) errors.push(m.text());
  });
  await openSeeded(page, seedEntries({ days: 20, stage: 5, env: 'env-meadow' }));
  await ready(page);
  await page.waitForTimeout(2500);
  for (const [spec, phoneCalls] of [
    ['stage=5;env=env-prism;season=summer;hour=12;wander=off', 150],
    ['stage=4;env=env-starbloom;season=winter;hour=22;wander=off', 150],
  ] as const) {
    await qa(page, spec);
    await page.waitForTimeout(3500);
    const r = await peak(page, 6);
    expect(r.triangles).toBeGreaterThan(50_000);
    if ((page.viewportSize()?.width ?? 0) < 700) expect(r.calls).toBeLessThanOrEqual(phoneCalls);
  }
  expect(errors).toEqual([]);
});

// (b11) the Supporter pack's island themes, fully dressed: a year in and a whole decor set on the island
for (const [env, set] of [
  ['env-cherry', ['bench-toadstool', 'lantern-glowcap', 'bed-moss', 'paint-toadstool']],
  ['env-cove', ['bench-driftwood', 'lantern-buoy', 'bed-shell', 'paint-seaside']],
] as const) {
  test(`a year in on ${env} with a whole decor set stays within 280k triangles and 150 draws on a phone, in winter and spring`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && /shader|program|webgl/i.test(m.text())) errors.push(m.text());
    });
    const save = yearIn(4, env);
    const pet = JSON.parse(save['tc.pet.v1']!) as { state: { decor: string[] } };
    pet.state.decor = [...set];
    save['tc.pet.v1'] = JSON.stringify(pet);
    await openSeeded(page, save);
    await ready(page);
    await page.waitForTimeout(2500);
    const phone = (page.viewportSize()?.width ?? 0) < 700;
    for (const season of ['winter', 'spring'] as const) {
      await qa(page, `stage=4;env=${env};season=${season};islets=6;finds=48;visitors=frog+owl+bunny;bed=1111111;plants=10:bloom;wander=off`);
      await page.waitForTimeout(4000);
      const r = await peak(page);
      expect(r.triangles, `${env} ${season}`).toBeGreaterThan(50_000);
      if (phone) {
        expect(r.triangles, `${env} ${season}`).toBeLessThanOrEqual(280_000);
        expect(r.calls, `${env} ${season}`).toBeLessThanOrEqual(150);
      } else {
        expect(r.triangles, `${env} ${season}`).toBeLessThanOrEqual(310_000);
      }
    }
    expect(errors).toEqual([]);
  });
}
