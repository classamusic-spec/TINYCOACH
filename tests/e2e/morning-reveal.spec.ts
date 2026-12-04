/**
 * b7 morning: the morning reveal. The first calm open of a day shows what changed on the island overnight — one line
 * from Mallow and a camera beat — and holds the stage until it ends: a moment due the same morning (here the 50 days
 * together card) waits its turn until after it. A second open that day shows nothing. The island's weather can be
 * forced for a QA still (`weather=<kind>`), and the reveal previewed (`__TC_MOMENTS__.morning(kind)`). (b7 audit) The
 * reveal's line replaces an idle thought cleanly: the thought steps out first, never text over text.
 */
import { expect, test, type Page } from '@playwright/test';
import { MORNING_MAILBOX, MORNING_SMALL, MORNING_WEATHER } from '../../src/features/home/lines/morning';

const TODAY = '2026-12-09';
const NOW = new Date(`${TODAY}T15:00:00Z`);
const add = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const LINES = [...Object.values(MORNING_WEATHER).flat(), ...Object.values(MORNING_SMALL).flat(), ...MORNING_MAILBOX];
/** The reveal holds the stage this long (moments/MorningReveal.tsx REVEAL_CLAIM_MS; a still frame is shorter). */
const REVEAL_CLAIM_MS = 3800;

test.use({ timezoneId: 'UTC' });

/** A garden hatched 49 days ago (so 50 days together today), last here yesterday, the reveal not yet shown today. */
function seed(): Record<string, string> {
  const env = (state: unknown, version: number) => JSON.stringify({ state, version });
  const hatchDay = add(TODAY, -49);
  const showed = Array.from({ length: 12 }, (_, i) => add(TODAY, -12 + i));
  const completions: Record<string, unknown> = {};
  for (const d of showed) completions[`habit:h-water:${d}`] = { key: `habit:h-water:${d}`, habitId: 'h-water', dateKey: d, at: `${d}T12:00:00.000Z`, xp: 5, lowEnergy: false };
  return {
    'tc.disclosure.v1': env({ all: true }, 1),
    'tc.profile.v1': env({ onboarded: true, demo: false, displayName: 'Sam', petName: 'Mallow', goals: [], wantsLittleSprouts: false, tutorialDone: true, createdAt: `${hatchDay}T09:00:00.000Z`, consents: [], lastActiveDay: add(TODAY, -1), welcomedOn: null, gentleUntil: null }, 1),
    'tc.progress.v1': env({ hatched: true, stage: 2, xpTotal: 120, dew: 20, awards: {}, claimedLevel: 3, pendingEvolution: null, evolutionHistory: [{ stage: 1, at: `${hatchDay}T12:00:00.000Z`, xp: 0 }, { stage: 2, at: `${add(hatchDay, 4)}T12:00:00.000Z`, xp: 40 }], sunbeam: {}, postcards: [], history: [], deckSeed: 'morning-reveal', showedUpDays: showed }, 3),
    'tc.pet.v1': env({ joy: 4, joyUpdatedAt: NOW.getTime(), lastCare: {}, careCount: 3, asleep: false, wokeAt: 0, owned: ['env-meadow'], equippedHat: null, environment: 'env-meadow', decor: [] }, 1),
    'tc.habits.v1': env({ habits: [{ id: 'h-water', title: 'Drink water', emoji: '💧', category: 'hydration', size: 'small', timeOfDay: 'anytime', schedule: { kind: 'daily' }, steps: [], archived: false, createdAt: `${hatchDay}T09:00:00.000Z`, order: 0 }], completions, stepChecks: {}, restDays: [] }, 1),
    'tc.memories.v1': env({ notes: [], themes: [], weekCardWeek: add(TODAY, -2) }, 1),
    'tc.moments.v1': env({ celebrated: [], anniversaries: [] }, 1),
    'tc.visitors.v1': env({ firstVisits: {}, greeted: [] }, 2),
  };
}

async function open(page: Page, save: Record<string, string> | null) {
  await page.clock.install({ time: NOW });
  await page.addInitScript(() => sessionStorage.setItem('tc.splash.seen', '1'));
  if (save) {
    await page.goto('/legal/terms');
    await page.evaluate((s) => {
      localStorage.clear();
      for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v);
    }, save);
  }
  await page.goto('/');
  await page.waitForFunction(() => !!(window as unknown as { __THREE_GAME_DIAGNOSTICS__?: unknown }).__THREE_GAME_DIAGNOSTICS__, null, { timeout: 30_000 });
}

/** The turns given so far, [id, Date.now()] (moments/sequence.ts). */
const turns = (page: Page) => page.evaluate(() => ((window as unknown as { __TC_SEQUENCE__: () => { log: [string, number][] } }).__TC_SEQUENCE__().log));
/** The line Mallow says now (screen readers hear it: ThoughtBubble's live region). */
const line = (page: Page) => page.evaluate(() => document.querySelector('p.sr-only[aria-live="polite"]')?.textContent ?? '');
const beat = (page: Page) => page.evaluate(() => (window as unknown as { __THREE_GAME_DIAGNOSTICS__: { weather: { morning: { beat: { n: number } } } } }).__THREE_GAME_DIAGNOSTICS__.weather.morning.beat);

test('the first open of a day shows the morning reveal, and nothing else until it ends; a second open that day doesn’t', async ({ page }) => {
  await open(page, seed());
  // the reveal takes the first turn of the day, says one line from its pools and plays a camera beat
  await expect.poll(async () => (await turns(page)).map(([id]) => id), { timeout: 25_000 }).toContain('morning');
  expect((await turns(page))[0]![0]).toBe('morning');
  await expect.poll(() => line(page), { timeout: 5_000 }).toMatch(new RegExp(`^(${LINES.map((l) => l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})$`));
  expect((await beat(page)).n).toBeGreaterThanOrEqual(1);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tc.moments.v1') ?? '{}').state?.morningOn)).toBe(TODAY);
  // the day's other news waits until the reveal has ended (and a calm gap): the 50 days together card comes after it
  await expect(page.getByRole('alertdialog', { name: '50 days together' })).toBeVisible({ timeout: 25_000 });
  const log = await turns(page);
  const at = (id: string) => log.find(([x]) => x === id)?.[1] ?? NaN;
  expect(log.map(([id]) => id).slice(0, 2)).toEqual(['morning', 'anniversary']);
  expect(at('anniversary') - at('morning')).toBeGreaterThanOrEqual(REVEAL_CLAIM_MS);
  await page.getByRole('button', { name: 'Thank you, Mallow' }).click();
  await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-morning-reveal-after.png` });

  // a second open the same day: no reveal
  await page.reload();
  await page.waitForFunction(() => !!(window as unknown as { __THREE_GAME_DIAGNOSTICS__?: unknown }).__THREE_GAME_DIAGNOSTICS__, null, { timeout: 30_000 });
  await page.waitForTimeout(9000);
  expect((await turns(page)).map(([id]) => id)).not.toContain('morning');
  expect(LINES).not.toContain(await line(page));
});

test('the island’s weather for a QA still, and the reveal previewed: rain, framed in the sky, Mallow looking up', async ({ page }) => {
  const save = seed();
  save['tc.moments.v1'] = JSON.stringify({ state: { celebrated: [], anniversaries: [50, 100, 200, 365], morningOn: TODAY }, version: 1 });
  await open(page, save);
  await page.evaluate(() => (window as unknown as { __THREE_GAME_TEST_HOOKS__: { setState: (s: string) => void } }).__THREE_GAME_TEST_HOOKS__.setState('weather=rain'));
  const wx = () => page.evaluate(() => (window as unknown as { __THREE_GAME_DIAGNOSTICS__: { weather: { kind: string; weights: Record<string, number>; skyBeat: boolean; morning: { lastReact: string | null } } } }).__THREE_GAME_DIAGNOSTICS__.weather);
  await expect.poll(async () => (await wx()).weights.rain, { timeout: 8_000 }).toBeGreaterThan(0.6);
  expect((await wx()).kind).toBe('rain');
  // the rain is one more draw at most, and no triangles
  const shown = await page.evaluate(() => (window as unknown as { __TC_MOMENTS__: { morning: (k?: string) => { kind: string; line: string } | null } }).__TC_MOMENTS__.morning('weather'));
  expect(shown?.kind).toBe('weather');
  expect(MORNING_WEATHER.rain).toContain(shown?.line);
  await expect.poll(async () => (await wx()).skyBeat, { timeout: 3_000 }).toBe(true);
  await expect.poll(() => line(page), { timeout: 3_000 }).toBe(shown?.line);
  await expect.poll(async () => (await wx()).morning.lastReact, { timeout: 3_000 }).toBe('look-up');
  await page.waitForTimeout(900);
  await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-morning-rain-beat.png` });
  // the beat ends by itself and the camera glides home
  await expect.poll(async () => (await wx()).skyBeat, { timeout: 6_000 }).toBe(false);
});

test('the reveal’s line replaces an idle thought cleanly: the thought steps out, then the line comes — never text over text (b7 audit)', async ({ page }) => {
  // (today's reveal already shown, every visitor met and the 50 days card seen: a quiet Home with only idle thoughts)
  const save = seed();
  const env = (state: unknown, version: number) => JSON.stringify({ state, version });
  const all = ['frog', 'owl', 'hedgehog', 'songbird', 'bunny', 'ladybug', 'snail'];
  save['tc.moments.v1'] = env({ celebrated: [], anniversaries: [50, 100, 200, 365], morningOn: TODAY }, 1);
  save['tc.visitors.v1'] = env({ firstVisits: Object.fromEntries(all.map((v) => [v, add(TODAY, -5)])), greeted: all }, 2);
  await open(page, save);
  // an idle thought on screen (a bubble screen readers don't hear)
  await page.waitForFunction(
    () => {
      const live = document.querySelector('main div.fixed.inset-0.z-20 > p.sr-only[aria-live="polite"]');
      const b = live && [...live.parentElement!.children].find((e) => e !== live && +getComputedStyle(e).opacity > 0.95);
      return !!b && live!.textContent === '';
    },
    null,
    { timeout: 40_000, polling: 50 },
  );
  // the reveal now; every frame until its line has settled: how long two different texts were on screen at once
  const out = await page.evaluate(async () => {
    const live = document.querySelector('main div.fixed.inset-0.z-20 > p.sr-only[aria-live="polite"]')!;
    const host = live.parentElement!;
    const idle = [...host.children].find((e) => e !== live)?.textContent ?? '';
    const r = (window as unknown as { __TC_MOMENTS__: { morning: (k?: string) => { line: string } | null } }).__TC_MOMENTS__.morning();
    const t0 = performance.now();
    let both = 0;
    let last = t0;
    let lineSeen = false;
    while (performance.now() - t0 < 2500) {
      await new Promise((res) => requestAnimationFrame(res));
      const now = performance.now();
      const shown = [...host.children].filter((e) => e !== live && +getComputedStyle(e).opacity > 0.04).map((e) => e.textContent ?? '');
      if (new Set(shown).size > 1) both += now - last;
      if (shown.includes(r?.line ?? '-')) lineSeen = true;
      last = now;
    }
    return { idle, line: r?.line ?? null, both: Math.round(both), lineSeen };
  });
  expect(out.line).not.toBeNull();
  expect(out.idle).not.toBe(out.line);
  expect(out.lineSeen).toBe(true);
  expect(out.both).toBe(0);
});
