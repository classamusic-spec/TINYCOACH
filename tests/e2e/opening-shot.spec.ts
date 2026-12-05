/**
 * Opening (splash v4 + the first-run establishing shot): the splash still lifts by itself within D-060's bounds, the
 * world's camera descends from the clouds only on a first run (diagnostics: `__THREE_GAME_DIAGNOSTICS__.intro`,
 * camera height over time), a tap on the intro card hurries it, and reduced motion gets no flight.
 */
import { expect, test, type Page } from '@playwright/test';

type Sample = { t: number; kind: string; phase: string; y: number; s: number; hurried: boolean };
type Marks = { splash?: number; inert?: number; lift?: number; gone?: number };

/** Before the app loads: record the splash's lift (from #root's inert) and sample the intro diagnostics every 50 ms. */
async function record(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __marks: Marks; __intro: Sample[]; __THREE_GAME_DIAGNOSTICS__?: { intro?: { kind: string; phase: string; camera: { y: number }; progress: number; hurried: boolean } } };
    type Marks = { splash?: number; inert?: number; lift?: number; gone?: number };
    type Sample = { t: number; kind: string; phase: string; y: number; s: number; hurried: boolean };
    const marks: Marks = (w.__marks = {});
    const samples: Sample[] = (w.__intro = []);
    const now = () => Math.round(performance.now());
    new MutationObserver(() => {
      const root = document.getElementById('root');
      const el = document.querySelector('[role="status"][aria-label="Loading Mallow Days"]');
      if (el && marks.splash == null) marks.splash = now();
      // the app behind is inert while the splash shows; the lift is the moment it comes back
      if (root?.hasAttribute('inert') && marks.inert == null) marks.inert = now();
      if (marks.inert != null && root && !root.hasAttribute('inert') && marks.lift == null) marks.lift = now();
      if (marks.splash != null && !el && marks.gone == null) marks.gone = now();
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['inert'] });
    const tick = () => {
      const i = w.__THREE_GAME_DIAGNOSTICS__?.intro;
      if (i) samples.push({ t: now(), kind: i.kind, phase: i.phase, y: i.camera.y, s: i.progress, hurried: i.hurried });
      if (performance.now() < 30_000) setTimeout(tick, 50);
    };
    setTimeout(tick, 50);
  });
}

const marks = (page: Page) => page.evaluate(() => (window as unknown as { __marks: Marks }).__marks);
const samples = (page: Page) => page.evaluate(() => (window as unknown as { __intro: Sample[] }).__intro);
const intro = (page: Page) => page.evaluate(() => (window as unknown as { __THREE_GAME_DIAGNOSTICS__?: { intro?: { kind: string; phase: string; hurried: boolean } } }).__THREE_GAME_DIAGNOSTICS__?.intro ?? null);

/** Someone with a hatched companion, seen today (no welcome-back on the way in). */
async function seedReturning(page: Page) {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('tc.e2e.seeded')) return;
    sessionStorage.setItem('tc.e2e.seeded', '1');
    const pad = (n: number) => String(n).padStart(2, '0');
    const d = new Date();
    const today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const at = d.toISOString();
    const put = (k: string, state: unknown, version = 1) => localStorage.setItem(k, JSON.stringify({ state, version }));
    put('tc.profile.v1', { onboarded: true, demo: false, displayName: 'Sam', petName: 'Mallow', goals: ['selfcare'], wantsLittleSprouts: false, tutorialDone: true, createdAt: at, consents: [], lastActiveDay: today, welcomedOn: null, gentleUntil: null });
    put('tc.progress.v1', { hatched: true, stage: 2, xpTotal: 5, dew: 1, awards: {}, claimedLevel: 1, pendingEvolution: null, evolutionHistory: [], sunbeam: {}, postcards: [], history: [], deckSeed: 'e2eseed', showedUpDays: [today] }, 3);
    put('tc.pet.v1', { joy: 3, joyUpdatedAt: Date.now(), lastCare: {}, careCount: 0, asleep: false, wokeAt: Date.now(), owned: ['env-meadow'], equippedHat: null, environment: 'env-meadow', decor: [] });
  });
}

test.beforeEach(async ({ page }) => {
  // midday, so the island is awake and lit the same way on every run
  await page.clock.setFixedTime(new Date(2026, 11, 2, 12, 30));
  await record(page);
});

test('first run: the splash lifts by itself within its bounds, then the camera descends from the clouds once', async ({ page }) => {
  await page.goto('/welcome');
  const splash = page.getByRole('status', { name: 'Loading Mallow Days' });
  await expect(splash).toBeVisible();
  await expect(splash).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByRole('region', { name: 'Welcome to Mallow Days' })).toBeVisible();
  const m = await marks(page);
  // D-060, unchanged: never before the first run's 1400 ms minimum; the soft cap (4.5 s) at the latest once the
  // screen exists; the hand-off itself is 820 ms
  expect(m.lift! - m.splash!).toBeGreaterThanOrEqual(1390);
  expect(m.lift! - m.splash!).toBeLessThan(4500 + 700);
  expect(m.gone! - m.lift!).toBeLessThan(820 + 400);

  // the establishing shot: high in the clouds while the splash is up, then down to today's framing
  await expect.poll(async () => (await intro(page))?.phase, { timeout: 15_000 }).toBe('done');
  const s = await samples(page);
  const shot = s.filter((x) => x.kind === 'shot');
  expect(shot.length).toBeGreaterThan(10);
  const held = shot.filter((x) => x.phase === 'hold');
  const ran = shot.filter((x) => x.phase === 'run');
  expect(ran.length).toBeGreaterThan(5);
  const start = (held[0] ?? ran[0])!.y;
  const end = s[s.length - 1]!.y;
  expect(start).toBeGreaterThan(end + 8); // starts well above the island
  // while the splash was up, the camera waited at the start; it moved off as the splash lifted
  if (held.length) expect(held[held.length - 1]!.t).toBeLessThanOrEqual(m.lift! + 400);
  // it only goes down, and gently (no jumps between samples)
  for (let i = 1; i < ran.length; i += 1) {
    expect(ran[i]!.y).toBeLessThanOrEqual(ran[i - 1]!.y + 0.05);
    expect(ran[i - 1]!.y - ran[i]!.y).toBeLessThan(3.5);
  }
  expect(ran.some((x) => x.y < start - 2 && x.y > end + 2)).toBe(true); // a descent, not a cut
  // the card was usable the whole time: Next works right away
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByRole('heading', { name: /forms to discover/ })).toBeVisible();

  // a reload in the same session (no splash) never replays it
  await page.reload();
  await expect(page.getByRole('region', { name: 'Welcome to Mallow Days' })).toBeVisible();
  await expect.poll(async () => (await intro(page))?.kind, { timeout: 15_000 }).toBe('none');
  await page.waitForTimeout(1500);
  const again = await samples(page);
  expect(Math.max(...again.map((x) => x.y))).toBeLessThan(end + 3);
});

test('a tap on the first card hurries the descent to its end', async ({ page }) => {
  await page.goto('/welcome');
  await expect.poll(async () => (await intro(page))?.phase, { timeout: 15_000 }).toBe('run');
  await page.waitForTimeout(300);
  // (timed from just before the tap: with the hurry the rest can end before a round trip would report the click)
  const tapped = await page.evaluate(() => Math.round(performance.now()));
  await page.getByRole('button', { name: 'Next' }).click();
  await expect.poll(async () => (await intro(page))?.phase, { timeout: 5_000 }).toBe('done');
  await page.waitForTimeout(200);
  const s = await samples(page);
  const done = s.find((x) => x.phase === 'done' && x.t >= tapped);
  expect(done?.hurried).toBe(true);
  // the rest of a ~3 s descent finished in well under its own time
  expect(done!.t - tapped).toBeLessThan(1800);
  await expect(page.getByRole('heading', { name: /forms to discover/ })).toBeVisible();
});

test('a fresh Home Screen app offers the transfer code only once the camera has landed on the island', async ({ page }) => {
  // (owner, 2026-12-03: the card covered the whole zoom; features/safety/openingClear.ts)
  await page.addInitScript(() => {
    const real = window.matchMedia.bind(window);
    window.matchMedia = (q: string) =>
      q.includes('display-mode: standalone') ? ({ matches: true, media: q, addEventListener() {}, removeEventListener() {} } as unknown as MediaQueryList) : real(q);
    // when the card first shows, and the opening's phase at that moment
    const w = window as unknown as { __card?: { t: number; phase: string }; __THREE_GAME_DIAGNOSTICS__?: { intro?: { phase: string } } };
    const tick = () => {
      const shown = [...document.querySelectorAll('[role="alertdialog"]')].some((d) => d.textContent?.includes('Already growing a garden?'));
      if (!w.__card && shown) w.__card ={ t: Math.round(performance.now()), phase: w.__THREE_GAME_DIAGNOSTICS__?.intro?.phase ?? 'none' };
      if (!w.__card && performance.now() < 30_000) setTimeout(tick, 25);
    };
    setTimeout(tick, 25);
  });
  await page.goto('/welcome');
  const card = page.getByRole('alertdialog', { name: 'Already growing a garden?' });
  await expect(card).toBeVisible({ timeout: 20_000 });
  const first = await page.evaluate(() => (window as unknown as { __card: { t: number; phase: string } }).__card);
  const s = await samples(page);
  // the zoom played in full, with nothing over it
  expect(s.filter((x) => x.kind === 'shot' && x.phase === 'run').length).toBeGreaterThan(5);
  expect(first.phase).toBe('done');
  const landed = s.find((x) => x.kind === 'shot' && x.phase === 'done');
  expect(landed).toBeTruthy();
  // a short beat after the landing (0.8 s; samples are 50 ms apart), not seconds later
  expect(first.t - landed!.t).toBeGreaterThanOrEqual(600);
  expect(first.t - landed!.t).toBeLessThan(2500);
  await expect(card.getByLabel('Transfer code')).toBeVisible();
});

test('returning: no flight, only a short settle into Home', async ({ page }) => {
  await seedReturning(page);
  await page.goto('/');
  const splash = page.getByRole('status', { name: 'Loading Mallow Days' });
  await expect(splash).toHaveCount(0, { timeout: 15_000 });
  const m = await marks(page);
  expect(m.lift! - m.splash!).toBeGreaterThanOrEqual(340); // the returning minimum, unchanged
  expect(m.gone! - m.lift!).toBeLessThan(480 + 400);
  await expect.poll(async () => (await intro(page))?.phase, { timeout: 15_000 }).toBe('done');
  await page.waitForTimeout(800);
  const s = await samples(page);
  expect(s.some((x) => x.kind === 'shot')).toBe(false);
  const ys = s.filter((x) => x.kind !== 'pending').map((x) => x.y);
  const end = ys[ys.length - 1]!;
  // never high in the clouds: at most the settle's few percent above Home's framing
  expect(Math.max(...ys)).toBeLessThan(end * 1.25 + 0.3);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('the still splash and its crossfade, and no flight at all', async ({ page }) => {
    await page.goto('/welcome');
    const splash = page.getByRole('status', { name: 'Loading Mallow Days' });
    await expect(splash).toHaveCount(0, { timeout: 15_000 });
    const m = await marks(page);
    expect(m.lift! - m.splash!).toBeGreaterThanOrEqual(690); // reduced motion's first-run minimum, unchanged
    await expect.poll(async () => (await intro(page))?.kind, { timeout: 15_000 }).toBe('none');
    await page.waitForTimeout(1200);
    const s = await samples(page);
    const ys = s.filter((x) => x.kind !== 'pending').map((x) => x.y);
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(0.3); // framings snap: the camera never travels
    await expect(page.getByRole('region', { name: 'Welcome to Mallow Days' })).toBeVisible();
  });
});
