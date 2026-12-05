/**
 * b11, the Supporter pack in the app (features/supporter, game/rules/supporter.ts). Seeded saves, pinned clock (UTC);
 * the locked screens through the dev QA hook (`__TC_SUPPORTER__.gate(true)`, this session only):
 * - lock off (now, and the web preview): Places, the Wardrobe and the Island shelf show no pack label, and the later
 *   forms' worlds work like any place (chosen without being added to what the person owns);
 * - lock on: a world the form has reached shows its picture, its name and the "Supporter pack" label; pressing it opens
 *   the calm card ("It comes with the Supporter pack."), "See the pack" opens the pack's page, nothing is spent;
 *   (a pack hat the same, once the catalog holds one: track "collection");
 * - an evolution to Blossom without the pack: the form grows, the companion stays home, and a calm note says once what
 *   Blossom's world is ("See the pack" / "Not now");
 * - the pack unlocked (QA): every world is usable and the page thanks;
 * - a Prism Guardian's save from before keeps all three worlds, with the lock on;
 * - Settings → Supporter pack, with no price anywhere; no console errors; mobile and desktop.
 */
import { expect, test, type Page } from '@playwright/test';
import { openSeeded, seedEntries, TODAY } from './islands-seed';
import { arcEntries, openArc } from './arcSeed';
import { CATALOG } from '../../src/features/garden/catalog';

test.use({ timezoneId: 'UTC' });

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

type Env = { state: Record<string, unknown>; version: number };
function edit(entries: Record<string, string>, key: string, fn: (s: Record<string, unknown>) => void) {
  const env = JSON.parse(entries[key]!) as Env;
  fn(env.state);
  entries[key] = JSON.stringify(env);
}

/** A garden at `stage` living in the meadow, owning no later world; `kept`: this device already ran the keep pass. */
function garden(stage: number, { kept = true, days = 200 }: { kept?: boolean; days?: number } = {}): Record<string, string> {
  const e = seedEntries({ days, stage, env: 'env-meadow' });
  edit(e, 'tc.pet.v1', (s) => {
    s.owned = ['env-meadow', 'decor-lanterns'];
  });
  if (kept) e['tc.supporter.v1'] = JSON.stringify({ state: { unlocked: false, unlockedAt: '', kept: true }, version: 1 });
  return e;
}

const saved = <T = Record<string, unknown>>(page: Page, key: string) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '{"state":{}}').state, key) as Promise<T>;
type Pet = { owned: string[]; environment: string; equippedHat: string | null };
type Progress = { dew: number; stage: number };

const qa = async (page: Page, call: 'gate' | 'unlock', on: boolean) => {
  await page.waitForFunction(() => !!(window as unknown as { __TC_SUPPORTER__?: unknown }).__TC_SUPPORTER__);
  await page.evaluate(([c, v]) => (window as unknown as { __TC_SUPPORTER__: Record<string, (on: boolean) => void> }).__TC_SUPPORTER__[c]!(v), [call, on] as const);
};

const card = (page: Page, name: string) => page.getByRole('button', { name: new RegExp(`^${name}`) });
const PACK_HAT = CATALOG.find((i) => i.kind === 'hat' && i.supporter);

test('lock off: no pack label anywhere, and the later forms’ worlds work like any place', async ({ page }) => {
  const errors = watchErrors(page);
  await openSeeded(page, garden(4), '/island/places');
  await expect(page.getByRole('radio', { name: 'Places', checked: true })).toBeVisible({ timeout: 30_000 });
  const grove = card(page, 'Starlight grove');
  await expect(grove).toContainText('Owned');
  await expect(card(page, 'Honey bloom garden')).toContainText('Owned');
  await expect(page.getByText('Supporter pack')).toHaveCount(0);
  await grove.click();
  await expect(grove).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => (await saved<Pet>(page, 'tc.pet.v1')).environment).toBe('env-starbloom');
  // chosen through the pack, not added to what the person owns
  expect((await saved<Pet>(page, 'tc.pet.v1')).owned).not.toContain('env-starbloom');
  await page.getByRole('radio', { name: 'Wardrobe' }).click();
  await expect(page.getByRole('heading', { name: 'Island pieces' })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Supporter pack')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('lock on: a reached world shows the label and opens the calm card; See the pack opens the page; nothing is spent', async ({ page }) => {
  const errors = watchErrors(page);
  await openSeeded(page, garden(4), '/island/places');
  await expect(page.getByRole('radio', { name: 'Places', checked: true })).toBeVisible({ timeout: 30_000 });
  await qa(page, 'gate', true);
  const before = { dew: (await saved<Progress>(page, 'tc.progress.v1')).dew, pet: await saved<Pet>(page, 'tc.pet.v1') };
  const bloom = card(page, 'Honey bloom garden');
  await expect(bloom).toContainText('Supporter pack');
  await expect(card(page, 'Starlight grove')).toContainText('Supporter pack');
  await expect(card(page, 'Sunny meadow')).not.toContainText('Supporter pack');
  // the picture stays: every card still draws its sticker
  await expect(bloom.locator('svg').first()).toBeVisible();
  await bloom.click();
  const dialog = page.getByRole('alertdialog', { name: 'Honey bloom garden' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('It comes with the Supporter pack.');
  await expect(dialog).toContainText('Blossom’s own world.');
  await expect(dialog).not.toContainText(/\$|€|price|limited/i);
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toHaveCount(0);
  // nothing moved, nothing spent, nothing owned
  const after = await saved<Pet>(page, 'tc.pet.v1');
  expect(after.environment).toBe('env-meadow');
  expect(after.owned).toEqual(before.pet.owned);
  expect((await saved<Progress>(page, 'tc.progress.v1')).dew).toBe(before.dew);

  if (PACK_HAT) {
    await page.getByRole('radio', { name: 'Wardrobe' }).click();
    const hat = card(page, PACK_HAT.name);
    await expect(hat).toContainText('Supporter pack');
    await hat.click();
    await expect(page.getByRole('alertdialog', { name: PACK_HAT.name })).toContainText('It comes with the Supporter pack.');
    await page.getByRole('alertdialog', { name: PACK_HAT.name }).getByRole('button', { name: 'Close' }).click();
    expect((await saved<Pet>(page, 'tc.pet.v1')).equippedHat).toBe(before.pet.equippedHat);
    await page.getByRole('radio', { name: 'Places' }).click();
  }

  await card(page, 'Starlight grove').click();
  await page.getByRole('alertdialog', { name: 'Starlight grove' }).getByRole('link', { name: 'See the pack' }).click();
  await expect(page).toHaveURL(/\/supporter$/);
  await expect(page.getByRole('heading', { name: 'The Supporter pack', level: 1 })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('button', { name: 'Coming with the app' })).toBeDisabled();
  await expect(page.getByText('In this preview, everything in the pack is open to try.')).toHaveCount(0);
  expect((await saved<Progress>(page, 'tc.progress.v1')).dew).toBe(before.dew);
  expect(errors).toEqual([]);
});

test('an evolution to Blossom without the pack: the form grows, the companion stays home, and a calm note comes once', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = watchErrors(page);
  await openArc(page, arcEntries({ days: 31, lastDay: '2026-12-02', stage: 2, lastActiveDay: '2026-12-02', weekCardWeek: '2026-11-30' }), new Date(`${TODAY}T10:00:00Z`));
  await qa(page, 'gate', true);
  await expect(page.getByText(/is growing…/)).toBeVisible({ timeout: 30_000 });
  const reveal = page.getByRole('dialog', { name: /evolved into/ });
  await expect(reveal).toBeVisible({ timeout: 20_000 });
  await expect(reveal).toContainText('Blossom');
  // the card doesn't promise a new place it can't open
  await expect(reveal).not.toContainText('A new place opens');
  await page.waitForTimeout(800);
  await reveal.getByRole('button', { name: 'Wonderful!' }).click();
  await expect.poll(async () => (await saved<Progress>(page, 'tc.progress.v1')).stage, { timeout: 15_000 }).toBe(3);

  const note = page.getByRole('alertdialog', { name: 'Blossom’s own world' });
  await expect(note).toBeVisible({ timeout: 20_000 });
  await expect(note).toContainText('Blossom has its own world, the Honey bloom garden. It comes with the Supporter pack.');
  await expect(note).toContainText('Mallow stays in the Sunny meadow.');
  await expect(note.getByRole('link', { name: 'See the pack' })).toBeVisible();
  await expect(page.getByText('Welcome to Honey bloom garden')).toHaveCount(0);
  await note.getByRole('button', { name: 'Not now' }).click();
  await expect(note).toHaveCount(0);
  const pet = await saved<Pet>(page, 'tc.pet.v1');
  expect(pet.environment).toBe('env-meadow');
  expect(pet.owned).not.toContain('env-blossom');
  // once: it never comes back
  await page.waitForTimeout(10_000);
  await expect(note).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the pack unlocked (QA): every world is usable, and the page thanks (Settings → Supporter pack)', async ({ page }) => {
  const errors = watchErrors(page);
  await openSeeded(page, garden(4), '/island/places');
  await expect(page.getByRole('radio', { name: 'Places', checked: true })).toBeVisible({ timeout: 30_000 });
  await qa(page, 'gate', true);
  await expect(card(page, 'Starlight grove')).toContainText('Supporter pack');
  await qa(page, 'unlock', true);
  await expect(page.getByText('Supporter pack')).toHaveCount(0);
  await card(page, 'Starlight grove').click();
  await expect.poll(async () => (await saved<Pet>(page, 'tc.pet.v1')).environment).toBe('env-starbloom');
  // in the app (a reload would forget QA's lock): Settings → Supporter pack
  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('link', { name: /^Supporter pack/ }).click();
  await expect(page.getByRole('heading', { name: 'The Supporter pack', level: 1 })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Thank you for supporting the island.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Coming with the app' })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a Prism Guardian’s save from before keeps all three worlds, with the lock on', async ({ page }) => {
  const errors = watchErrors(page);
  await openSeeded(page, garden(5, { kept: false, days: 320 }), '/island/places');
  await expect(page.getByRole('radio', { name: 'Places', checked: true })).toBeVisible({ timeout: 30_000 });
  const pet = await saved<Pet>(page, 'tc.pet.v1');
  expect(pet.owned).toEqual(expect.arrayContaining(['env-blossom', 'env-starbloom', 'env-prism']));
  expect((await saved(page, 'tc.supporter.v1')).kept).toBe(true);
  await qa(page, 'gate', true);
  for (const name of ['Honey bloom garden', 'Starlight grove', 'Prism isle']) {
    await expect(card(page, name)).toContainText('Owned');
    await expect(card(page, name)).not.toContainText('Supporter pack');
  }
  await card(page, 'Prism isle').click();
  await expect.poll(async () => (await saved<Pet>(page, 'tc.pet.v1')).environment).toBe('env-prism');
  expect(errors).toEqual([]);
});

test('Settings → Supporter pack: the page in the preview, every part with pictures, and no price anywhere', async ({ page }) => {
  const errors = watchErrors(page);
  await openSeeded(page, garden(2), '/settings');
  const row = page.getByRole('link', { name: /^Supporter pack/ });
  await row.scrollIntoViewIfNeeded();
  await expect(row).toContainText('Optional extras for your island, paid once.');
  await row.click();
  await expect(page).toHaveURL(/\/supporter$/);
  await expect(page.getByRole('heading', { name: 'The Supporter pack', level: 1 })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Extras for your island, paid once. Everything that helps you do things stays free.')).toBeVisible();
  const parts = page.locator('section[data-part]');
  await expect(parts).toHaveCount(6);
  expect(await parts.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.part))).toEqual(['realms', 'looks', 'hats', 'decor', 'themes', 'room']);
  for (const part of await parts.all()) expect(await part.locator('svg').count()).toBeGreaterThan(0);
  await expect(page.getByRole('region', { name: 'Each later form’s own world' })).toContainText('Honey bloom garden');
  await expect(page.getByRole('region', { name: 'Free forever' })).toContainText('Free forever: every habit, routine, timer and helper, Calm mode, every form Mallow grows into, your data and the help pages.');
  await expect(page.getByText('In this preview, everything in the pack is open to try.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Coming with the app' })).toHaveCount(0);
  const text = (await page.locator('main').innerText()).toLowerCase();
  for (const bad of ['$', '€', '£', 'price', 'limited', 'countdown', 'only today']) expect(text).not.toContain(bad);
  // back to Settings
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page).toHaveURL(/\/settings$/);
  expect(errors).toEqual([]);
});
