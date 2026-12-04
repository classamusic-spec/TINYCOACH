/**
 * The Island screen's pure rules (flavor pass, journal track): no React, no stores, no art, so the screen's first
 * chunk stays light and every rule is unit-tested (tests/unit/journal-rules.test.ts).
 *
 * - Where things live: `/island` is the journal's landing, `/island/journal/<page>` a page, `/island/wardrobe` and
 *   `/island/places` the other two sub-tabs. Old `/garden?tab=…` links land on the right place.
 * - Which journal pages show: a page appears only once it has something in it. Nothing is locked, greyed out or
 *   counted against a total; the landing never shows an empty grid.
 * - Firsts (the achievements): only the ones done, and the next one as one plain line.
 * - Hidden until earned: the Wardrobe shows what you own and what you can get now; Places hides worlds that aren't
 *   open yet behind one plain line.
 */

import { stageDef } from '@/game/rules/evolution';

/* ------------------------------------------------------------------ places in the screen */

export type IslandTab = 'journal' | 'wardrobe' | 'places';

/** Every journal page, in the landing's order. */
export const JOURNAL_PAGE_IDS = [
  'plants',
  'finds',
  'keepsakes',
  'postcards',
  'flowers',
  'visitors',
  'snacks',
  'play',
  'forms',
  'friendship',
  'firsts',
  'memories',
] as const;
export type JournalPageId = (typeof JOURNAL_PAGE_IDS)[number];

export function isJournalPageId(v: unknown): v is JournalPageId {
  return typeof v === 'string' && (JOURNAL_PAGE_IDS as readonly string[]).includes(v);
}

/** Noun titles (the landing's tiles and each page's heading). */
export const PAGE_TITLES: Record<JournalPageId, string> = {
  plants: 'Plants',
  finds: 'Finds',
  keepsakes: 'Keepsakes & stories',
  postcards: 'Postcards',
  flowers: 'Pressed flowers',
  visitors: 'Visitors',
  snacks: 'Snacks',
  play: 'Ways to play',
  forms: 'Forms',
  friendship: 'Friendship',
  firsts: 'Firsts',
  memories: 'Memories',
};

export const ISLAND_HOME = '/island';

/** The address of a sub-tab or a journal page. Memories is its own screen (`/memories`). */
export function islandPath(to: IslandTab | JournalPageId): string {
  switch (to) {
    case 'journal':
      return ISLAND_HOME;
    case 'wardrobe':
      return `${ISLAND_HOME}/wardrobe`;
    case 'places':
      return `${ISLAND_HOME}/places`;
    case 'memories':
      return '/memories';
    default:
      return `${ISLAND_HOME}/journal/${to}`;
  }
}

export type IslandRoute =
  | { tab: 'journal'; page: Exclude<JournalPageId, 'memories'> | null }
  | { tab: 'wardrobe' }
  | { tab: 'places' }
  /** Not a place on this screen (or not shown yet): go here instead, replacing the address. */
  | { redirect: string };

/**
 * What an `/island…` address shows. `wardrobeOpen` is `useUnlocked('wardrobe')`: while the wardrobe isn't shown yet,
 * its address falls back to the journal. Trailing slashes and letter case are forgiven; anything unknown goes to the
 * landing.
 */
export function parseIslandPath(pathname: string, wardrobeOpen: boolean): IslandRoute {
  const parts = pathname.toLowerCase().split('/').filter(Boolean);
  if (parts[0] !== 'island') return { redirect: ISLAND_HOME };
  const [, section, page, extra] = parts;
  if (!section) return { tab: 'journal', page: null };
  if (extra !== undefined) return { redirect: ISLAND_HOME };
  if (section === 'wardrobe' && !page) return wardrobeOpen ? { tab: 'wardrobe' } : { redirect: ISLAND_HOME };
  if (section === 'places' && !page) return { tab: 'places' };
  if (section === 'journal') {
    if (!page) return { redirect: ISLAND_HOME };
    if (page === 'memories') return { redirect: '/memories' };
    if (isJournalPageId(page) && page !== 'memories') return { tab: 'journal', page };
  }
  return { redirect: ISLAND_HOME };
}

/**
 * Where an old Garden address goes (`/garden`, `/garden?tab=…`): the Wardrobe was the Garden's default tab, so plain
 * `/garden` opens the Wardrobe (or the journal while the wardrobe isn't shown yet); Keepsakes is the journal's
 * landing; Places stays Places; Forms is a journal page now.
 */
export function gardenRedirect(search: string, wardrobeOpen: boolean): string {
  const tab = new URLSearchParams(search).get('tab');
  switch (tab) {
    case 'keepsakes':
      return ISLAND_HOME;
    case 'places':
      return islandPath('places');
    case 'evolutions':
      return islandPath('forms');
    default:
      return wardrobeOpen ? islandPath('wardrobe') : ISLAND_HOME;
  }
}

/* ------------------------------------------------------------------ which pages show */

/** What each page holds, counted from the saved stores (useJournalCounts.ts). Only ever things kept, never totals. */
export interface JournalCounts {
  /** Habits as plants: live habits plus the rooted plants of archived or deleted ones. */
  plants: number;
  finds: number;
  /** Keepsakes on the shelf (a keepsake whose story still waits in the mailbox isn't counted yet). */
  keepsakes: number;
  /** Trip and dream stories told. */
  stories: number;
  /** Postcards in the album (a card still riding home in the bag isn't counted yet). */
  postcards: number;
  flowers: number;
  /** Visitors met at least once. */
  visitors: number;
  /** Snacks tried. */
  snacks: number;
  /** Ways to play found. */
  ways: number;
  /** Care moments so far (any care, by touch or by button). */
  careMoments: number;
  /** The companion's form (0 seed … 5 Prism Guardian). */
  stage: number;
  islets: number;
  /** Bond milestones reached, and the bond's name ("Good friends"). */
  bondMilestones: number;
  bondName: string;
  /** Firsts done, and whether one beyond the hatch is done. */
  firsts: number;
  firstsBeyondHatch: number;
  /** Memory Jar notes. */
  notes: number;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Does this page have something in it yet?
 * - Plants: any habit (every habit is a plant from its first day).
 * - Ways to play: a way found, or any care at all. The page is also the button alternative to every gesture (each way
 *   has a hint and a Try it), so someone who can't do the gestures still reaches it after their first care.
 * - Forms: once the companion has grown past the Sprout (a brand-new companion has only its first form).
 * - Friendship: once the bond reaches its first milestone (the favourite kind of care).
 * - Firsts: once a first beyond the hatch is done (everyone has the hatch).
 * - Memories: once there's a note in the jar.
 */
export function pageHasItems(id: JournalPageId, c: JournalCounts): boolean {
  switch (id) {
    case 'plants':
      return c.plants > 0;
    case 'finds':
      return c.finds > 0;
    case 'keepsakes':
      return c.keepsakes + c.stories > 0;
    case 'postcards':
      return c.postcards > 0;
    case 'flowers':
      return c.flowers > 0;
    case 'visitors':
      return c.visitors > 0;
    case 'snacks':
      return c.snacks > 0;
    case 'play':
      return c.ways > 0 || c.careMoments > 0;
    case 'forms':
      return c.stage >= 2 || c.islets > 0;
    case 'friendship':
      return c.bondMilestones > 0;
    case 'firsts':
      return c.firstsBeyondHatch > 0;
    case 'memories':
      return c.notes > 0;
  }
}

/** The tile's one plain line: what is kept, never "x of y", "complete" or a percentage. */
export function pageLine(id: JournalPageId, c: JournalCounts): string {
  switch (id) {
    case 'plants':
      return plural(c.plants, 'plant', 'plants');
    case 'finds':
      return plural(c.finds, 'find', 'finds');
    case 'keepsakes':
      return [c.keepsakes > 0 && plural(c.keepsakes, 'keepsake', 'keepsakes'), c.stories > 0 && plural(c.stories, 'story', 'stories')].filter(Boolean).join(', ');
    case 'postcards':
      return plural(c.postcards, 'postcard', 'postcards');
    case 'flowers':
      return plural(c.flowers, 'flower', 'flowers');
    case 'visitors':
      return plural(c.visitors, 'visitor', 'visitors');
    case 'snacks':
      return `${c.snacks} tried`;
    case 'play':
      return c.ways > 0 ? `${c.ways} found` : 'Ways to try';
    case 'forms': {
      const forms = plural(Math.max(1, c.stage + 1), 'form', 'forms');
      return c.islets > 0 ? `${forms}, ${plural(c.islets, 'islet', 'islets')}` : forms;
    }
    case 'friendship':
      return c.bondName;
    case 'firsts':
      return plural(c.firsts, 'first', 'firsts');
    case 'memories':
      return plural(c.notes, 'note', 'notes');
  }
}

export interface JournalTile {
  id: JournalPageId;
  title: string;
  line: string;
}

/** The landing's tiles: only pages with something in them, in the journal's order. */
export function journalTiles(c: JournalCounts): JournalTile[] {
  return JOURNAL_PAGE_IDS.filter((id) => pageHasItems(id, c)).map((id) => ({ id, title: PAGE_TITLES[id], line: pageLine(id, c) }));
}

/* ------------------------------------------------------------------ Firsts */

export interface FirstsInput {
  hatched: boolean;
  /** Tiny steps done (habit completions saved). */
  steps: number;
  stage: number;
  postcards: number;
  careMoments: number;
  level: number;
}

/** A first's drawn art key (design-system/stickers/achievements.tsx `ACHIEVEMENT_STICKERS`). */
export type FirstSticker =
  | 'egg-sprout'
  | 'sprout-soil'
  | 'leafy-sprig'
  | 'round-tree'
  | 'budling-bud'
  | 'blossom-daisy'
  | 'starbloom-crystals'
  | 'prism-gem'
  | 'envelope-heart'
  | 'watering-can'
  | 'rosette-5';

export interface FirstDef {
  id: string;
  sticker: FirstSticker;
  title: string;
  /** What it was, in the past tense (on its card). */
  body: string;
  /** What brings it, as a plain instruction (the "next" line). */
  how: string;
  done: (i: FirstsInput) => boolean;
}

/** A form's "how" line, from the one schedule (evolution.ts): "Show up on 30 days to grow into a Blossom." */
function growHow(stage: number): string {
  const s = stageDef(stage);
  return `Show up on ${s.minDays} days to grow into a ${s.name}.`;
}

/**
 * In the order most people reach them, so "next" is usually the closest one. (arc: with the year-long forms the
 * later forms come after the step counts, so the "next" line is a nearer first for longer.)
 */
export const FIRSTS: readonly FirstDef[] = [
  { id: 'hatch', sticker: 'egg-sprout', title: 'Hello, world', body: 'Your companion hatched.', how: 'Hatch your companion.', done: (i) => i.hatched },
  { id: 'first', sticker: 'sprout-soil', title: 'First tiny step', body: 'You did your first tiny step.', how: 'Do one tiny step.', done: (i) => i.steps >= 1 },
  { id: 'post', sticker: 'envelope-heart', title: 'Pen pal', body: 'A postcard came home.', how: 'Fill a Sunbeam with tiny steps to get a postcard.', done: (i) => i.postcards > 0 },
  { id: 'budling', sticker: 'budling-bud', title: 'Budding', body: 'Grew into a Budling.', how: growHow(2), done: (i) => i.stage >= 2 },
  { id: 'care', sticker: 'watering-can', title: 'Gentle caretaker', body: '10 care moments.', how: 'Care for your companion 10 times.', done: (i) => i.careMoments >= 10 },
  { id: 'ten', sticker: 'leafy-sprig', title: 'Ten tiny steps', body: 'You did 10 tiny steps.', how: 'Do 10 tiny steps.', done: (i) => i.steps >= 10 },
  { id: 'lvl5', sticker: 'rosette-5', title: 'Level 5', body: 'Grew to level 5.', how: 'Reach level 5.', done: (i) => i.level >= 5 },
  { id: 'fifty', sticker: 'round-tree', title: 'Fifty tiny steps', body: 'You did 50 tiny steps.', how: 'Do 50 tiny steps.', done: (i) => i.steps >= 50 },
  { id: 'blossom', sticker: 'blossom-daisy', title: 'In bloom', body: 'Grew into a Blossom.', how: growHow(3), done: (i) => i.stage >= 3 },
  { id: 'star', sticker: 'starbloom-crystals', title: 'Stargazer', body: 'Grew into a Starbloom.', how: growHow(4), done: (i) => i.stage >= 4 },
  { id: 'prism', sticker: 'prism-gem', title: 'Guardian', body: 'Grew into a Prism Guardian.', how: growHow(5), done: (i) => i.stage >= 5 },
];

export function firstsDone(i: FirstsInput): FirstDef[] {
  return FIRSTS.filter((f) => f.done(i));
}

/** The one not done yet that comes next, or null when every first is done. */
export function nextFirst(i: FirstsInput): FirstDef | null {
  return FIRSTS.find((f) => !f.done(i)) ?? null;
}

/* ------------------------------------------------------------------ hidden until earned */

/** The few fields the visibility rules read from a catalog item (hats, places and decor share them). */
export interface ShelfItem {
  id: string;
  price: number;
  minStage?: number;
  /** Seasonal hats are on the shelf only in their season (catalog.ts `onShelf`). */
  inSeason?: boolean;
  /** A slot's free default (decor): always yours. */
  isDefault?: boolean;
  /** Framed postcard sets: free once the set is complete. */
  set?: string;
}

export interface ShelfContext {
  owned: readonly string[];
  stage: number;
  /**
   * What the person could spend: the larger of the Dewdrops when the Wardrobe opened and now. Taking the opening
   * balance means buying something never makes the rest of the shelf vanish mid-visit; the next visit shows only what
   * the new balance reaches.
   */
  budget: number;
  /** Framed sets offered (their postcard set is complete). */
  framesOffered?: ReadonlySet<string>;
}

/**
 * Wardrobe (hats and island decor): what you own, and what you can get now (its form reached, in season, and within
 * your Dewdrops). Pieces not earned yet don't appear at all: no padlocks, no greyed cards, no prices you can't reach.
 */
export function wardrobeShows(item: ShelfItem, ctx: ShelfContext): boolean {
  if (item.isDefault || ctx.owned.includes(item.id)) return true;
  if (item.set) return ctx.framesOffered?.has(item.id) ?? false;
  if (item.minStage && ctx.stage < item.minStage) return false;
  if (item.inSeason === false) return false;
  return item.price <= ctx.budget;
}

/**
 * Places keep their rules (owned and buyable places show, with their price), except: a world that opens with a form
 * isn't shown before that form, and priced places wait until Dewdrops are shown (the wardrobe). What's hidden is
 * mentioned in one plain line (`placesNote`).
 */
export function placeShows(item: ShelfItem, ctx: { owned: readonly string[]; stage: number; wardrobeOpen: boolean }): boolean {
  if (item.minStage && ctx.stage < item.minStage) return false;
  if (item.price === 0 || ctx.owned.includes(item.id)) return true;
  return ctx.wardrobeOpen;
}

/** The one line under Places when some places aren't shown yet (no names, no padlocks, no countdown). */
export const PLACES_MORE = 'More places open as you keep showing up.';
/** The one line under the Wardrobe. */
export const WARDROBE_MORE = 'New pieces arrive as you keep showing up.';
/** And when a seasonal hat you don't have is resting out of season. */
export const WARDROBE_SEASONAL = 'Seasonal hats come back in their own season.';
/** The landing's last line, with the companion's own name. (b7 audit: it said "keep going", a banned push: VOICE.md) */
export function journalMore(name: string): string {
  return `More pages appear as you and ${name.trim() || 'Mallow'} spend days together.`;
}
