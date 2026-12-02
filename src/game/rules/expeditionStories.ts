/**
 * Little Expeditions — the stories your companion brings home.
 *
 * - The day's first tiny step packs a little bag for a trip around the current world; the trip's story arrives on a
 *   later visit, with that day's postcard when its Sunbeam filled (and, every KEEPSAKE_EVERY-th trip, a keepsake).
 * - A tuck-in at night starts a dream; the next morning brings a dream story (no postcard).
 *
 * Fixed value only: no rarity, no odds, nothing random. Stories come in a fixed order per world (14 each), with
 * an 8-story winter set on every other winter trip and 20 dreams; nothing repeats until a world's stories (or
 * every dream) have been told. Keepsakes arrive in a fixed order (the trip's own world first) and none repeats
 * until every one is on the shelf.
 *
 * This module is in the first load, so it holds only ids, worlds, the picking rules, keepsakes and the cards' copy.
 * The stories' words live in expeditionStoryText.ts (its own chunk; read through services/storyText.ts).
 * Every panel is ≤ PANEL_MAX_CHARS characters, written in the companion's own voice; `{name}` is its name.
 * Copy rules (tests/unit/expeditions.test.ts, stories.test.ts): warm, never guilt, loss, streaks or urgency.
 * Each panel names its drawn art by key (`sticker`, see src/design-system/stickers/story.tsx); its `emoji` stays
 * for share text and as a fallback.
 */
import type { StorySticker } from '@/design-system/stickers/story';
import type { PostcardStamp } from './postcards';

export type WorldId =
  | 'env-meadow'
  | 'env-moonlight'
  | 'env-greenhouse'
  | 'env-woodland'
  | 'env-blossom'
  | 'env-starbloom'
  | 'env-prism';

export const WORLD_IDS: readonly WorldId[] = [
  'env-meadow',
  'env-moonlight',
  'env-greenhouse',
  'env-woodland',
  'env-blossom',
  'env-starbloom',
  'env-prism',
];

export const DEFAULT_WORLD: WorldId = 'env-meadow';

/** A keepsake rides home with every third trip (trips 3, 6, 9 …). Dreams never count. */
export const KEEPSAKE_EVERY = 3;

/** Longest a story panel may be (with `{name}`, which is as long as "Mallow"). */
export const PANEL_MAX_CHARS = 70;

export interface StoryPanel {
  /** Platform emoji, kept for share text and as a last-resort fallback (the app draws `sticker`). */
  emoji: string;
  /** The panel's drawn art (src/design-system/stickers/story.tsx: STORY_STICKERS). */
  sticker: StorySticker;
  text: string;
}

/** A story without its words (what the first load knows): enough to pick it, save it and find its text. */
export interface StoryMeta {
  id: string;
  kind: 'trip' | 'dream';
  /** The world a trip story belongs to (dreams and the winter set belong to no world). */
  world: WorldId | null;
  /** 'winter' for the winter set (told only in winter); null for every other story. */
  season: 'winter' | null;
}

/** A story with its words (expeditionStoryText.ts `withText`, read through services/storyText.ts). */
export interface ExpeditionStory extends StoryMeta {
  title: string;
  panels: readonly [StoryPanel, StoryPanel, StoryPanel];
}

export interface Keepsake {
  id: string;
  /** The world it comes from first; `null` = it can turn up on any trip. */
  world: WorldId | null;
  /** Drawn art: a stamp motif key (src/design-system/stickers: STAMP_STICKERS). */
  sticker: PostcardStamp;
  /** Platform emoji, kept for the shelf and as a fallback. */
  emoji: string;
  name: string;
  note: string;
}

/* ---------------------------------------------------------------- stories */

/*
 * Story ids and their order. The words (titles and panels) live in their own chunk, expeditionStoryText.ts, loaded
 * after start (services/storyText.ts), so the first load carries only these ids. Ids are saved in expeditions:
 * never rename or reorder one; new stories go at the end of their list.
 * A world's trip ids are `trip-<world without "env-">-<slug>`, the winter set's `trip-winter-<slug>`, dreams'
 * `dream-<slug>`.
 */
const TRIP_SLUGS: Readonly<Record<WorldId, readonly string[]>> = {
  'env-meadow': [
    'dandelion', 'far-hill', 'butterfly-school', 'cloud-names', 'bee-choir', 'ribbon-stream',
    'kite', 'strawberry', 'lily-nap', 'duck-parade', 'morning-sip', 'far-islets', 'turtle-walk', 'bench-club',
  ],
  'env-moonlight': [
    'lanterns', 'mushroom-steps', 'moth-tea', 'moon-pond', 'owl-library', 'glow-map',
    'firefly-shapes', 'glow-snail', 'owl-lullaby', 'frog-choir', 'moonflower', 'hedgehog', 'shadow-puppets', 'moss-nap',
  ],
  'env-greenhouse': [
    'raindrop-race', 'snail-post', 'puddle', 'seedling-village', 'leaf-umbrella', 'foggy-glass',
    'watering-can', 'fern', 'rain-drum', 'tomato-blush', 'plant-drink', 'drip-band', 'snail-race', 'rainbow',
  ],
  'env-woodland': [
    'acorn-trade', 'spore-stars', 'fox-shortcut', 'hollow-log', 'deer', 'mushroom-ring',
    'echo', 'leaf-pile', 'pine-breath', 'squirrel-hide', 'berry-picking', 'moss-pillow', 'owl-question', 'tall-pine',
  ],
  'env-blossom': [
    'petal-boat', 'tulip-nap', 'hummingbird', 'honey-tea', 'pollen', 'golden-hour',
    'petal-snow', 'butterfly-landing', 'tall-stalk', 'queen-bee', 'nectar-sip', 'lilac-swing', 'bee-dance', 'sky-bloom',
  ],
  'env-starbloom': [
    'wish-crystal', 'comet-net', 'dot-to-dot', 'aurora-slide', 'telescope', 'star-chimes',
    'floating-star', 'crystal-whisper', 'star-breath', 'planet-hop', 'aurora-scarf', 'star-motes', 'owl-astronomer', 'sleepy-star',
  ],
  'env-prism': [
    'rainbow-walk', 'gem-catch', 'pale-diamond', 'mirror-lake', 'light-jar', 'gem-song',
    'gem-fruit', 'drifting-gem', 'sparkle-breath', 'rainbow-puddle', 'amber-warmth', 'diamond-light', 'glitter-shower', 'mint-hill',
  ],
};

/** Winter-only trip stories (any place: snow falls on every island in winter). */
const WINTER_SLUGS = [
  'first-snowflake', 'snowman-scarf', 'cloud-breath', 'sled', 'icicle-music', 'snow-angel', 'footprints', 'cocoa',
] as const;

const DREAM_SLUGS = [
  'cloud-bed', 'tall-tree', 'moon-bakery', 'leaf-wings', 'sea-sprout', 'snow-globe', 'star-count', 'pillow-train', 'teapot', 'frog-band',
  'moon-swing', 'balloon-ride', 'turtle-island', 'star-cookies', 'yawning-garden', 'bubble-boat', 'kite-flight', 'upside-down',
  'firefly-dance', 'reading-book',
] as const;

const meta = (id: string, kind: StoryMeta['kind'], world: WorldId | null, season: StoryMeta['season'] = null): StoryMeta => ({ id, kind, world, season });

/** Each world's trip stories, in the order they're told. */
export const TRIP_STORIES: Readonly<Record<WorldId, readonly StoryMeta[]>> = Object.fromEntries(
  WORLD_IDS.map((w) => [w, TRIP_SLUGS[w].map((slug) => meta(`trip-${w.slice(4)}-${slug}`, 'trip', w))]),
) as unknown as Record<WorldId, readonly StoryMeta[]>;

/** Trip stories told only in winter, on every other winter trip (`tripStoryFor`). */
export const WINTER_STORIES: readonly StoryMeta[] = WINTER_SLUGS.map((slug) => meta(`trip-winter-${slug}`, 'trip', null, 'winter'));

export const DREAM_STORIES: readonly StoryMeta[] = DREAM_SLUGS.map((slug) => meta(`dream-${slug}`, 'dream', null));

/* -------------------------------------------------------------- keepsakes */

export const KEEPSAKES: readonly Keepsake[] = [
  { id: 'ks-clover-button', world: 'env-meadow', sticker: 'clover', emoji: '🍀', name: 'Clover button', note: 'A button that grew in the grass. Somehow.' },
  { id: 'ks-dandelion-wish', world: 'env-meadow', sticker: 'dandelion', emoji: '🌼', name: 'Dandelion wish', note: 'One fluffy seed, saved for a rainy day.' },
  { id: 'ks-firefly-lantern', world: 'env-moonlight', sticker: 'firefly', emoji: '🏮', name: 'Firefly lantern', note: 'It glows a little brighter when you smile.' },
  { id: 'ks-glow-mushroom', world: 'env-moonlight', sticker: 'mushroom', emoji: '🍄', name: 'Glow mushroom', note: 'A tiny night-light that hums.' },
  { id: 'ks-raindrop-jar', world: 'env-greenhouse', sticker: 'dew', emoji: '💧', name: 'Raindrop in a jar', note: 'It goes plink when you tilt it.' },
  { id: 'ks-snail-stamp', world: 'env-greenhouse', sticker: 'snail', emoji: '🐌', name: 'Snail stamp', note: 'From the slowest post office anywhere.' },
  { id: 'ks-lucky-acorn', world: 'env-woodland', sticker: 'acorn', emoji: '🌰', name: 'Lucky acorn', note: 'The squirrel’s second-best acorn. An honor.' },
  { id: 'ks-fox-map', world: 'env-woodland', sticker: 'map', emoji: '🦊', name: 'Fox map', note: 'It shows the long, pretty way to everywhere.' },
  { id: 'ks-honey-bead', world: 'env-blossom', sticker: 'honey', emoji: '🍯', name: 'Honey bead', note: 'One golden drop, sealed up to keep.' },
  { id: 'ks-pressed-petal', world: 'env-blossom', sticker: 'petal', emoji: '🌸', name: 'Pressed petal', note: 'Flattened in a book. Still smells sweet.' },
  { id: 'ks-pocket-crystal', world: 'env-starbloom', sticker: 'gem-violet', emoji: '🔮', name: 'Pocket crystal', note: 'It hums one note. A happy one.' },
  { id: 'ks-comet-sparkle', world: 'env-starbloom', sticker: 'shooting-star', emoji: '☄️', name: 'Comet sparkle', note: 'A pinch of shooting star in a thimble.' },
  { id: 'ks-rainbow-ribbon', world: 'env-prism', sticker: 'rainbow', emoji: '🎀', name: 'Rainbow ribbon', note: 'Tied in a bow. Every color stayed.' },
  { id: 'ks-prism-pebble', world: 'env-prism', sticker: 'gem-pale', emoji: '💎', name: 'Prism pebble', note: 'It tosses little rainbows on the wall.' },
  { id: 'ks-tiny-compass', world: null, sticker: 'compass', emoji: '🧭', name: 'Tiny compass', note: 'It always points toward home.' },
  { id: 'ks-bag-patch', world: null, sticker: 'star', emoji: '🎒', name: 'Bag patch', note: 'Sewn onto the little bag. Very official.' },
  { id: 'ks-pocket-kite', world: null, sticker: 'kite', emoji: '🪁', name: 'Pocket kite', note: 'It folds up small and flies on a whisper.' },
  { id: 'ks-little-bell', world: null, sticker: 'bell', emoji: '🔔', name: 'Little bell', note: 'It rings when something nice happens.' },
];

/* ---------------------------------------------------------------- lookups */

const ALL_STORIES: readonly StoryMeta[] = [...WORLD_IDS.flatMap((w) => TRIP_STORIES[w]), ...WINTER_STORIES, ...DREAM_STORIES];
const STORY_BY_ID = new Map(ALL_STORIES.map((s) => [s.id, s]));
const KEEPSAKE_BY_ID = new Map(KEEPSAKES.map((k) => [k.id, k]));

export const isWorldId = (id: unknown): id is WorldId => typeof id === 'string' && (WORLD_IDS as readonly string[]).includes(id);

/** Any environment id → a world with stories (unknown or future places use the home meadow). */
export function normalizeWorld(envId: unknown): WorldId {
  return isWorldId(envId) ? envId : DEFAULT_WORLD;
}

export function storyById(id: string): StoryMeta | undefined {
  return STORY_BY_ID.get(id);
}

export function keepsakeById(id: string): Keepsake | undefined {
  return KEEPSAKE_BY_ID.get(id);
}

/** Every story: each world's trips, the winter set, then the dreams. */
export function allStories(): readonly StoryMeta[] {
  return ALL_STORIES;
}

/** The story an expedition tells; an id from a newer version falls back to its world's first story (or the first dream). */
export function storyMetaFor(e: { kind: string; world: string; storyId: string }): StoryMeta {
  return STORY_BY_ID.get(e.storyId) ?? (e.kind === 'dream' ? DREAM_STORIES[0]! : TRIP_STORIES[normalizeWorld(e.world)][0]!);
}

/* --------------------------------------------------------- picking stories */

/** Optional context for picking a story. Without it, a world's stories simply rotate by count (as they always have). */
export interface StoryPickOptions {
  /**
   * The season on the trip's day (world/seasons.ts). Only 'winter' changes anything: then every other trip to a
   * world tells a winter story. Any other value (spring, summer, autumn, a future one) is ignored.
   */
  season?: string;
  /** Story ids already told or on their way (`takenStoryIds`): untold stories come first, in order. */
  taken?: readonly string[];
  /**
   * Other places the companion knows (environment ids, in the order to try). When every story of this world has
   * been told, the next untold story from one of them is picked: the trip goes there (the caller uses its `world`).
   */
  places?: readonly string[];
}

const count = (n: number): number => (Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0);

/** Story ids told or on their way (packed, away, or home and waiting): `taken` for the picking rules. */
export function takenStoryIds(d: {
  storiesSeen: readonly string[];
  stories: readonly { storyId: string }[];
  current: { storyId: string } | null;
}): string[] {
  return [...d.storiesSeen, ...d.stories.map((s) => s.storyId), ...(d.current ? [d.current.storyId] : [])];
}

/**
 * The story for a trip to `world`, given how many earlier trips went there. A fixed order, no dice:
 * - without options: the world's stories rotate by count (the first-load-era behaviour, kept for old call sites);
 * - with `taken`: the first story of the world not yet told or on its way, so nothing repeats until the world is
 *   exhausted; then (with `places`) an untold story from another known place; then the rotation again;
 * - in winter (`season: 'winter'`): trips 0, 2, 4… to a world tell the next untold winter story while any is left
 *   (once everything is told, winter stories come back each winter on the same turns).
 */
export function tripStoryFor(world: WorldId, earlierTripsThere: number, opts: StoryPickOptions = {}): StoryMeta {
  const n = count(earlierTripsThere);
  const own = TRIP_STORIES[world];
  const winterTurn = opts.season === 'winter' && n % 2 === 0;
  const winterAgain = () => WINTER_STORIES[(n / 2) % WINTER_STORIES.length]!;
  if (!opts.taken) return winterTurn ? winterAgain() : own[n % own.length]!;
  const taken = new Set(opts.taken);
  const fresh = (list: readonly StoryMeta[]) => list.find((s) => !taken.has(s.id));
  const elsewhere = () => {
    for (const place of opts.places ?? []) {
      if (!isWorldId(place) || place === world) continue;
      const s = fresh(TRIP_STORIES[place]);
      if (s) return s;
    }
    return undefined;
  };
  if (winterTurn) return fresh(WINTER_STORIES) ?? fresh(own) ?? elsewhere() ?? winterAgain();
  return fresh(own) ?? elsewhere() ?? own[n % own.length]!;
}

/** The dream after `earlierDreams` dreams: the first one not yet told (with `taken`), else the same fixed rotation. */
export function dreamStoryFor(earlierDreams: number, opts: Pick<StoryPickOptions, 'taken'> = {}): StoryMeta {
  if (opts.taken) {
    const taken = new Set(opts.taken);
    const s = DREAM_STORIES.find((d) => !taken.has(d.id));
    if (s) return s;
  }
  return DREAM_STORIES[count(earlierDreams) % DREAM_STORIES.length]!;
}

/** Trip number n (1-based) brings a keepsake when n is a multiple of KEEPSAKE_EVERY. */
export function earnsKeepsake(tripNumber: number): boolean {
  return Number.isInteger(tripNumber) && tripNumber > 0 && tripNumber % KEEPSAKE_EVERY === 0;
}

/**
 * The keepsake a trip to `world` brings home: the first one not on the shelf yet, looking at the world's own
 * keepsakes first, then the "anywhere" ones, then the rest. Once every keepsake is on the shelf, the one with
 * the fewest copies (same order) — so nothing repeats until the whole shelf is full.
 */
export function nextKeepsakeId(owned: readonly string[], world: WorldId): string {
  const copies = new Map<string, number>();
  for (const id of owned) copies.set(id, (copies.get(id) ?? 0) + 1);
  const order = [
    ...KEEPSAKES.filter((k) => k.world === world),
    ...KEEPSAKES.filter((k) => k.world === null),
    ...KEEPSAKES.filter((k) => k.world !== world && k.world !== null),
  ];
  let best = order[0]!;
  let fewest = Number.POSITIVE_INFINITY;
  for (const k of order) {
    const n = copies.get(k.id) ?? 0;
    if (n < fewest) {
      best = k;
      fewest = n;
    }
  }
  return best.id;
}

/** Put the companion's name into a story line. */
export function fillName(text: string, name: string): string {
  return text.replaceAll('{name}', name);
}

/* ------------------------------------------------------------------- copy */

/**
 * Every visible line of the feature lives here, so one copy check covers all of it. `name` is the companion's
 * name; `place` is a world's display name from the garden catalog (e.g. "Sunny meadow"). Explore (flavor pass): a
 * trip's island place comes as its own phrases (rules/tripPlaces.ts): `to` ("to the reeds", "under the island") and
 * `from` ("the reeds", "under the island"); trips saved before places use "to the Sunny meadow" / "the Sunny meadow".
 */
export const EXPEDITION_COPY = {
  // The packing card (the day's first step; its return time and the other trip moments: features/home/lines/trips.ts).
  packKicker: 'Today’s Sunbeam is full!',
  packTitle: (name: string) => `${name} packed a little bag!`,
  packDestination: (to: string) => `Off ${to}`,
  packPostcardHint: 'There’s a postcard in the bag, just for you.',
  packButton: 'Have a lovely trip',
  // The return card.
  tripKicker: (from: string) => `Back from ${from}`,
  tripTitle: (name: string) => `${name} is home!`,
  dreamKicker: 'Good morning!',
  dreamTitle: (name: string) => `${name} had a dream`,
  panelOf: (i: number, n: number) => `Page ${i} of ${n}`,
  postcardKicker: 'A postcard for you',
  postcardStamp: 'Sunbeam post',
  postcardFrom: (name: string) => `— ${name}`,
  postcardKept: 'It’s in your postcard album.',
  keepsakeKicker: 'A keepsake for the shelf',
  keepsakeKept: (name: string) => `It’s on ${name}’s keepsake shelf now.`,
  next: 'Next',
  back: 'Back',
  finish: (name: string) => `Thank you, ${name}!`,
  close: 'Close the story',
  swipeHint: 'Swipe or tap Next',
  // A tuck-in at night.
  dreamToastTitle: (name: string) => `Sweet dreams, ${name}`,
  dreamToastBody: 'A dream story will be ready in the morning.',
  // The keepsake shelf (Garden).
  shelfTitle: 'Keepsake shelf',
  shelfCount: (owned: number, total: number) => `${owned} of ${total}`,
  shelfIntro: (name: string) => `Every third trip, ${name} brings home a little keepsake.`,
  shelfEmpty: (name: string) => `Take a tiny step and ${name} packs a little bag for a trip.`,
  shelfUnfound: 'Not found yet',
  shelfUnfoundHint: 'On a future trip',
  shelfCopies: (n: number) => `×${n}`,
  shelfFoundOn: (place: string, date: string) => `Found on a trip to the ${place}${date ? ` · ${date}` : ''}`,
  shelfFoundAnywhere: (date: string) => `Found on a trip${date ? ` · ${date}` : ''}`,
  shelfBack: 'Back to the shelf',
  tripsTitle: 'Trips & dreams',
  tripsCount: (trips: number, dreams: number) =>
    `${trips} ${trips === 1 ? 'trip' : 'trips'} · ${dreams} ${dreams === 1 ? 'dream' : 'dreams'}`,
  tripsEmpty: (name: string) => `${name}’s first story will be here.`,
  dreamLine: 'A dream',
  readAgain: 'Read again',
  hideStory: 'Hide',
  showAll: (n: number) => `Show all ${n}`,
  showFewer: 'Show fewer',
  packedNote: (name: string, place: string) => `${name}’s bag is packed for the ${place}. It sets off when you step away.`,
  awayNote: (name: string) => `${name} is out exploring. Its story will be ready on a later visit.`,
  // Explore: the same notes with the trip's island place (`to`: "to the reeds", "under the island").
  packedNoteTo: (name: string, to: string) => `${name}’s bag is packed. It goes ${to} when you step away.`,
  awayNoteTo: (name: string, to: string) => `${name} went ${to}. Its story will be ready on a later visit.`,
  waitingNote: (name: string) => `${name} has a story for you in the mailbox on Home.`,
} as const;
