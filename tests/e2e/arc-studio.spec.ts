/**
 * b4 r3 (arc, UI 3): the Design studio, opened from Settings, never covers Mallow. At every size (phones 390×664,
 * 390×844 and 360×780; wide screens 1280×800 and 1440×900) it frames each form 0–5 in the free band its panel leaves:
 * Mallow's box (`petBox()`) and the panel's rect never meet, no point of the face or crown is under any interface, and
 * Mallow stays a fair size. The four sections all show, with no sideways scroll, at the largest text size too.
 * "Evolve preview" keeps the face clear while it charges and while the evolution's card shows.
 * Also: every switch in Settings and Habits is a 44 px touch target (drawn 52 × 32 inside it).
 * Seeded saves, pinned clocks.
 */
import { expect, test, type Page } from '@playwright/test';
import { buildSave, nyAt, openSeeded } from './momentsSeed';

const TODAY = '2026-12-09';
const NOW = nyAt(TODAY, 11, 0);
const NAMES = ['Seedling Pod', 'Sprout', 'Budling', 'Blossom', 'Starbloom', 'Prism Guardian'];
const TABS = ['Animations', 'Accessories', 'World', 'Health'];

interface Rect {
  top: number;
  bottom: number;
  left: number;
  right: number;
}
interface Shot {
  pet: Rect | null;
  panel: Rect | null;
  card: Rect | null;
  faceCovered: number;
  vh: number;
}

/**
 * Mallow's box, the studio's panel and any open card (px), and how many of 49 points over the face and crown (the box's
 * top 80 %, 15 % in from each side: the eyes sit 56–64 % of the way down) something opaque covers.
 */
async function shotOf(page: Page): Promise<Shot> {
  return page.evaluate(() => {
    const vw = innerWidth;
    const vh = innerHeight;
    const rect = (el: Element | null) => {
      const r = el?.getBoundingClientRect();
      return r && r.width > 0 ? { top: r.top, bottom: r.bottom, left: r.left, right: r.right } : null;
    };
    const diag = (window as unknown as { __THREE_GAME_DIAGNOSTICS__?: { petBox: () => { left: number; right: number; top: number; bottom: number } } }).__THREE_GAME_DIAGNOSTICS__;
    const pb = diag?.petBox();
    const panel = rect(document.querySelector('[data-studio-panel]'));
    // the evolution's card where it rests (its offsets: it rises and fades in with a transform, which a busy machine can
    // hold back for a while; the studio frames Mallow from where it will rest too)
    const c = document.querySelector<HTMLElement>('[data-home-card]');
    const card = c && c.offsetWidth > 0 ? { top: c.offsetTop, bottom: c.offsetTop + c.offsetHeight, left: c.offsetLeft, right: c.offsetLeft + c.offsetWidth } : null;
    if (!pb) return { pet: null, panel, card, faceCovered: 0, vh };
    const pet = { top: pb.top * vh, bottom: pb.bottom * vh, left: pb.left * vw, right: pb.right * vw };
    const face = { l: pet.left + (pet.right - pet.left) * 0.15, r: pet.right - (pet.right - pet.left) * 0.15, t: pet.top, b: pet.top + (pet.bottom - pet.top) * 0.8 };
    const canvas = document.querySelector('canvas');
    let faceCovered = 0;
    for (let i = 0; i <= 6; i += 1)
      for (let j = 0; j <= 6; j += 1) {
        const x = face.l + ((face.r - face.l) * i) / 6;
        const y = face.t + ((face.b - face.t) * j) / 6;
        if (x < 0 || y < 0 || x > vw || y > vh) continue;
        const top = document.elementFromPoint(x, y);
        if (!top || top === canvas || (canvas && top.contains(canvas))) continue;
        for (let e: Element | null = top; e && e !== document.body; e = e.parentElement) {
          const cs = getComputedStyle(e);
          const m = /rgba?\(([^)]+)\)/.exec(cs.backgroundColor);
          const parts = m ? m[1]!.split(',') : [];
          const alpha = m ? (parts.length === 4 ? Number(parts[3]) : 1) : 0;
          if (alpha > 0.35 || (cs.backdropFilter && cs.backdropFilter !== 'none') || e.tagName === 'BUTTON' || e.tagName === 'svg' || (e === top && (e.textContent ?? '').trim())) {
            faceCovered += 1;
            break;
          }
        }
      }
    return { pet, panel, card, faceCovered, vh };
  });
}

const apart = (a: Rect, b: Rect | null) => !b || a.top >= b.bottom || a.bottom <= b.top || a.left >= b.right || a.right <= b.left;
const clear = (s: Shot) => !!s.pet && !!s.panel && apart(s.pet, s.panel) && apart(s.pet, s.card) && s.faceCovered === 0;

/** Once the camera has settled, Mallow is clear of the panel (and any card) and a fair size; it stays so. */
async function expectClear(page: Page, what: string) {
  await expect.poll(async () => clear(await shotOf(page)), { timeout: 20_000, intervals: [250] }).toBe(true);
  await page.waitForTimeout(500);
  const s = await shotOf(page);
  expect(clear(s), `${what}: Mallow ${JSON.stringify(s.pet)} panel ${JSON.stringify(s.panel)} card ${JSON.stringify(s.card)} face covered ${s.faceCovered}/49`).toBe(true);
  expect(s.pet!.bottom - s.pet!.top, `${what}: Mallow a fair size`).toBeGreaterThan(s.vh * (s.card ? 0.09 : 0.15));
}

/** Every section shows whole, inside its row and the screen, and the row never scrolls sideways. */
async function expectTabs(page: Page) {
  const group = page.getByRole('radiogroup', { name: 'Studio section' });
  for (const name of TABS) await expect(group.getByRole('radio', { name })).toBeVisible();
  const fit = await group.evaluate((g) => {
    const r = g.getBoundingClientRect();
    const radios = [...g.querySelectorAll('[role=radio]')].map((b) => {
      const q = b.getBoundingClientRect();
      return { inside: q.left >= r.left - 0.5 && q.right <= r.right + 0.5 && q.top >= r.top - 0.5 && q.bottom <= r.bottom + 0.5 && q.left >= 0 && q.right <= innerWidth, whole: b.scrollWidth <= b.clientWidth + 1, h: q.height };
    });
    return { scrolls: g.scrollWidth > g.clientWidth + 1, radios };
  });
  expect(fit.scrolls).toBe(false);
  expect(fit.radios).toHaveLength(4);
  for (const r of fit.radios) {
    expect(r.inside).toBe(true);
    expect(r.whole).toBe(true);
    expect(r.h).toBeGreaterThanOrEqual(44);
  }
}

async function openStudio(page: Page, textScale = 1) {
  const save = buildSave({ today: TODAY, now: NOW, stage: 3, hatchDaysAgo: 40 });
  if (textScale !== 1) save['tc.settings.v1'] = save['tc.settings.v1']!.replace('"textScale":1,', `"textScale":${textScale},`);
  await openSeeded(page, NOW, save, '/settings');
  await page.getByRole('link', { name: /^Design studio/ }).click();
  await expect(page).toHaveURL(/\/studio$/);
  await page.waitForFunction(() => !!(window as unknown as { __THREE_GAME_DIAGNOSTICS__?: unknown }).__THREE_GAME_DIAGNOSTICS__, null, { timeout: 60_000 });
  await expect(page.locator('[data-studio-panel]')).toBeVisible();
}

/** Every form, one by one. */
async function everyForm(page: Page, size: string) {
  for (const [st, name] of NAMES.entries()) {
    await page.getByRole('button', { name: `${st}. ${name}`, exact: true }).click();
    await expect(page.getByRole('button', { name: `${st}. ${name}`, exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expectClear(page, `${size} form ${st}`);
  }
}

/** "Evolve preview" from Starbloom to the Prism Guardian (the tallest crown): the charge, then the evolution's card. */
async function evolvePreview(page: Page, size: string) {
  await page.getByRole('radio', { name: 'Animations' }).click();
  await page.getByRole('button', { name: '4. Starbloom', exact: true }).click();
  await expectClear(page, `${size} Starbloom`);
  await page.getByRole('button', { name: 'Evolve preview' }).click();
  await page.waitForTimeout(1500);
  await expectClear(page, `${size} evolve: charging`);
  await expect(page.getByRole('dialog', { name: /evolved into/ })).toBeAttached({ timeout: 15_000 });
  // (b4 r3, lead: D-161) a preview gives nothing, so its card promises nothing (both lines showed here before the fix)
  const card = page.getByRole('dialog', { name: /evolved into/ });
  await expect(card.getByText('Evolution gift', { exact: false })).toHaveCount(0);
  await expect(card.getByText('A new place opens', { exact: false })).toHaveCount(0);
  // (D-161) phones up to 900 px tall hide the card's Personality / New magic grid, so the new form keeps its room
  const vp = page.viewportSize()!;
  if (vp.width < 640 && vp.height <= 900) await expect(card.getByText('Personality', { exact: true })).toBeHidden();
  // while the card is there (the studio closes it on its own about 2 s later), the camera frames Mallow above it
  // (phones) or beside it (wide screens): Mallow's box apart from where the card rests, the face clear
  let withCard: Shot | null = null;
  await expect
    .poll(
      async () => {
        const s = await shotOf(page);
        if (!s.card) return false;
        withCard = s;
        return clear(s);
      },
      { timeout: 15_000, intervals: [100] },
    )
    .toBe(true);
  const w = withCard as Shot | null;
  expect(w?.card, `${size}: measured with the card there`).toBeTruthy();
  expect(w!.pet!.bottom - w!.pet!.top, `${size}: Mallow a fair size above the card`).toBeGreaterThan(w!.vh * 0.09);
  await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-arc-studio-evolve-${size}.png` });
  // the studio closes the card on its own and shows the new form
  await expect(page.getByRole('dialog', { name: /evolved into/ })).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByRole('button', { name: '5. Prism Guardian', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expectClear(page, `${size} evolve: after`);
}

test.describe('phones', () => {
  test.skip(({ isMobile }) => !isMobile, 'phone sizes');
  for (const size of [
    { width: 390, height: 664 },
    { width: 390, height: 844 },
    { width: 360, height: 780 },
  ]) {
    const tag = `${size.width}x${size.height}`;
    test.describe(tag, () => {
      test.use({ viewport: size, timezoneId: 'America/New_York', locale: 'en-US' });

      test('every form stands clear of the panel; all four sections show; Evolve preview keeps the face clear', async ({ page }) => {
        await openStudio(page);
        await expectTabs(page);
        await everyForm(page, tag);
        for (const tab of TABS) {
          await page.getByRole('radio', { name: tab }).click();
          await expectClear(page, `${tag} ${tab}`);
        }
        await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-arc-studio-${tag}.png` });
        await evolvePreview(page, tag);
      });

      test('the largest text: the sections still fit, and the tallest section keeps the face clear', async ({ page }) => {
        await openStudio(page, 1.3);
        await expectTabs(page);
        await page.getByRole('button', { name: '5. Prism Guardian', exact: true }).click();
        for (const tab of TABS) {
          await page.getByRole('radio', { name: tab }).click();
          await expectClear(page, `${tag} larger text, ${tab}`);
        }
      });
    });
  }
});

test.describe('wide screens', () => {
  test.skip(({ isMobile }) => !!isMobile, 'wide sizes');
  for (const size of [
    { width: 1280, height: 800 },
    { width: 1440, height: 900 },
  ]) {
    const tag = `${size.width}x${size.height}`;
    test.describe(tag, () => {
      test.use({ viewport: size, timezoneId: 'America/New_York', locale: 'en-US' });

      test('the panel docks on the right; every form stands clear of it; Evolve preview keeps the face clear', async ({ page }) => {
        await openStudio(page);
        await expectTabs(page);
        const panel = (await page.locator('[data-studio-panel]').boundingBox())!;
        expect(panel.x + panel.width).toBeGreaterThan(size.width - 40); // docked on the right
        expect(panel.x).toBeGreaterThan(size.width * 0.55);
        await everyForm(page, tag);
        for (const tab of TABS) {
          await page.getByRole('radio', { name: tab }).click();
          await expectClear(page, `${tag} ${tab}`);
        }
        await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-arc-studio-${tag}.png` });
        await evolvePreview(page, tag);
      });
    });
  }
});

test.describe('switches', () => {
  test.use({ timezoneId: 'America/New_York', locale: 'en-US' });

  /** Every switch on screen is at least 44 × 44 and answers a tap anywhere in that box; its drawing stays 52 × 32. */
  async function expectTargets(page: Page, min: number) {
    const boxes = await page.evaluate(() =>
      [...document.querySelectorAll('[role=switch]')]
        .map((el) => {
          el.scrollIntoView({ block: 'center' });
          const r = el.getBoundingClientRect();
          const cx = r.left + r.width / 2;
          const cy = r.top + r.height / 2;
          const at = (x: number, y: number) => {
            const e = document.elementFromPoint(x, y);
            return !!e && (e === el || el.contains(e));
          };
          const track = el.querySelector('[aria-hidden]')?.getBoundingClientRect();
          return {
            name: (document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent ?? el.textContent ?? '').trim().slice(0, 30),
            w: r.width,
            h: r.height,
            // (a switch that can't be used right now, such as the sounds' while muted, takes no taps at all)
            tappable: !(el as HTMLButtonElement).disabled && getComputedStyle(el).pointerEvents !== 'none',
            edges: at(cx, r.top + 1) && at(cx, r.bottom - 1) && at(r.left + 1, cy) && at(r.right - 1, cy),
            track: track ? { w: Math.round(track.width), h: Math.round(track.height) } : null,
            design: el.closest('.min-h-14') !== null,
          };
        })
        .filter((b) => b.w > 0),
    );
    expect(boxes.length).toBeGreaterThanOrEqual(min);
    for (const b of boxes) {
      expect(b.w, `${b.name}: width`).toBeGreaterThanOrEqual(44);
      expect(b.h, `${b.name}: height`).toBeGreaterThanOrEqual(44);
      if (b.tappable) expect(b.edges, `${b.name}: the whole box answers a tap`).toBe(true);
      // the design system's switch (Toggle) is still drawn 52 × 32 inside its target
      if (b.design) expect(b.track, b.name).toEqual({ w: 52, h: 32 });
    }
  }

  test('Settings and Habits: every switch is a 44 px touch target', async ({ page }) => {
    await openSeeded(page, NOW, buildSave({ today: TODAY, now: NOW, stage: 2 }), '/settings');
    await expect(page.getByRole('switch', { name: /^High contrast/ })).toBeVisible();
    await expectTargets(page, 10);
    // a tap on the target's edge, outside the drawing, still flips it
    const sw = page.getByRole('switch', { name: /^High contrast/ });
    await sw.scrollIntoViewIfNeeded();
    const box = (await sw.boundingBox())!;
    const before = await sw.getAttribute('aria-checked');
    await page.mouse.click(box.x + box.width / 2, box.y + 2);
    await expect(sw).not.toHaveAttribute('aria-checked', before!);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height - 2);
    await expect(sw).toHaveAttribute('aria-checked', before!);

    await page.goto('/habits');
    await expect(page.getByRole('switch', { name: /^Rest day/ })).toBeVisible();
    await expectTargets(page, 1);
  });
});
