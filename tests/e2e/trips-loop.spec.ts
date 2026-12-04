/**
 * Trips batch, through the real app on both projects (clock pinned, New York time):
 * - a partial day (1 of 3 steps) packs a bag that says when Mallow is back; the first packing card offers a calendar
 *   hello (no "Not now"); filling the Sunbeam later puts its postcard in the bag; hours later the story is home with it;
 * - after the first week, a story waits in the mailbox: no modal on Home, a Today notice and the island mailbox's flag;
 *   "Read it", "Read later", and a tap on the 3D mailbox (or its QA hook when the Today sheet covers it);
 * - a story told before is one short page (plus its postcard);
 * - a night start: the tour ends with a tuck-in, and the dream is waiting in the morning.
 */
import { expect, test, type Page } from '@playwright/test';
import { energyAskedOn, finishTour } from './helpers';
// explore: trips go to a named place on the island (relative import: the spec runner has no '@/…' alias)
import { tripPlaceById } from '../../src/game/rules/tripPlaces';

test.use({ timezoneId: 'America/New_York' });

/** 2026-12-01 (a Tuesday) at a New York hour (EST = UTC−5). */
const ny = (hour: number, minute = 0, day = 1) => new Date(Date.UTC(2026, 11, day, hour + 5, minute));

interface TripSeed {
  /** Habits today (all daily). */
  habits?: number;
  /** Stories already told (the first week of stories is over at 7). */
  told?: number;
  /** One story waiting in the mailbox: its story id and postcard (null: its Sunbeam never filled). */
  waiting?: { storyId: string; postcardId: string | null; seen?: boolean; kind?: 'trip' | 'dream' };
  /** Onboarded and hatched today, with the tour still to come. */
  tourToCome?: boolean;
}

const MEADOW = ['meadow-dandelion', 'meadow-far-hill', 'meadow-butterfly-school', 'meadow-cloud-names', 'meadow-bee-choir', 'meadow-ribbon-stream'];

/** A garden on this device (Mochi the Budling, hatched on Nov 28 — or hatched today with the tour still to come), written before the app runs. */
async function seed(page: Page, at: Date, o: TripSeed = {}) {
  await page.clock.install({ time: at });
  await page.addInitScript(
    ([o, now, MEADOW_IDS]: [TripSeed, number, string[]]) => {
      if (sessionStorage.getItem('tc.e2e.seeded')) return;
      sessionStorage.setItem('tc.e2e.seeded', '1');
      sessionStorage.setItem('tc.splash.seen', '1');
      localStorage.clear();
      const put = (k: string, state: unknown, version = 1) => localStorage.setItem(k, JSON.stringify({ state, version }));
      // flavor pass: everything shown, no introductions (shared contract 1's test override)
      put('tc.disclosure.v1', { all: true });
      const iso = new Date(now).toISOString();
      const today = '2026-12-01';
      const hatchDay = o.tourToCome ? today : '2026-11-28';
      const consent = (key: string) => ({ key, granted: true, version: '2026-11-draft-1', at: iso });
      put('tc.profile.v1', {
        onboarded: true,
        demo: false,
        displayName: 'Sam',
        petName: 'Mochi',
        goals: ['selfcare'],
        wantsLittleSprouts: false,
        tutorialDone: !o.tourToCome,
        createdAt: iso,
        consents: [consent('terms'), consent('privacy')],
        lastActiveDay: o.tourToCome ? today : '2026-11-30',
        welcomedOn: null,
        gentleUntil: null,
      });
      const titles = ['Drink a glass of water', 'Read a page', 'Stretch for a minute', 'Step outside'];
      put('tc.habits.v1', {
        habits: titles.slice(0, o.habits ?? 3).map((title, i) => ({
          id: `habit_e2e_${i}`,
          title,
          emoji: '💧',
          category: 'hydration',
          size: 'tiny',
          timeOfDay: 'anytime',
          schedule: { kind: 'daily' },
          lowEnergy: 'Just a little',
          steps: [],
          createdAt: iso,
          archived: false,
          order: i,
        })),
        completions: {},
        stepChecks: {},
        restDays: [],
      });
      put(
        'tc.progress.v1',
        {
          hatched: true,
          stage: o.tourToCome ? 1 : 2,
          xpTotal: 5,
          dew: 1,
          awards: { 'hatch:first-step': { amount: 5, dew: 1, reason: 'bonus', dateKey: hatchDay, at: iso } },
          claimedLevel: 1,
          pendingEvolution: null,
          evolutionHistory: o.tourToCome ? [{ stage: 1, at: iso, xp: 0 }] : [{ stage: 1, at: iso, xp: 0 }, { stage: 2, at: iso, xp: 0 }],
          sunbeam: o.tourToCome ? { [today]: { keys: ['hatch:first-step'], claimed: false, goal: 4 } } : {},
          postcards: [],
          history: [],
          deckSeed: 'e2eseed01',
          // (a Budling with three days showed up: today's steps bring no evolution mid-test; Blossom is at 7)
          showedUpDays: o.tourToCome ? [today] : ['2026-11-28', '2026-11-29', '2026-11-30'],
        },
        3,
      );
      put('tc.pet.v1', {
        joy: 3,
        joyUpdatedAt: now,
        lastCare: {},
        careCount: 0,
        asleep: false,
        wokeAt: now,
        owned: ['env-meadow'],
        equippedHat: null,
        environment: 'env-meadow',
        decor: [],
      });
      // Week in bloom and welcome back stay out of the way (this week's card seen, no gap).
      const monday = '2026-11-30';
      put('tc.memories.v1', { notes: [], noteOfferedOn: null, happyOfferedOn: null, weekCardWeek: monday, themes: [] });
      const trip = (n: number, storyId: string, day: string, extra: Record<string, unknown> = {}) => ({
        id: `trip-${day}-${n}`,
        kind: 'trip',
        world: 'env-meadow',
        storyId,
        postcardId: 'pc-acorn',
        keepsakeId: null,
        tripNumber: n,
        dateKey: day,
        packedAt: now - 86_400_000 * 3,
        departedAt: now - 86_400_000 * 3,
        departedDay: day,
        returnedAt: now - 86_400_000 * 2,
        toldAt: null,
        ...extra,
      });
      const told = Array.from({ length: o.told ?? 0 }, (_, i) =>
        trip(i + 1, `trip-${MEADOW_IDS[i % MEADOW_IDS.length]}`, `2026-11-${String(10 + i).padStart(2, '0')}`, { toldAt: now - 86_400_000 }),
      );
      const stories = o.waiting
        ? [
            o.waiting.kind === 'dream'
              ? { ...trip(0, o.waiting.storyId, '2026-11-30'), id: 'dream-2026-11-30-1', kind: 'dream', postcardId: null, tripNumber: null, wakeDay: today }
              : trip(told.length + 1, o.waiting.storyId, '2026-11-30', { postcardId: o.waiting.postcardId }),
          ]
        : [];
      put(
        'tc.expeditions.v1',
        {
          current: null,
          stories,
          history: told,
          keepsakes: [],
          tripsTaken: told.length + (o.waiting && o.waiting.kind !== 'dream' ? 1 : 0),
          tripsByWorld: told.length ? { 'env-meadow': told.length } : {},
          dreamsDreamt: o.waiting?.kind === 'dream' ? 1 : 0,
          storiesSeen: [...new Set([...told.map((t) => t.storyId), ...(o.waiting?.seen ? [o.waiting.storyId] : [])])],
        },
        2,
      );
    },
    [o, at.getTime(), MEADOW] as [TripSeed, number, string[]],
  );
}

type Qa = {
  __THREE_GAME_DIAGNOSTICS__?: { mailbox: { up: boolean; screen: { x: number; y: number; z: number } } };
  __THREE_GAME_TEST_HOOKS__?: { tapMailbox: () => boolean; setState: (s: string) => boolean };
};

const trips = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('tc.expeditions.v1') ?? '{"state":{}}').state as {
    current: { kind: string; postcardId: string | null; tripNumber: number | null; place?: string } | null;
    stories: { readLaterAt?: number; toldAt: number | null }[];
    history: unknown[];
  });
const flagUp = (page: Page) => page.evaluate(() => (window as unknown as Qa).__THREE_GAME_DIAGNOSTICS__?.mailbox.up ?? null);
const shots = (page: Page, name: string) => page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-trips-${name}.png` });

test('a partial day packs a bag; a full Sunbeam adds the postcard; hours later the story is home with it', async ({ page }) => {
  await seed(page, ny(14), { habits: 3 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Complete Drink a glass of water' }).first().click();
  const packing = page.getByRole('dialog', { name: 'Mochi packed a little bag!' });
  await expect(packing).toBeVisible({ timeout: 10_000 });
  await expect(packing).toContainText('Your first tiny step today');
  await expect(packing).toContainText('Back this evening with a story for you.');
  await expect(packing).not.toContainText('postcard');
  // explore: the bag names the place on the island it explores
  const place = tripPlaceById((await trips(page)).current?.place)!;
  expect(place).toBeTruthy();
  await expect(packing.getByTestId('trip-destination')).toHaveText(`Off ${place.to}`);
  // The first packing card ever: a hello tomorrow, through the calendar (no "Not now": closing skips it).
  const offer = packing.getByTestId('trip-reminder-offer');
  await expect(offer).toContainText('Want a hello from Mochi tomorrow morning?');
  await expect(packing.getByRole('button', { name: /not now/i })).toHaveCount(0);
  await offer.getByRole('button', { name: 'Set it up' }).click();
  await expect(offer.getByRole('link', { name: /Add to my calendar/ })).toHaveAttribute('href', '/reminders/daily-0900.ics');
  await shots(page, '01-packing-offer');
  await packing.getByRole('button', { name: 'Have a lovely trip' }).click();
  await expect(packing).toHaveCount(0);
  expect((await trips(page)).current).toMatchObject({ kind: 'trip', postcardId: null, tripNumber: 1 });

  // The other two steps: the one that fills the Sunbeam puts its postcard in the bag.
  await page.getByRole('button', { name: 'Complete Read a page' }).first().click();
  await page.getByRole('button', { name: 'Complete Stretch for a minute' }).first().click();
  const ride = page.getByRole('dialog', { name: 'The postcard is in the bag' });
  await expect(ride).toBeVisible({ timeout: 10_000 });
  await expect(ride).toContainText('Today’s Sunbeam is full!');
  await expect(ride).toContainText('+15');
  await shots(page, '02-ride-along');
  await ride.getByRole('button', { name: 'Close' }).click();
  const riding = (await trips(page)).current;
  expect(riding?.postcardId).toMatch(/^pc-/);

  // Step away (the bag sets off), then come back five hours later: Mochi is home, and the story (one of the first
  // week) opens by itself.
  await page.goto('/habits');
  await expect(page.getByRole('heading', { name: 'Habits' })).toBeVisible();
  await page.clock.setSystemTime(ny(19, 10));
  await page.goto('/');
  const story = page.getByRole('dialog', { name: 'Mochi is home!' });
  await expect(story).toBeVisible({ timeout: 15_000 });
  for (let i = 0; i < 3; i += 1) await story.getByRole('button', { name: 'Next' }).click();
  await expect(story).toContainText('A postcard for you');
  await story.getByRole('button', { name: 'Thank you, Mochi!' }).click();
  // (b4/home: on a busy machine the card took 12.9 s to leave after its last tap on the base build too, against this
  // check's 15 s; measured, not caused by Home's layout, and noted for the lead)
  await expect(story).toHaveCount(0, { timeout: 30_000 });
  expect((await trips(page)).history).toHaveLength(1);
});

test('after the first week a story waits in the mailbox: the Today notice, Read later, and the island mailbox', async ({ page }) => {
  await seed(page, ny(9), { told: 7, waiting: { storyId: 'trip-woodland-acorn-trade', postcardId: 'pc-acorn' } });
  await page.goto('/');
  const notice = page.getByTestId('mailbox-notice');
  // (a trip saved before places existed keeps its world's name)
  await expect(notice).toContainText('Mochi is back from the Sunny meadow. Its story is in the mailbox.');
  // No story over Home by itself any more.
  await page.waitForTimeout(2500);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect.poll(() => flagUp(page), { timeout: 15_000 }).toBe(true);
  await shots(page, '03-mailbox-notice');

  await notice.getByRole('button', { name: 'Read it' }).click();
  const story = page.getByRole('dialog', { name: 'Mochi is home!' });
  await expect(story).toBeVisible();
  await story.getByRole('button', { name: 'Read later' }).click();
  await expect(story).toHaveCount(0);
  expect((await trips(page)).stories[0]).toMatchObject({ toldAt: null, readLaterAt: expect.any(Number) });
  await expect(notice).toBeVisible();
  expect(await flagUp(page)).toBe(true);

  // A tap on the island's mailbox opens it (straight on the canvas when the Today sheet leaves it in view).
  const at = await page.evaluate(() => (window as unknown as Qa).__THREE_GAME_DIAGNOSTICS__!.mailbox.screen);
  const vp = page.viewportSize()!;
  const x = at.x * vp.width;
  const y = at.y * vp.height;
  const onCanvas = await page.evaluate(([px, py]) => document.elementFromPoint(px, py)?.tagName === 'CANVAS', [x, y]);
  test.info().annotations.push({ type: 'mailbox tap', description: onCanvas ? 'a real tap on the canvas' : 'the QA hook (covered)' });
  if (onCanvas) await page.mouse.click(x, y);
  else await page.evaluate(() => (window as unknown as Qa).__THREE_GAME_TEST_HOOKS__!.tapMailbox());
  await expect(story).toBeVisible();
  for (let i = 0; i < 3; i += 1) await story.getByRole('button', { name: 'Next' }).click();
  await story.getByRole('button', { name: 'Thank you, Mochi!' }).click();
  await expect(story).toHaveCount(0);
  await expect(notice).toHaveCount(0);
  await expect.poll(() => flagUp(page)).toBe(false);
  // Nothing waiting: the mailbox only wiggles (no card, no text).
  expect(await page.evaluate(() => (window as unknown as Qa).__THREE_GAME_TEST_HOOKS__!.tapMailbox())).toBe(false);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('a story told before is one short page and its postcard: two taps', async ({ page }) => {
  await seed(page, ny(9), { told: 7, waiting: { storyId: 'trip-meadow-far-hill', postcardId: 'pc-acorn', seen: true } });
  await page.goto('/');
  await page.getByTestId('mailbox-notice').getByRole('button', { name: 'Read it' }).click();
  const story = page.getByRole('dialog', { name: 'Mochi is home!' });
  await expect(story).toContainText('The far side: it happened again. I didn’t mind.');
  await shots(page, '04-repeat');
  await story.getByRole('button', { name: 'Next' }).click();
  await expect(story).toContainText('A postcard for you');
  await story.getByRole('button', { name: 'Thank you, Mochi!' }).click();
  await expect(story).toHaveCount(0);
});

test('a night start: the tour ends with a tuck-in, and the dream is waiting in the morning', async ({ page }) => {
  await seed(page, ny(21), { tourToCome: true });
  await page.goto('/');
  await finishTour(page, { night: 'tuck' });
  await expect(page.getByText('Sweet dreams, Mochi')).toBeVisible({ timeout: 10_000 });
  expect((await trips(page)).current).toMatchObject({ kind: 'dream' });
  await shots(page, '05-night-dream');
  // The next morning: the dream comes home (and opens by itself: the first week of stories). (b7 morning: after Mallow's
  // good morning and the morning reveal, which points at the mailbox first; b7 energy: the day's energy question, asked)
  await energyAskedOn(page, '2026-12-02');
  await page.clock.setSystemTime(ny(8, 0, 2));
  await page.reload();
  const dream = page.getByRole('dialog', { name: 'Mochi had a dream' });
  await expect(dream).toBeVisible({ timeout: 30_000 });
  await expect(dream).toContainText('Good morning!');
});
