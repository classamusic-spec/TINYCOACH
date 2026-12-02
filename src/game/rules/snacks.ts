/**
 * Snacks — the Feed care action's little menu (care batch).
 *
 * - **The pool:** 20 everyday snacks that suit a botanical creature (dew drops, a sun cookie, nectar tea…) and one
 *   special per season (a strawberry in spring, a melon slice in summer, an acorn cookie in autumn, warm cocoa in
 *   winter; `world/seasons.ts` says which season it is). Every snack is equal: no rarity, no odds, no prices.
 * - **Today's tray:** 3 snacks, the same all day for this person (their `deckSeed` and the logical day). Days come in
 *   blocks of 7; each block is a fresh shuffle of the season's 21 snacks, 3 a day, so every snack (the season's
 *   special too) shows once a week and nothing repeats inside a block.
 * - **Tastes:** each person's companion has 3 favorites among the everyday snacks, fixed by the seed (no odds, never
 *   rerolled); every other snack is liked. Nothing is ever disliked. A favorite is "found" the first time it's eaten.
 * - **The Snack book** (`stores/snackStore.ts`): every snack tried (and the day), the favorites found. It only grows.
 * - **Mallow's choice:** a quick pick for people who'd rather not choose: a favorite on today's tray, else one not
 *   tried yet, else the first.
 * - Little Sprouts: none of this (the care dock is adult Home only).
 *
 * Pure and three.js-free: the tray, the Snack book and the 3D snack prop (world/careProps.ts, which reads `look`) all
 * read it. Art: `SNACK_STICKERS` (design-system/stickers/snacks.tsx), keyed by `SnackId`. Words Mallow says about a
 * snack: features/home/lines/care.ts.
 */
import type { Season } from '@/game/world/seasons';
import { hashString, seededRandom } from '@/utils/id';
import type { DateKey } from '@/utils/time';

/** The 3D prop's family (world/careProps.ts builds one merged mesh per look). */
export type SnackShape = 'drop' | 'cookie' | 'berry' | 'cake' | 'cup' | 'leaf' | 'puff' | 'pod' | 'slice' | 'stick' | 'jelly' | 'acorn';

export type SnackId =
  | 'dew-drops'
  | 'sun-cookie'
  | 'berry'
  | 'honey-drop'
  | 'seed-cake'
  | 'nectar-tea'
  | 'mint-leaf'
  | 'pollen-puff'
  | 'clover-bun'
  | 'petal-crisp'
  | 'rain-soup'
  | 'pea-pod'
  | 'apple-slice'
  | 'blueberry'
  | 'carrot-stick'
  | 'moss-muffin'
  | 'lemon-fizz'
  | 'cloud-bread'
  | 'rose-jelly'
  | 'oat-cookie'
  // seasonal specials
  | 'strawberry'
  | 'melon-slice'
  | 'acorn-cookie'
  | 'warm-cocoa';

/** How the 3D snack looks: its family, colours and a variant inside the family. */
export interface SnackLook {
  shape: SnackShape;
  /** Main colour, its shade, and a detail colour (a leaf, a glaze, seeds, the drink). */
  main: string;
  shade: string;
  accent: string;
  variant?: 'three' | 'round' | 'crown' | 'strawberry' | 'bun' | 'muffin' | 'cake' | 'tea' | 'bowl' | 'glass' | 'cocoa' | 'petal' | 'sun' | 'oat' | 'apple' | 'melon';
}

export interface Snack {
  id: SnackId;
  /** "Dew drops" (tiles, the Snack book). */
  name: string;
  /** Said after "Give Mallow …": "dew drops", "a sun cookie". */
  give: string;
  /** A seasonal special, or null for every day of the year. */
  season: Season | null;
  look: SnackLook;
}

/** Every snack, in catalogue order (the everyday 20, then the four seasonal specials). */
export const SNACKS: readonly Snack[] = [
  { id: 'dew-drops', name: 'Dew drops', give: 'dew drops', season: null, look: { shape: 'drop', main: '#9fdcff', shade: '#5fb4ea', accent: '#ffffff', variant: 'three' } },
  { id: 'sun-cookie', name: 'Sun cookie', give: 'a sun cookie', season: null, look: { shape: 'cookie', main: '#f2c46a', shade: '#cf8f3a', accent: '#ffe27a', variant: 'sun' } },
  { id: 'berry', name: 'Berry', give: 'a berry', season: null, look: { shape: 'berry', main: '#ef5470', shade: '#b8304e', accent: '#6cc25a', variant: 'round' } },
  { id: 'honey-drop', name: 'Honey drop', give: 'a honey drop', season: null, look: { shape: 'drop', main: '#ffc53d', shade: '#e48d16', accent: '#fff2b8' } },
  { id: 'seed-cake', name: 'Seed cake', give: 'a seed cake', season: null, look: { shape: 'cake', main: '#f3d39a', shade: '#d6a86a', accent: '#8a5a36', variant: 'cake' } },
  { id: 'nectar-tea', name: 'Nectar tea', give: 'a cup of nectar tea', season: null, look: { shape: 'cup', main: '#fff4e4', shade: '#e8cfae', accent: '#f6a54a', variant: 'tea' } },
  { id: 'mint-leaf', name: 'Mint leaf', give: 'a mint leaf', season: null, look: { shape: 'leaf', main: '#74d48c', shade: '#3f9e5c', accent: '#d8f7de' } },
  { id: 'pollen-puff', name: 'Pollen puff', give: 'a pollen puff', season: null, look: { shape: 'puff', main: '#ffe46b', shade: '#f2b632', accent: '#fff7c4' } },
  { id: 'clover-bun', name: 'Clover bun', give: 'a clover bun', season: null, look: { shape: 'cake', main: '#bfe58f', shade: '#86c25c', accent: '#ffffff', variant: 'bun' } },
  { id: 'petal-crisp', name: 'Petal crisp', give: 'a petal crisp', season: null, look: { shape: 'leaf', main: '#ffb6c9', shade: '#ee7f9e', accent: '#fff0f4', variant: 'petal' } },
  { id: 'rain-soup', name: 'Rain soup', give: 'a bowl of rain soup', season: null, look: { shape: 'cup', main: '#a7d8f5', shade: '#6aaed8', accent: '#dff4ff', variant: 'bowl' } },
  { id: 'pea-pod', name: 'Pea pod', give: 'a pea pod', season: null, look: { shape: 'pod', main: '#8ed36a', shade: '#55a53c', accent: '#c8f09a' } },
  { id: 'apple-slice', name: 'Apple slice', give: 'an apple slice', season: null, look: { shape: 'slice', main: '#ee5a64', shade: '#b8333f', accent: '#fff3cf', variant: 'apple' } },
  { id: 'blueberry', name: 'Blueberry', give: 'a blueberry', season: null, look: { shape: 'berry', main: '#6a7ee0', shade: '#3e4fae', accent: '#3b4799', variant: 'crown' } },
  { id: 'carrot-stick', name: 'Carrot stick', give: 'a carrot stick', season: null, look: { shape: 'stick', main: '#ffa046', shade: '#e2701f', accent: '#6cc25a' } },
  { id: 'moss-muffin', name: 'Moss muffin', give: 'a moss muffin', season: null, look: { shape: 'cake', main: '#9fd46e', shade: '#5e9e44', accent: '#d9a06a', variant: 'muffin' } },
  { id: 'lemon-fizz', name: 'Lemon fizz', give: 'a glass of lemon fizz', season: null, look: { shape: 'cup', main: '#eaf8ff', shade: '#b9dcef', accent: '#ffe55a', variant: 'glass' } },
  { id: 'cloud-bread', name: 'Cloud bread', give: 'a piece of cloud bread', season: null, look: { shape: 'puff', main: '#fffaf0', shade: '#e6d9c2', accent: '#ffffff' } },
  { id: 'rose-jelly', name: 'Rose jelly', give: 'a rose jelly', season: null, look: { shape: 'jelly', main: '#ff9fbb', shade: '#e2668e', accent: '#ffe3ec' } },
  { id: 'oat-cookie', name: 'Oat cookie', give: 'an oat cookie', season: null, look: { shape: 'cookie', main: '#dcb27a', shade: '#a9783f', accent: '#f6e3c0', variant: 'oat' } },
  { id: 'strawberry', name: 'Strawberry', give: 'a strawberry', season: 'spring', look: { shape: 'berry', main: '#f2465c', shade: '#b82843', accent: '#5fbf4f', variant: 'strawberry' } },
  { id: 'melon-slice', name: 'Melon slice', give: 'a melon slice', season: 'summer', look: { shape: 'slice', main: '#7cc95a', shade: '#4c9a3a', accent: '#ff8f7a', variant: 'melon' } },
  { id: 'acorn-cookie', name: 'Acorn cookie', give: 'an acorn cookie', season: 'autumn', look: { shape: 'acorn', main: '#e0a45e', shade: '#b0702e', accent: '#8a5a36' } },
  { id: 'warm-cocoa', name: 'Warm cocoa', give: 'a cup of warm cocoa', season: 'winter', look: { shape: 'cup', main: '#ffffff', shade: '#d9e2ee', accent: '#8a5236', variant: 'cocoa' } },
];

export const SNACK_IDS: readonly SnackId[] = SNACKS.map((s) => s.id);
/** The snacks on the tray all year round (the favorites are always among these, so every one can be found). */
export const EVERYDAY_SNACKS: readonly Snack[] = SNACKS.filter((s) => s.season === null);
const BY_ID = new Map<string, Snack>(SNACKS.map((s) => [s.id, s]));

export const isSnackId = (v: unknown): v is SnackId => typeof v === 'string' && BY_ID.has(v);

export function snackById(id: string): Snack | undefined {
  return BY_ID.get(id);
}

/** The season's special (strawberry, melon slice, acorn cookie, warm cocoa). */
export function seasonalSnack(season: Season): Snack {
  return SNACKS.find((s) => s.season === season)!;
}

/** Snacks on the tray in this season: the everyday 20 and the season's special (21 = 7 days × 3). */
export function snackPool(season: Season): Snack[] {
  return [...EVERYDAY_SNACKS, seasonalSnack(season)];
}

/** Snacks on the tray each day. */
export const TRAY_SIZE = 3;
/** Days in a block: each block shows the season's whole pool once. */
export const BLOCK_DAYS = 7;

/** The calendar day's number (days since 1970-01-01). Day keys are calendar days, so this is UTC arithmetic. */
export function dayNumber(day: DateKey): number {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return Math.floor(Date.UTC(y, (m || 1) - 1, d || 1) / 86_400_000);
}

function shuffled<T>(list: readonly T[], seed: string): T[] {
  const out = [...list];
  const rand = seededRandom(hashString(seed));
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/**
 * Today's three snacks for this person: fixed for the day (their seed and the logical day), a fresh order every
 * block of 7 days, every snack of the season once a block. Out of season, a special never shows.
 */
export function todaysSnacks(seed: string, day: DateKey, season: Season): SnackId[] {
  const n = dayNumber(day);
  const block = Math.floor(n / BLOCK_DAYS);
  const slot = n - block * BLOCK_DAYS;
  const deck = shuffled(snackPool(season), `${String(seed ?? '')}:snacks:${season}:${block}`);
  return deck.slice(slot * TRAY_SIZE, slot * TRAY_SIZE + TRAY_SIZE).map((s) => s.id);
}

/** How many favorites every companion has. */
export const FAVORITE_COUNT = 3;

/** This person's companion's favorites: 3 everyday snacks, fixed by the seed (its own salt), never rerolled. */
export function favoriteSnacks(seed: string): SnackId[] {
  return shuffled(EVERYDAY_SNACKS, `${String(seed ?? '')}:tastes`)
    .slice(0, FAVORITE_COUNT)
    .map((s) => s.id);
}

export function isFavoriteSnack(seed: string, id: SnackId): boolean {
  return favoriteSnacks(seed).includes(id);
}

/* -------------------------------------------------------------- the Snack book */

export interface SnackEntry {
  id: SnackId;
  /** The user's logical day (`YYYY-MM-DD`). */
  day: DateKey;
}

export interface SnackBook {
  /** Every snack tried, in the order of the first try, with that day. */
  tried: SnackEntry[];
  /** Favorites found, in the order they were found, with that day. */
  favorites: SnackEntry[];
}

export const emptySnackBook = (): SnackBook => ({ tried: [], favorites: [] });

export interface SnackStep {
  book: SnackBook;
  /** The first time this snack was eaten. */
  firstTry: boolean;
  /** A favorite found just now (the moment says "This is one of my favorites!" once). */
  foundFavorite: boolean;
}

/**
 * One snack eaten. Idempotent per snack: a snack is "tried" once (the first day stays), a favorite is found once.
 * Returns the same book object when nothing changed.
 */
export function recordSnack(book: SnackBook, id: SnackId, day: DateKey, favorite: boolean): SnackStep {
  const firstTry = !book.tried.some((e) => e.id === id);
  const foundFavorite = favorite && !book.favorites.some((e) => e.id === id);
  if (!firstTry && !foundFavorite) return { book, firstTry, foundFavorite };
  return {
    book: {
      tried: firstTry ? [...book.tried, { id, day }] : book.tried,
      favorites: foundFavorite ? [...book.favorites, { id, day }] : book.favorites,
    },
    firstTry,
    foundFavorite,
  };
}

/**
 * Mallow's choice from today's tray: a favorite it already loves or hasn't found yet (it knows what it likes), else
 * a snack it hasn't tried, else the first one. Always one of `today`.
 */
export function mallowsChoice(today: readonly SnackId[], seed: string, book: Pick<SnackBook, 'tried'>): SnackId {
  const loves = favoriteSnacks(seed);
  const fav = today.find((id) => loves.includes(id));
  if (fav) return fav;
  const untried = today.find((id) => !book.tried.some((e) => e.id === id));
  return untried ?? today[0]!;
}
