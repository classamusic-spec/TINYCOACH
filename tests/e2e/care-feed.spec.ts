/**
 * Care batch: Feed and the 5-button dock, through real taps on a seeded garden (clock pinned, UTC).
 * - The dock: five named buttons (icons only), none overlapping each other, the top bar, the Today sheet or the
 *   companion. b4/home: on phones they fan out of one round care button just above the Today sheet (`care()` and
 *   `openCare()` in helpers.ts); wide screens keep the column.
 * - Feed opens the snack tray; a snack plays the eat clip (3D diagnostics), care:done reaches the bond, the Snack book
 *   records it (and Garden → Keepsakes shows it).
 * - A favorite is found once: the line and a toast the first time, a happy line after that.
 * - The cooldown holds: a second snack still plays, but joy and the bond grow once.
 * - Play throws the new striped toy ball (3D diagnostics: shown, tilted −20°, spinning).
 * - b6 care: phones grow the props for their smaller Mallow (the toy and the watering can start at the view's scale;
 *   wide screens keep 1); Tuck in pulls a quilt up to Mallow's chin and Wake takes it away (a fade under reduced motion).
 */
import { expect, test, type Page } from '@playwright/test';
import { openIsland } from './island-nav';
import { care, careButton, openCare } from './helpers';

test.use({ timezoneId: 'UTC' });

const TODAY = '2026-12-03';
const NOW = new Date(`${TODAY}T10:00:00Z`);
/** This seed's tray on Dec 3 (winter): pollen puff, honey drop (a favorite), dew drops. */
const SEED = 'care-e2e-2';

type Diag = {
  wander: { clip: string | null };
  care: { toy: { visible: boolean; kind: string; tiltDeg: number; spin: number; scale: number }; can: { visible: boolean; scale: number }; snack: { visible: boolean; id: string | null; state: string; bites: number; scale: number }; lastEvent: string };
  quilt: { state: string; visible: boolean; fades: boolean; opacity: number; stage: number; tris: number };
  focus: { base: string };
  petBox: () => { left: number; right: number; top: number; bottom: number };
};
type QaWindow = { __THREE_GAME_TEST_HOOKS__?: { setState: (s: string) => void }; __THREE_GAME_DIAGNOSTICS__?: Diag };

const addDays = (day: string, n: number) => {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

function seed(): Record<string, string> {
  const showed = Array.from({ length: 12 }, (_, i) => addDays(TODAY, -12 + i));
  const monday = addDays(TODAY, -3);
  const e: Record<string, unknown> = {
    'tc.profile.v1': { state: { onboarded: true, demo: false, displayName: 'Sam', petName: 'Mallow', goals: [], wantsLittleSprouts: false, tutorialDone: true, createdAt: `${showed[0]}T09:00:00.000Z`, consents: [], lastActiveDay: addDays(TODAY, -1), welcomedOn: null, gentleUntil: null }, version: 2 },
    'tc.progress.v1': {
      state: { hatched: true, stage: 3, xpTotal: 600, dew: 90, awards: {}, claimedLevel: 10, pendingEvolution: null, evolutionHistory: [1, 2, 3].map((s, i) => ({ stage: s, at: `${showed[i * 2]}T12:00:00.000Z`, xp: i * 100 })), sunbeam: {}, postcards: [], history: [], deckSeed: SEED, showedUpDays: showed },
      version: 3,
    },
    // a pet store saved before snacks existed (v2): it must load and take a snack
    'tc.pet.v1': { state: { joy: 3, joyUpdatedAt: NOW.getTime(), lastCare: { water: NOW.getTime() - 5 * 3_600_000 }, careCount: 5, asleep: false, wokeAt: 0, owned: ['env-meadow'], equippedHat: null, environment: 'env-meadow', decor: [] }, version: 2 },
    'tc.habits.v1': { state: { habits: [], completions: {}, stepChecks: {}, restDays: [] }, version: 1 },
    'tc.memories.v1': { state: { notes: [], themes: [], weekCardWeek: monday }, version: 1 },
    // once-ever moments already seen, so Home opens on the care dock alone
    'tc.moments.v1': { state: { celebrated: [], anniversaries: [50, 100, 200, 365] }, version: 1 },
    'tc.visitors.v1': { state: { firstVisits: { snail: '2026-11-25', frog: '2026-11-26', owl: '2026-11-27', hedgehog: '2026-11-28', songbird: '2026-11-28', bunny: '2026-11-29', ladybug: '2026-11-30' }, greeted: ['snail', 'frog', 'owl', 'hedgehog', 'songbird', 'bunny', 'ladybug'] }, version: 2 },
    'tc.seasons.v1': { state: { island: true, arrivals: ['2026-autumn', '2026-winter'], solstices: [], fullMoons: [], trees: [{ year: 2026, planted: '2026-01-02' }] }, version: 1 },
  };
  return Object.fromEntries(Object.entries(e).map(([k, v]) => [k, JSON.stringify(v)]));
}

async function openHome(page: Page) {
  await page.addInitScript((entries) => {
    sessionStorage.setItem('tc.splash.seen', '1');
    if (!sessionStorage.getItem('qa.seeded')) {
      localStorage.clear();
      for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v);
      sessionStorage.setItem('qa.seeded', '1');
    }
  }, seed());
  await page.clock.install({ time: NOW });
  await page.goto('/');
  await page.waitForFunction(() => !!(window as unknown as QaWindow).__THREE_GAME_TEST_HOOKS__ && !!(window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__, null, { timeout: 30_000 });
  // a companion standing still at home (it strolls otherwise)
  await page.evaluate(() => (window as unknown as QaWindow).__THREE_GAME_TEST_HOOKS__!.setState('wander=off'));
  // (phones: the one care button; wide screens: the dock)
  await expect(page.getByRole('button', { name: 'Care for Mallow' }).or(page.getByRole('toolbar', { name: 'Care for Mallow' }))).toBeVisible();
  await page.waitForTimeout(1200);
}

const diag = (page: Page) => page.evaluate(() => {
  const d = (window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__!;
  return { clip: d.wander.clip, care: d.care };
});
const saved = (page: Page, key: string) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '{"state":{}}'), key);
const joy = async (page: Page) => Number(((await page.getByLabel(/^Joy \d of 5$/).first().getAttribute('aria-label')) ?? '').match(/Joy (\d)/)?.[1]);

async function openTray(page: Page) {
  await care(page, 'feed');
  const tray = page.getByRole('dialog', { name: 'A snack for Mallow' });
  await expect(tray).toBeVisible();
  return tray;
}

test('the dock: five named buttons, clear of each other, the top bar, the Today sheet and the companion', async ({ page }) => {
  await openHome(page);
  const names = ['Water Mallow', 'Sunshine Mallow', 'Feed Mallow', 'Play Mallow', 'Tuck in Mallow'];
  await openCare(page); // (phones: the fan opens around the care button)
  const bar = page.getByRole('toolbar', { name: 'Care for Mallow' }).or(page.getByRole('group', { name: 'Care for Mallow' }));
  await expect(bar.getByRole('button')).toHaveCount(5);
  // (the fan's spring, and on phones the column following the care button while the page settles after load)
  let last = '';
  await expect
    .poll(async () => {
      const now = JSON.stringify(await bar.getByRole('button').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top))));
      const still = now === last;
      last = now;
      return still;
    }, { intervals: [150] })
    .toBe(true);
  const boxes = [];
  for (const name of names) {
    const b = page.getByRole('button', { name, exact: true });
    await expect(b).toBeVisible();
    // (phones: measured once the fan's spring has settled)
    await expect.poll(async () => (await b.boundingBox())?.width ?? 0).toBeGreaterThanOrEqual(44);
    const box = (await b.boundingBox())!;
    expect(box.width, name).toBeGreaterThanOrEqual(44);
    expect(box.height, name).toBeGreaterThanOrEqual(44);
    boxes.push({ name, ...box });
  }
  // the buttons are circles: centres at least one width apart never touch
  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const a = boxes[i]!;
      const b = boxes[j]!;
      const d = Math.hypot(a.x + a.width / 2 - (b.x + b.width / 2), a.y + a.height / 2 - (b.y + b.height / 2));
      expect(d, `${a.name} / ${b.name}`).toBeGreaterThanOrEqual(a.width);
    }
  }
  const vp = page.viewportSize()!;
  // (phones: the open fan's buttons and its care button together; wide screens: the dock)
  const phone = vp.width < 700;
  const all = phone ? [...boxes, (await page.getByRole('button', { name: 'Care for Mallow' }).boundingBox())!] : boxes;
  const dock = phone
    ? { x: Math.min(...all.map((b) => b.x)), y: Math.min(...all.map((b) => b.y)), width: Math.max(...all.map((b) => b.x + b.width)) - Math.min(...all.map((b) => b.x)), height: Math.max(...all.map((b) => b.y + b.height)) - Math.min(...all.map((b) => b.y)) }
    : (await page.locator('#tc-care-dock').boundingBox())!;
  const hud = (await page.locator('#tc-hud').boundingBox())!;
  const sheet = (await page.getByRole('region', { name: "Today's tiny steps" }).boundingBox())!;
  expect(dock.x + dock.width).toBeLessThanOrEqual(vp.width);
  if (vp.width < 700) {
    // phones: under the top bar, above the Today sheet (b4/home: one care button fanned open, at the right edge)
    expect(dock.y).toBeGreaterThanOrEqual(hud.y + hud.height - 1);
    expect(dock.y + dock.height).toBeLessThanOrEqual(sheet.y);
    expect(dock.x).toBeGreaterThanOrEqual(0);
    await expect(page.locator('#tc-care-dock')).toHaveAttribute('data-layout', 'fan');
  } else {
    // wide screens: a column left of the Today panel, well right of the top-left cards
    expect(dock.x + dock.width).toBeLessThanOrEqual(sheet.x);
    expect(dock.x).toBeGreaterThan(vp.width * 0.4);
    await expect(bar).toHaveAttribute('data-layout', 'column');
  }
  // clear of the companion (phones: each fanned-out button, since the fan's arc wraps around empty space)
  const pet = await page.evaluate(() => (window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__!.petBox());
  const petLeftPx = pet.left * vp.width;
  const petRightPx = pet.right * vp.width;
  const petTopPx = pet.top * vp.height;
  const petBottomPx = pet.bottom * vp.height;
  // (the companion's box is its widest silhouette, crown circles included: a conservative outline, so 2 px of slack)
  for (const box of vp.width < 700 ? boxes : [dock]) {
    const overlapX = Math.min(box.x + box.width, petRightPx) - Math.max(box.x, petLeftPx);
    const overlapY = Math.min(box.y + box.height, petBottomPx) - Math.max(box.y, petTopPx);
    expect(overlapX <= 2 || overlapY <= 2, JSON.stringify({ box, pet })).toBe(true);
  }
  // Play wears the crafted toy ball (tilted), not the old volleyball
  expect(await page.getByRole('button', { name: 'Play Mallow' }).locator('g[transform="rotate(-20 12 12)"]').count()).toBe(1);
});

test('feed: the tray, a snack, the eat clip, care:done and the Snack book', async ({ page }) => {
  await openHome(page);
  const before = await joy(page);
  const tray = await openTray(page);
  await expect(tray.locator('[data-snack]')).toHaveCount(4);
  await expect(tray.getByRole('button', { name: 'Give Mallow a pollen puff' })).toBeVisible();
  await expect(tray.getByRole('button', { name: 'Give Mallow dew drops' })).toBeVisible();
  await tray.getByRole('button', { name: 'Give Mallow a pollen puff' }).click();
  await expect(tray).toHaveCount(0);
  // the eat clip plays, the snack is tossed, bitten and swallowed (3D diagnostics)
  await expect.poll(async () => (await diag(page)).clip, { timeout: 5000 }).toBe('eat');
  await expect.poll(async () => (await diag(page)).care.snack.id).toBe('pollen-puff');
  await expect.poll(async () => (await diag(page)).care.snack.bites, { timeout: 6000 }).toBe(3);
  await expect.poll(async () => (await diag(page)).care.snack.visible, { timeout: 6000 }).toBe(false);
  // the care: joy up, the snack's time saved (pet store v3; v4 since b11's look and room, the snack unchanged), care:done
  // reached the bond
  expect(await joy(page)).toBeGreaterThan(before);
  const pet = await saved(page, 'tc.pet.v1');
  expect(pet.version).toBe(4);
  // (the page clock runs from NOW)
  expect(pet.state.lastCare.feed).toBeGreaterThanOrEqual(NOW.getTime());
  expect(pet.state.lastCare.feed).toBeLessThan(NOW.getTime() + 120_000);
  expect(pet.state.lastCare.water).toBeDefined();
  expect((await saved(page, 'tc.bond.v1')).state.counts.feed).toBe(1);
  // the Snack book records it, and the journal's Snacks page shows it with its day
  expect((await saved(page, 'tc.snacks.v1')).state.tried).toEqual([{ id: 'pollen-puff', day: TODAY }]);
  await expect(page.getByText('A pollen puff. It made me sneeze once.').first()).toBeVisible({ timeout: 8000 });
  await openIsland(page, 'snacks'); // (journal track: the Snack book is the Island journal's Snacks page)
  // (lead, at merge: the page template is the region; the book lists only what was tried, with no "x of 24")
  const book = page.getByTestId('snack-book');
  await book.scrollIntoViewIfNeeded();
  await expect(book.getByRole('listitem')).toHaveCount(1);
  await expect(book).not.toContainText('of 24');
  await expect(book).toContainText('Pollen puff, First tried Dec 3');
});

// b4 r3 (home): on wide screens the tray beside the dock column covered Mallow's crown (12 of 49 face points); it opens
// above the dock now, in the sky right of the crown, clear of the HUD's cards (phones: home-room.spec.ts)
test('wide screens: the snack tray opens above the dock, clear of Mallow and the HUD', async ({ page, isMobile }) => {
  test.skip(isMobile, 'wide screens (phones: the tray rises above the nav, home-room.spec.ts)');
  await openHome(page);
  const tray = await openTray(page);
  await page.waitForTimeout(500); // (its spring)
  const t = (await tray.boundingBox())!;
  const dock = (await page.locator('#tc-care-dock').boundingBox())!;
  const vp = page.viewportSize()!;
  const b = await page.evaluate(() => (window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__!.petBox());
  const pet = { left: b.left * vp.width, right: b.right * vp.width, top: b.top * vp.height, bottom: b.bottom * vp.height };
  const apart = (r: { x: number; y: number; width: number; height: number }, p: { left: number; right: number; top: number; bottom: number }) =>
    r.x >= p.right || r.x + r.width <= p.left || r.y >= p.bottom || r.y + r.height <= p.top;
  expect(apart(t, pet), JSON.stringify({ tray: t, pet })).toBe(true);
  // beside the dock, toward the open sky: above it, right-aligned with it
  expect(t.y + t.height).toBeLessThanOrEqual(dock.y);
  expect(Math.abs(t.x + t.width - (dock.x + dock.width))).toBeLessThanOrEqual(2);
  for (const el of await page.locator('#tc-hud .glass, #tc-hud button').all()) {
    const h = await el.boundingBox();
    if (h) expect(apart(t, { left: h.x, right: h.x + h.width, top: h.y, bottom: h.y + h.height }), 'clear of the HUD').toBe(true);
  }
  // still a 44 px target for every snack; Escape puts it away and focus comes back to Feed
  for (const s of await tray.locator('[data-snack]').all()) expect((await s.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.keyboard.press('Escape');
  await expect(tray).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Feed Mallow' })).toBeFocused();
});

test('feed: a favorite is found once, with a line and a toast; then just a happy line', async ({ page }) => {
  await openHome(page);
  let tray = await openTray(page);
  await tray.getByRole('button', { name: 'Give Mallow a honey drop' }).click();
  await expect(page.getByText('This is one of my favorites!').first()).toBeVisible({ timeout: 8000 });
  await expect(page.getByText('Mallow’s favorite: Honey drop')).toBeVisible({ timeout: 8000 });
  expect((await saved(page, 'tc.snacks.v1')).state.favorites).toEqual([{ id: 'honey-drop', day: TODAY }]);
  // the tray now marks it as a favorite
  await page.waitForTimeout(6500);
  tray = await openTray(page);
  await expect(tray.getByRole('button', { name: 'Give Mallow a honey drop, one of the favorites' })).toBeVisible();
  await tray.getByRole('button', { name: 'Give Mallow a honey drop, one of the favorites' }).click();
  await expect(page.getByText(/^(One of my favorites\. I knew it right away\.|My favorite\. I ate it slowly to make it last\.|You picked a favorite\. Thank you\.)$/).first()).toBeVisible({ timeout: 8000 });
  await page.waitForTimeout(1200);
  await expect(page.getByText('This is one of my favorites!')).toHaveCount(0);
  await expect(page.getByText('Mallow’s favorite: Honey drop')).toHaveCount(0);
  expect((await saved(page, 'tc.snacks.v1')).state.favorites).toHaveLength(1);
});

test('feed: the cooldown holds — a second snack plays but grows joy and the bond once', async ({ page }) => {
  await openHome(page);
  let tray = await openTray(page);
  await tray.getByRole('button', { name: 'Give Mallow dew drops' }).click();
  await expect.poll(async () => (await diag(page)).clip, { timeout: 5000 }).toBe('eat');
  await page.waitForTimeout(3600);
  const joyAfterFirst = await joy(page);
  const bondFirst = (await saved(page, 'tc.bond.v1')).state;
  expect(bondFirst.points).toBe(1);
  const fedAt = (await saved(page, 'tc.pet.v1')).state.lastCare.feed;
  expect(fedAt).toBeGreaterThanOrEqual(NOW.getTime());
  tray = await openTray(page);
  await tray.getByRole('button', { name: 'Give Mallow a pollen puff' }).click();
  // it still eats…
  await expect.poll(async () => (await diag(page)).care.snack.id, { timeout: 5000 }).toBe('pollen-puff');
  await page.waitForTimeout(800);
  // …but joy and the bond's points grew only the first time (the count of snacks still goes up)
  expect(await joy(page)).toBe(joyAfterFirst);
  const bond = (await saved(page, 'tc.bond.v1')).state;
  expect(bond.points).toBe(1);
  expect(bond.counts.feed).toBe(2);
  // the snack inside the cooldown leaves the time of the one that grew joy
  expect((await saved(page, 'tc.pet.v1')).state.lastCare.feed).toBe(fedAt);
  // the dock marks it as recently fed (flavor pass, shell: a soft ring in the care's colour, no corner badge)
  await page.waitForTimeout(600);
  await expect((await careButton(page, 'feed')).locator('[data-fresh]')).toHaveCount(1);
});

test('play throws the striped toy ball: shown, tilted and spinning', async ({ page }) => {
  await openHome(page);
  await care(page, 'play');
  await expect.poll(async () => (await diag(page)).care.toy.visible, { timeout: 5000 }).toBe(true);
  const a = (await diag(page)).care.toy;
  expect(a).toMatchObject({ kind: 'beach-ball', tiltDeg: -20 });
  await page.waitForTimeout(400);
  const b = (await diag(page)).care.toy;
  expect(b.spin).not.toBe(a.spin);
  expect((await diag(page)).clip).toBe('play');
  await expect.poll(async () => (await diag(page)).care.toy.visible, { timeout: 5000 }).toBe(false);
});

test('b6: phones grow the care props for their smaller Mallow; wide screens keep their size', async ({ page, isMobile }) => {
  await openHome(page);
  await care(page, 'play');
  await expect.poll(async () => (await diag(page)).care.toy.visible, { timeout: 5000 }).toBe(true);
  const toy = (await diag(page)).care.toy.scale;
  await expect.poll(async () => (await diag(page)).care.toy.visible, { timeout: 5000 }).toBe(false);
  await care(page, 'water');
  await expect.poll(async () => (await diag(page)).care.can.visible, { timeout: 5000 }).toBe(true);
  const can = (await diag(page)).care.can.scale;
  if (isMobile) {
    // 390×664: Mallow is about 127 px tall on Home (a desktop's 231): the props grow toward the most, 1.5×
    expect(toy).toBeGreaterThan(1.3);
    expect(toy).toBeLessThanOrEqual(1.5);
    expect(can).toBeCloseTo(toy, 1);
  } else {
    // a desktop's Mallow (about 231 px) is the size the props were drawn for
    expect(toy).toBeLessThanOrEqual(1.02);
    expect(can).toBeLessThanOrEqual(1.02);
  }
  await expect.poll(async () => (await diag(page)).care.can.visible, { timeout: 5000 }).toBe(false);
});

const quilt = (page: Page) => page.evaluate(() => {
  const d = (window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__!;
  return { ...d.quilt, base: d.focus.base };
});

/** After a tuck-in, the bedtime note may offer itself: skip it (it is not what this test is about). */
async function skipNote(page: Page) {
  const skip = page.getByRole('button', { name: 'Skip' });
  if (await skip.isVisible().catch(() => false)) await skip.click();
}

test('b6: Tuck in pulls a quilt up to Mallow’s chin; Wake takes it away', async ({ page }) => {
  await openHome(page);
  expect((await quilt(page)).state).toBe('off');
  await care(page, 'tuck');
  await expect.poll(async () => (await quilt(page)).base, { timeout: 6000 }).toBe('sleep');
  await expect.poll(async () => (await quilt(page)).state, { timeout: 4000 }).toBe('on');
  const on = await quilt(page);
  expect(on).toMatchObject({ visible: true, fades: false, opacity: 1, stage: 3 });
  expect(on.tris).toBeGreaterThan(500);
  expect(on.tris).toBeLessThan(2600);
  await skipNote(page);
  await care(page, 'wake');
  await expect.poll(async () => (await quilt(page)).state, { timeout: 3000 }).toBe('off');
  expect((await quilt(page)).visible).toBe(false);
});

test('b6: reduced motion: the quilt fades in and out where it rests', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openHome(page);
  await care(page, 'tuck');
  await expect.poll(async () => (await quilt(page)).state, { timeout: 6000 }).toBe('on');
  expect((await quilt(page)).fades).toBe(true);
  await skipNote(page);
  await care(page, 'wake');
  await expect.poll(async () => (await quilt(page)).state, { timeout: 3000 }).toBe('off');
});
