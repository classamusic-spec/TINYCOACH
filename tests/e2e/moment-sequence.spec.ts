/**
 * Moment batch (retention 5b): one celebration at a time. A save one day before an evolution, with one habit planned,
 * so a single tiny step brings everything at once: the evolution, the full Sunbeam (its postcard), and the day's bag.
 * They must come one at a time, with calm gaps between them, and after "Wonderful!" the new form's place breathes for
 * at least 6 s with nothing on top. The page itself records what is on screen every 100 ms, so the test reads a
 * timeline instead of racing the cards.
 *
 * The form thresholds are read from the running app (src/game/rules/evolution.ts), so the save stays "one day before"
 * whatever the evolution's pacing is.
 */
import { expect, test, type Page } from '@playwright/test';

const TODAY = '2026-12-03';
const NOW = new Date(`${TODAY}T10:00:00Z`);
const add = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const ending = (n: number, last: string) => Array.from({ length: n }, (_, i) => add(last, -(n - 1 - i)));
const VISITORS = ['frog', 'owl', 'hedgehog', 'songbird', 'bunny', 'ladybug', 'snail'];

test.use({ timezoneId: 'UTC' });

/** A garden in form `stage`, `days` days showed up (ending yesterday), one daily habit not yet done today. */
function seed(stage: number, days: number): Record<string, string> {
  const env = (state: unknown, version: number) => JSON.stringify({ state, version });
  const showed = ending(days, add(TODAY, -1));
  const completions: Record<string, unknown> = {};
  for (const d of showed) completions[`habit:h-water:${d}`] = { key: `habit:h-water:${d}`, habitId: 'h-water', dateKey: d, at: `${d}T12:00:00.000Z`, xp: 5, lowEnergy: false };
  return {
    'tc.disclosure.v1': env({ all: true }, 1),
    'tc.profile.v1': env({ onboarded: true, demo: false, displayName: 'Sam', petName: 'Mallow', goals: [], wantsLittleSprouts: false, tutorialDone: true, createdAt: `${showed[0]}T09:00:00.000Z`, consents: [], lastActiveDay: add(TODAY, -1), welcomedOn: null, gentleUntil: null }, 1),
    'tc.progress.v1': env(
      {
        hatched: true,
        stage,
        xpTotal: 40,
        dew: 20,
        awards: {},
        claimedLevel: 1,
        pendingEvolution: null,
        evolutionHistory: Array.from({ length: stage }, (_, i) => ({ stage: i + 1, at: `${showed[Math.min(showed.length - 1, i)]}T12:00:00.000Z`, xp: 0 })),
        sunbeam: {},
        postcards: [],
        history: [],
        deckSeed: 'moment-sequence',
        showedUpDays: showed,
      },
      3,
    ),
    'tc.pet.v1': env({ joy: 4, joyUpdatedAt: NOW.getTime(), lastCare: {}, careCount: 3, asleep: false, wokeAt: 0, owned: ['env-meadow'], equippedHat: null, environment: 'env-meadow', decor: [] }, 1),
    'tc.habits.v1': env({ habits: [{ id: 'h-water', title: 'Drink water', emoji: '💧', category: 'hydration', size: 'small', timeOfDay: 'anytime', schedule: { kind: 'daily' }, steps: [], archived: false, createdAt: `${showed[0]}T09:00:00.000Z`, order: 0 }], completions, stepChecks: {}, restDays: [] }, 1),
    'tc.memories.v1': env({ notes: [], themes: [], weekCardWeek: add(TODAY, -3) }, 1),
    'tc.moments.v1': env({ celebrated: [], anniversaries: [50, 100, 200, 365] }, 1),
    'tc.visitors.v1': env({ firstVisits: Object.fromEntries(VISITORS.map((v) => [v, add(TODAY, -20)])), greeted: VISITORS }, 2),
  };
}

/**
 * What the page sees: every 100 ms, the open cards (their names), the toast on show and the evolution's caption. The
 * toast is read from the app's own toast store (the newest one is what Home shows): under the test's fake clock the
 * toasts' fade in and out lag behind, so their opacity can't say what is showing.
 */
async function startRecording(page: Page) {
  await page.evaluate(async () => {
    const store = (await import('/src/design-system/feedback.tsx')) as { useToasts: { getState: () => { toasts: { title: string; body?: string; actionLabel?: string }[] } } };
    const w = window as unknown as { __seen: { t: number; dialogs: string[]; toasts: string[]; growing: boolean }[] };
    w.__seen = [];
    const t0 = performance.now();
    const name = (el: Element) => {
      const id = el.getAttribute('aria-labelledby')?.split(' ')[0];
      return (id ? document.getElementById(id)?.textContent : el.getAttribute('aria-label')) ?? el.textContent?.slice(0, 40) ?? '';
    };
    // (only what can be seen: a toast or card on its way out stays in the page, fading, for a moment)
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && Number.parseFloat(getComputedStyle(el).opacity) > 0.35;
    };
    window.setInterval(() => {
      const dialogs = [...document.querySelectorAll('[role="dialog"], [role="alertdialog"]')].filter((el) => !el.closest('[inert]') && visible(el)).map((el) => name(el).trim());
      const toasts = store.useToasts.getState().toasts.slice(-1).map((t) => `${t.title} ${t.body ?? ''}${t.actionLabel === 'Undo' ? ' Undo' : ''}`.trim());
      const growing = /is growing…/.test(document.body.textContent ?? '');
      w.__seen.push({ t: Math.round(performance.now() - t0), dialogs, toasts, growing });
    }, 100);
  });
}

test('one step that brings an evolution, a full Sunbeam and a packed bag: one celebration at a time, with calm gaps', async ({ page }) => {
  test.setTimeout(240_000);
  await page.addInitScript(() => sessionStorage.setItem('tc.splash.seen', '1'));
  await page.clock.install({ time: NOW });
  await page.goto('/legal/terms');
  // one day before the next form, whatever the pacing (Sprout → Budling)
  const minDays = await page.evaluate(async () => (await import('/src/game/rules/evolution.ts')).STAGES.map((s: { minDays: number }) => s.minDays));
  const entries = seed(1, minDays[2]! - 1);
  await page.evaluate((e) => {
    localStorage.clear();
    for (const [k, v] of Object.entries(e)) localStorage.setItem(k, v);
  }, entries);
  await page.goto('/');
  const check = page.getByRole('button', { name: 'Complete Drink water' }).first();
  await expect(check).toBeVisible({ timeout: 30_000 });
  await page.waitForFunction(() => !!(window as unknown as { __THREE_GAME_DIAGNOSTICS__?: unknown }).__THREE_GAME_DIAGNOSTICS__, null, { timeout: 30_000 });
  await page.waitForTimeout(2500);
  await startRecording(page);
  const tCheck = await page.evaluate(() => performance.now());
  await check.click();

  // the evolution comes first (after the step's own beat), then its card
  const wonderful = page.getByRole('button', { name: 'Wonderful!' });
  await expect(wonderful).toBeVisible({ timeout: 40_000 });
  await page.waitForTimeout(600);
  const tWonderful = await page.evaluate(() => performance.now());
  await wonderful.click();

  // then each card as it comes (closed after it has been seen a moment), until nothing more comes for a while
  const shown: string[] = [];
  let quietSince = Date.now();
  // (after an evolution the chain is long on purpose: a 7 s breath, the place note, a level-up, the bag, each after a gap)
  while (Date.now() - quietSince < 20_000) {
    const card = page.getByRole('dialog').or(page.getByRole('alertdialog'));
    if ((await card.count()) > 0) {
      shown.push((await card.first().getAttribute('aria-labelledby', { timeout: 1000 }).catch(() => null)) ?? 'card');
      await page.waitForTimeout(1200);
      await page.keyboard.press('Escape');
      quietSince = Date.now();
    }
    await page.waitForTimeout(250);
  }

  const seen = await page.evaluate(() => (window as unknown as { __seen: { t: number; dialogs: string[]; toasts: string[]; growing: boolean }[] }).__seen);
  // (the recorder's own clock: 0 = when recording began, just before the check)
  const checkAt = 0;
  const wonderfulAt = Math.round(tWonderful - tCheck);
  // "Celebrations": any open card, the evolution's caption, and any toast other than the step's own "+XP · Undo"
  const celebrating = (s: (typeof seen)[number]) => {
    const items = [...s.dialogs.filter((d) => d.length > 0)];
    if (s.growing) items.push('growing');
    for (const t of s.toasts) if (!/Undo/.test(t)) items.push(`toast:${t.slice(0, 30)}`);
    return items;
  };
  // (the timeline and the sequencer's turns, kept with the result)
  const turns = await page.evaluate(() => (window as unknown as { __TC_SEQUENCE__: () => { log: [string, number][] } }).__TC_SEQUENCE__().log);
  const compact = seen.filter((s, i) => i === 0 || JSON.stringify([s.dialogs, s.toasts, s.growing]) !== JSON.stringify([seen[i - 1]!.dialogs, seen[i - 1]!.toasts, seen[i - 1]!.growing]));
  await test.info().attach('timeline', { body: JSON.stringify({ wonderfulAt, changes: compact, turns, shown }, null, 2), contentType: 'application/json' });
  // 1. never two at once
  for (const s of seen) {
    const now = celebrating(s);
    // (the evolution's reveal card shows under its own caption's exit for a beat: one cinematic, one item)
    const distinct = new Set(now.map((x) => (x === 'growing' || /evolved into/.test(x) ? 'evolution' : x)));
    expect(distinct.size, `at ${s.t} ms: ${now.join(' | ')}`).toBeLessThanOrEqual(1);
  }
  // 2. nothing but the step's own feedback before the evolution began
  const evoStart = seen.find((s) => s.growing)!;
  expect(evoStart, 'the evolution played').toBeTruthy();
  for (const s of seen.filter((x) => x.t < evoStart.t)) expect(s.dialogs, `before the evolution, at ${s.t} ms`).toEqual([]);
  expect(evoStart.t - checkAt).toBeGreaterThan(2500); // after the tiny-step moment's beat
  // 3. after "Wonderful!" the new form's place breathes: nothing on top for at least 6 s
  const after = seen.filter((s) => s.t > wonderfulAt + 900);
  const next = after.find((s) => celebrating(s).some((x) => !/evolved into/.test(x)));
  expect(next, 'something came after the breath').toBeTruthy();
  expect(next!.t - wonderfulAt, `the next celebration came ${next!.t - wonderfulAt} ms after Wonderful`).toBeGreaterThanOrEqual(6000);
  // 4. calm gaps between consecutive celebrations (≥ 1.3 s: the 1.8 s gap less the recorder's own steps)
  const runs: { what: string; from: number; to: number }[] = [];
  for (const s of seen.filter((x) => x.t > wonderfulAt + 900)) {
    const now = celebrating(s)[0] ?? null;
    const last = runs.at(-1);
    if (now && last && last.what === now && s.t - last.to <= 250) last.to = s.t;
    else if (now) runs.push({ what: now, from: s.t, to: s.t });
  }
  for (let i = 1; i < runs.length; i += 1) {
    expect(runs[i]!.from - runs[i - 1]!.to, `between ${runs[i - 1]!.what} and ${runs[i]!.what}`).toBeGreaterThanOrEqual(1300);
  }
  // the day's bag (with the Sunbeam's postcard riding in it) was among what came, one at a time
  expect(runs.map((r) => r.what).join(' / ')).toMatch(/packed a little bag/);
});
