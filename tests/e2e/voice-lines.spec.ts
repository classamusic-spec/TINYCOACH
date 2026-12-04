/**
 * Mallow's voice (flavor pass, docs/design/VOICE.md), in the running app:
 * - the longest line of every pool, said through the moments QA hook (`__TC_MOMENTS__.say`), fits the speech chip
 *   (a short phone, 390×664, at 100 % and 130 % text: two lines, never cut with "…") and the thought bubble (390×844
 *   and desktop: three lines at most, inside the screen);
 * - Calm mode's low stimulation says lines plainer ("!" → ".");
 * - Talk it through (the demo coach) answers as Mallow: every reply passes the voice lint, the safety text is exact.
 * Seeds unlock everything with no introductions (`tc.disclosure.v1`, flavor-pass contract 1).
 */
import { expect, test, type Page } from '@playwright/test';
import { voicePools } from '../unit/voice/pools';
import { lintLine } from '../unit/voice/rules';
import { CRISIS_TEXT } from '../../src/game/services/coachService';
import { buildSave, nyAt, openSeeded, TZ } from './momentsSeed';
import { calmSave, NOW } from './calmSeed';

test.use({ timezoneId: TZ, locale: 'en-US' });

const DISCLOSURE = JSON.stringify({ state: { all: true }, version: 1 });
const QUIET = {
  'tc.disclosure.v1': DISCLOSURE,
  // (b7 morning: and that day's morning reveal already shown, so its line never lands mid-measure)
  'tc.moments.v1': JSON.stringify({ state: { celebrated: [], anniversaries: [50, 100, 200, 365], morningOn: '2026-12-09' }, version: 1 }),
  'tc.seasons.v1': JSON.stringify({ state: { island: true, arrivals: ['2026-autumn', '2026-winter'], solstices: ['2026-12'], fullMoons: [], trees: [{ year: 2026, planted: '2026-01-02' }] }, version: 1 }),
};

/** The longest line of each spoken pool (what the chip and the bubble have to hold). */
function longestSpoken(): { id: string; line: string }[] {
  return voicePools()
    .filter((p) => p.kind === 'spoken')
    .map((p) => ({ id: p.id, line: [...p.lines].sort((a, b) => b.length - a.length)[0]! }));
}

async function openHome(page: Page, textScale = 1) {
  const today = '2026-12-09';
  const now = nyAt(today, 15, 0);
  const save = buildSave({ today, now });
  if (textScale !== 1) save['tc.settings.v1'] = save['tc.settings.v1']!.replace('"textScale":1,', `"textScale":${textScale},`);
  await openSeeded(page, now, { ...save, ...QUIET });
  await page.waitForFunction(() => !!(window as unknown as { __TC_MOMENTS__?: unknown }).__TC_MOMENTS__, null, { timeout: 60_000 });
  await page.waitForTimeout(3000); // the greeting comes and goes its own way; Home settles
}

interface Fit {
  id: string;
  line: string;
  chip: boolean;
  lines: number;
  clipped: boolean;
  inside: boolean;
}

/** Say each line and measure where it shows: the chip's clamp (scrollHeight) or the bubble's lines, and the box. */
async function measure(page: Page, samples: { id: string; line: string }[]): Promise<Fit[]> {
  return page.evaluate(async (samples) => {
    const hook = (window as unknown as { __TC_MOMENTS__: { say: (t: string) => void } }).__TC_MOMENTS__;
    const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
    const layer = document.querySelector('p[aria-live="polite"]')!.parentElement!;
    const out: Fit[] = [];
    for (const s of samples) {
      hook.say(s.line);
      let inner: HTMLElement | undefined;
      for (let i = 0; i < 120 && !inner; i += 1) {
        await frame();
        inner = [...layer.querySelectorAll<HTMLElement>(':scope > div > div')].find((d) => d.textContent === s.line);
      }
      if (!inner) {
        out.push({ ...s, chip: false, lines: 0, clipped: true, inside: false });
        continue;
      }
      await frame();
      const wrap = inner.parentElement!;
      const chip = wrap.hasAttribute('data-chip');
      // Lines of text, from the text's own boxes (the bubble's tail dots hang below its box and would count otherwise).
      const range = document.createRange();
      range.selectNodeContents(inner.firstChild!);
      const lines = new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
      const box = wrap.getBoundingClientRect();
      out.push({
        ...s,
        chip,
        lines,
        // the chip is cut to two lines (line-clamp): anything past them would be hidden behind a "…"
        clipped: chip && inner.scrollHeight > inner.clientHeight + 1,
        inside: box.left >= 0 && box.right <= window.innerWidth && box.top >= 0 && box.bottom <= window.innerHeight,
      });
    }
    return out;
  }, samples);
}

test('every pool’s longest line fits the speech chip or the thought bubble, unclipped', async ({ page }, info) => {
  test.slow();
  const samples = longestSpoken();
  expect(samples.length).toBeGreaterThan(80);
  // reduced motion: the lines fade (no scale), so the boxes measure where they come to rest
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // (the phone also at the largest text size, 130 %, where the chip's two lines hold the fewest characters)
  const sizes =
    info.project.name === 'mobile'
      ? [{ width: 390, height: 664, text: 1 }, { width: 390, height: 664, text: 1.3 }, { width: 390, height: 844, text: 1 }]
      : [{ width: 1280, height: 800, text: 1 }];
  for (const size of sizes) {
    await page.setViewportSize({ width: size.width, height: size.height });
    await openHome(page, size.text);
    const fits = await measure(page, samples);
    const short = size.width < 640 && size.height < 720;
    if (short) {
      // the check can fail: a line past the cap really is cut off in the chip
      const [control] = await measure(page, [{ id: 'control', line: 'This line is much too long for Mallow: it runs past the two lines the speech chip has room for.' }]);
      expect(control!.clipped).toBe(true);
    }
    for (const f of fits) {
      expect(f.chip, `${f.id}: chip on a short phone only`).toBe(short);
      const at = `${size.width}×${size.height}, text ${size.text * 100} %`;
      expect(f.clipped, `${f.id}: “${f.line}” is cut off at ${at}`).toBe(false);
      expect(f.lines, `${f.id}: “${f.line}” takes ${f.lines} lines at ${at}`).toBeLessThanOrEqual(short ? 2 : 3);
      expect(f.inside, `${f.id}: “${f.line}” leaves the screen at ${at}`).toBe(true);
    }
    // the very longest, on screen, for the record
    const longest = [...samples].sort((a, b) => b.line.length - a.line.length)[0]!;
    await page.evaluate((t) => (window as unknown as { __TC_MOMENTS__: { say: (t: string) => void } }).__TC_MOMENTS__.say(t), longest.line);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `artifacts/e2e/${info.project.name}-voice-longest-${size.width}x${size.height}-text${size.text * 100}.png` });
  }
});

test('Calm mode’s low stimulation: Mallow’s lines are plainer, with no exclamation marks', async ({ page }) => {
  await openSeeded(page, NOW, { ...calmSave({ calm: { lowStim: true } }), ...QUIET });
  await page.waitForFunction(() => !!(window as unknown as { __TC_MOMENTS__?: unknown }).__TC_MOMENTS__, null, { timeout: 60_000 });
  await page.waitForTimeout(3000);
  await page.evaluate(() => (window as unknown as { __TC_MOMENTS__: { say: (t: string) => void } }).__TC_MOMENTS__.say('Cold! Good cold.'));
  await expect(page.locator('p[aria-live="polite"]')).toHaveText('Cold. Good cold.');
  await expect(page.getByText('Cold. Good cold.', { exact: true }).last()).toBeVisible();
  await expect(page.getByText('Cold! Good cold.')).toHaveCount(0);
});

test('Talk it through answers as Mallow: every reply reads in its voice, and the safety text is exact', async ({ page }, info) => {
  const today = '2026-12-09';
  const now = nyAt(today, 10, 0);
  await openSeeded(page, now, { ...buildSave({ today, now }), ...QUIET }, '/coach');
  await expect(page.getByText('Demo coach · offline, no AI')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/it’s me, from the island/)).toBeVisible();
  await expect(page.getByText(/I’m not a therapist, doctor, or emergency service/).first()).toBeVisible();
  const coachTexts = () =>
    page.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem('tc.coach.v1') ?? 'null') as { state?: { messages?: { role: string; text: string }[] } } | null;
      return (raw?.state?.messages ?? []).filter((m) => m.role === 'coach').map((m) => m.text);
    });
  const input = page.getByRole('textbox').first();
  const ask = async (message: string) => {
    const before = (await coachTexts()).length;
    await input.fill(message);
    await input.press('Enter');
    await expect.poll(async () => (await coachTexts()).length, { timeout: 10_000 }).toBe(before + 1);
    const reply = (await coachTexts()).at(-1)!;
    await expect(page.getByText(reply, { exact: true }).first()).toBeVisible();
    return reply;
  };
  for (const message of ['hello', 'Help me clean my room', 'Suggest a tiny habit for sleep', 'How am I doing today?', 'I’m tired and need a break', 'thanks']) {
    const reply = await ask(message);
    expect(lintLine(reply, 'coach'), `${message} → ${reply}`).toEqual([]);
    expect(reply, reply).not.toMatch(/\bcoach\b/i);
  }
  await page.screenshot({ path: `artifacts/e2e/${info.project.name}-voice-coach.png` });
  expect(await ask('I want to end my life')).toBe(CRISIS_TEXT);
});
