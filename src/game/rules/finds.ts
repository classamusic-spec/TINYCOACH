import type { Season } from '@/game/world/seasons';

/**
 * Daily finds: every trip that comes home brings one small thing to keep. Explore (flavor pass): each find has its own
 * fixed spot ON the island (`FIND_AREA` here; coordinates in world/findSpots.ts), so the island slowly fills up with
 * found things; the journal's Finds page lists them (features/finds/CuriosityCabinet.tsx).
 *
 * - One find per trip whose story was told (read or closed: `toldAt` set). Dreams bring none.
 * - Every find is equal: no rarity, no odds, nothing random when one arrives. They come in this user's own fixed
 *   order, a shuffle seeded from the postcard deck seed (the same scheme as `deckOrder` in postcards.ts).
 * - Idempotent by expedition id: a trip brings at most one find, however often (or in however many tabs) it is
 *   looked at, and a trip told in an earlier session is caught up on the next start.
 * - Trips told before the cabinet existed (an older save) predate it and bring nothing; a trip packed or told after
 *   it opened always counts.
 * - Nothing expires and nothing is tied to a missed day. Once the first 36 have arrived (a small moment, once), finds
 *   keep coming (arc batch, 2026-12-02): each season has four finds of its own (`SEASONAL_FINDS`), and after the first
 *   36 a told trip brings the season's next one when the last seasonal find came at least three weeks before
 *   (`SEASONAL_FIND_GAP_DAYS`, the person's own days), in a fixed per-person order — so a season's four spread over
 *   the season and most months bring one. A season's finds left over (someone wasn't around) come in a later season,
 *   after that season's own; a season with none left brings nothing new until the next. Never more than one at a
 *   time, however long someone was away (no reward grows with time away).
 * - Seeds (`SEED_FINDS`) sprout where they lie, a step after each day you showed up, counted from past days only, so
 *   nothing ever un-sprouts or wilts.
 * - Little Sprouts: none of this (services/finds.ts never writes there).
 *
 * Art: FIND_STICKERS (design-system/stickers/finds.tsx), keyed by `FindId`. Copy rules: warm, never guilt or loss
 * (tests/unit/finds.test.ts).
 */

export type FindId =
  | 'blue-marble'
  | 'acorn-cap'
  | 'speckled-feather'
  | 'tiny-key'
  | 'sea-glass'
  | 'poppy-pod'
  | 'thimble'
  | 'button'
  | 'snail-shell'
  | 'lavender'
  | 'pinecone'
  | 'hag-stone'
  | 'maple-key'
  | 'eggshell'
  | 'pencil-stub'
  | 'crayon'
  | 'rubber-duck'
  | 'lace-leaf'
  | 'paper-star'
  | 'fan-shell'
  | 'heart-pebble'
  | 'conker'
  | 'teaspoon'
  | 'spool'
  | 'ticket'
  | 'toy-block'
  | 'spinning-top'
  | 'moss-ball'
  | 'fossil'
  | 'moonstone'
  | 'bottle-cap'
  | 'sunflower-seed'
  | 'paperclip-heart'
  | 'message-bottle'
  | 'whistle'
  | 'star-anise'
  // arc batch: the seasons' finds (four each)
  | 'daisy-chain'
  | 'tulip-bulb'
  | 'seed-packet'
  | 'willow-twig'
  | 'paper-boat'
  | 'cherries'
  | 'sand-bucket'
  | 'pinwheel'
  | 'red-leaf'
  | 'walnut'
  | 'tiny-pumpkin'
  | 'apple'
  | 'mitten'
  | 'holly-sprig'
  | 'snow-globe'
  | 'jingle-bell';

export interface Find {
  id: FindId;
  name: string;
  /** One line in the companion's voice. */
  note: string;
  /** arc: a season's own find (it comes after the first 36, in its season). */
  season?: Season;
}

/** Every find, in catalogue order (each user's arrival order is `findOrder`). */
export const FINDS: readonly Find[] = [
  { id: 'blue-marble', name: 'Blue marble', note: 'A whole swirl of sky, small enough to hold.' },
  { id: 'acorn-cap', name: 'Acorn cap', note: 'A hat for a very small someone.' },
  { id: 'speckled-feather', name: 'Speckled feather', note: 'Spotted like toast. Very soft.' },
  { id: 'tiny-key', name: 'Tiny key', note: 'Nobody knows what it opens. It’s nice to hold.' },
  { id: 'sea-glass', name: 'Sea glass', note: 'The sea smoothed it for a hundred years.' },
  { id: 'poppy-pod', name: 'Seed pod', note: 'Shake it gently: it’s a tiny maraca.' },
  { id: 'thimble', name: 'Thimble', note: 'A teacup for a ladybug, or a hat for me.' },
  { id: 'button', name: 'Red button', note: 'Four little holes, ready for a coat.' },
  { id: 'snail-shell', name: 'Snail shell', note: 'Its snail moved somewhere roomier. I checked.' },
  { id: 'lavender', name: 'Lavender sprig', note: 'It smells like a long, lovely nap.' },
  { id: 'pinecone', name: 'Pinecone', note: 'I counted the scales. Forty-one.' },
  { id: 'hag-stone', name: 'Wishing stone', note: 'Look through the hole: the world looks round.' },
  { id: 'maple-key', name: 'Maple key', note: 'Let it go and it twirls all the way down.' },
  { id: 'eggshell', name: 'Blue eggshell', note: 'Someone hatched here and flew off singing.' },
  { id: 'pencil-stub', name: 'Pencil stub', note: 'Just long enough for one more doodle.' },
  { id: 'crayon', name: 'Sunset crayon', note: 'The exact color of a sunset. Slightly used.' },
  { id: 'rubber-duck', name: 'Rubber duck', note: 'It floats. That’s its whole talent.' },
  { id: 'lace-leaf', name: 'Lace leaf', note: 'A leaf that slowly turned into lace.' },
  { id: 'paper-star', name: 'Paper star', note: 'Folded very patiently by someone kind.' },
  { id: 'fan-shell', name: 'Fan shell', note: 'Ridged like a tiny fan. It smells like the sea.' },
  { id: 'heart-pebble', name: 'Heart pebble', note: 'Shaped like a heart, warm from the sun.' },
  { id: 'conker', name: 'Conker', note: 'Shiny and brown. I polished it on my leaf.' },
  { id: 'teaspoon', name: 'Tiny spoon', note: 'Just right for stirring a dewdrop.' },
  { id: 'spool', name: 'Spool of thread', note: 'Enough mint thread for a very long scarf.' },
  { id: 'ticket', name: 'Ticket stub', note: 'Admit one. It doesn’t say to what.' },
  { id: 'toy-block', name: 'Toy block', note: 'One wooden block with a star on it. A start.' },
  { id: 'spinning-top', name: 'Spinning top', note: 'It spins and spins, then lies down for a rest.' },
  { id: 'moss-ball', name: 'Moss ball', note: 'A soft green ball of moss. Very, very calm.' },
  { id: 'fossil', name: 'Spiral fossil', note: 'A little spiral from long, long ago.' },
  { id: 'moonstone', name: 'Moonstone', note: 'It glows a little brighter at bedtime.' },
  { id: 'bottle-cap', name: 'Bottle cap', note: 'Crinkly all round, like a tiny crown.' },
  { id: 'sunflower-seed', name: 'Sunflower seed', note: 'A whole sunflower, folded up small.' },
  { id: 'paperclip-heart', name: 'Paperclip heart', note: 'Someone bent it into a heart. It still holds paper.' },
  { id: 'message-bottle', name: 'Bottle with a note', note: 'The note inside says: hello, friend.' },
  { id: 'whistle', name: 'Wooden whistle', note: 'It sounds just like a sleepy bird.' },
  { id: 'star-anise', name: 'Star anise', note: 'A spice star. It smells like warm cookies.' },
  // arc batch: the seasons' finds, in Mallow's voice (docs/design/VOICE.md, words on a card)
  { id: 'daisy-chain', name: 'Daisy chain', note: 'Seven daisies in a ring. It fits on my head.', season: 'spring' },
  { id: 'tulip-bulb', name: 'Tulip bulb', note: 'Like a small onion, but it is a whole tulip.', season: 'spring' },
  { id: 'seed-packet', name: 'Seed packet', note: 'It rattles. It says SWEET PEAS on the front.', season: 'spring' },
  { id: 'willow-twig', name: 'Willow twig', note: 'It has soft gray buds, like very small cats.', season: 'spring' },
  { id: 'paper-boat', name: 'Paper boat', note: 'One square of paper, folded. It floats very well.', season: 'summer' },
  { id: 'cherries', name: 'Two cherries', note: 'Two cherries on one stem. They stay together.', season: 'summer' },
  { id: 'sand-bucket', name: 'Tiny bucket', note: 'A blue bucket with a little sand in the bottom.', season: 'summer' },
  { id: 'pinwheel', name: 'Pinwheel', note: 'It spins in the wind. I counted twelve turns.', season: 'summer' },
  { id: 'red-leaf', name: 'Red leaf', note: 'The reddest leaf on the island. I checked them all.', season: 'autumn' },
  { id: 'walnut', name: 'Walnut', note: 'Wrinkly on the outside. It knocks like a tiny door.', season: 'autumn' },
  { id: 'tiny-pumpkin', name: 'Tiny pumpkin', note: 'A pumpkin as big as a plum. It sits very still.', season: 'autumn' },
  { id: 'apple', name: 'Little apple', note: 'A red apple with one leaf. I did not eat it.', season: 'autumn' },
  { id: 'mitten', name: 'Red mitten', note: 'One red mitten. The other one is somewhere warm.', season: 'winter' },
  { id: 'holly-sprig', name: 'Holly sprig', note: 'Spiky leaves and three red berries. Very shiny.', season: 'winter' },
  { id: 'snow-globe', name: 'Snow globe', note: 'Shake it and it snows inside. Only inside.', season: 'winter' },
  { id: 'jingle-bell', name: 'Little bell', note: 'It rings when I carry it. So I carry it slowly.', season: 'winter' },
];

export const FIND_IDS: readonly FindId[] = FINDS.map((f) => f.id);
/** The first 36: every trip brings the next one, in this person's own order (`findOrder`). */
export const BASE_FIND_IDS: readonly FindId[] = FINDS.filter((f) => !f.season).map((f) => f.id);
/** arc: the seasons' own finds, four each, in calendar order from spring. */
export const SEASONAL_FINDS: Readonly<Record<Season, readonly FindId[]>> = {
  spring: FINDS.filter((f) => f.season === 'spring').map((f) => f.id),
  summer: FINDS.filter((f) => f.season === 'summer').map((f) => f.id),
  autumn: FINDS.filter((f) => f.season === 'autumn').map((f) => f.id),
  winter: FINDS.filter((f) => f.season === 'winter').map((f) => f.id),
};
const FIND_BY_ID = new Map<string, Find>(FINDS.map((f) => [f.id, f]));

export const isFindId = (v: unknown): v is FindId => typeof v === 'string' && FIND_BY_ID.has(v);

export function findById(id: string): Find | undefined {
  return FIND_BY_ID.get(id);
}

/*
 * The seeded shuffle: the same scheme as the postcard deck (`deckOrder` in postcards.ts: FNV-1a → mulberry32 →
 * Fisher–Yates). A copy, so the finds (which load lazily) don't pull the postcards module into their chunk.
 */
function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return h >>> 0;
}

function mulberry32(a: number): () => number {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: readonly T[], salt: string): T[] {
  const out = [...items];
  const rand = mulberry32(hashSeed(salt));
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/**
 * This user's arrival order for the first 36: every one once, shuffled with the deck seed (its own salt, so it isn't
 * the postcards'). Unchanged by the seasons' finds (arc), so nobody's order moved.
 */
export function findOrder(seed: string): FindId[] {
  return shuffle(BASE_FIND_IDS, `${String(seed ?? '')}:finds`);
}

/** arc: a season's four finds in this user's own fixed order. */
export function seasonalFindOrder(seed: string, season: Season): FindId[] {
  return shuffle(SEASONAL_FINDS[season], `${String(seed ?? '')}:finds:${season}`);
}

/** Every find in the order a person would meet them: the first 36, then the seasons' from spring (QA, the layer). */
export function allFindOrder(seed: string): FindId[] {
  return [...findOrder(seed), ...SEASONS_FROM_SPRING.flatMap((x) => seasonalFindOrder(seed, x))];
}

const SEASONS_FROM_SPRING: readonly Season[] = ['spring', 'summer', 'autumn', 'winter'];

/* -------------------------------------------------------------- the cabinet */

export interface FoundItem {
  id: FindId;
  /** The trip that brought it home (a trip brings at most one find). */
  expeditionId: string;
  /** When it arrived: the moment its trip's story was told. */
  at: number;
  /** The user's logical day it arrived (`YYYY-MM-DD`). */
  dateKey: string;
}

export interface FindsData {
  /** Every find so far, in the order they arrived. */
  found: FoundItem[];
  /** Arrived but not shown on the find card yet (the card lists them all at once). */
  unseen: FindId[];
  /** When the cabinet opened (ms), or null before it first ran. Trips told before then predate it. */
  since: number | null;
  /** Trips already packed when the cabinet opened: a trip numbered above this always brings a find. */
  baseTrips: number;
  /** The day the "cabinet complete" moment was shown (it shows once), or null. */
  completeShownOn: string | null;
  /**
   * Explore (saved shape v2): 'due' when a save from before finds stood on the island already had finds — Mallow says
   * once, quietly, that it put them around the island — and null otherwise (or once said).
   */
  islandNote: 'due' | null;
}

export const emptyFinds = (): FindsData => ({ found: [], unseen: [], since: null, baseTrips: 0, completeShownOn: null, islandNote: null });

/** What the award reads from an expedition (expeditionStore's `Expedition` fits). */
export interface TripRecord {
  id: string;
  kind: string;
  tripNumber: number | null;
  toldAt: number | null;
}

/**
 * The cabinet opens (the first time the award runs on this device): trips told before `openedAt` were told before
 * finds existed and bring nothing; trips packed from now on always count. Idempotent.
 */
export function openCabinet(d: FindsData, openedAt: number, tripsTaken: number): FindsData {
  if (d.since !== null) return d;
  return { ...d, since: openedAt, baseTrips: Number.isFinite(tripsTaken) ? Math.max(0, Math.floor(tripsTaken)) : 0 };
}

/** A trip brings a find once its story is told (read or closed), if the cabinet was open by then. Dreams never do. */
export function bringsFind(d: Pick<FindsData, 'since' | 'baseTrips'>, t: TripRecord): boolean {
  if (t.kind !== 'trip' || t.toldAt === null || d.since === null) return false;
  return t.toldAt >= d.since || (t.tripNumber ?? 0) > d.baseTrips;
}

/**
 * The first 36 have all arrived (the cabinet's "complete" moment, once; arc: the seasons' finds keep coming after).
 */
export function cabinetComplete(d: Pick<FindsData, 'found'>): boolean {
  const have = new Set(d.found.map((f) => f.id));
  return BASE_FIND_IDS.every((id) => have.has(id));
}

/** arc: every find there is has arrived, the seasons' included. */
export function everyFindHere(d: Pick<FindsData, 'found'>): boolean {
  const have = new Set(d.found.map((f) => f.id));
  return FIND_IDS.every((id) => have.has(id));
}

/** arc: days between seasonal finds (three weeks: a season's four spread over its thirteen weeks). */
export const SEASONAL_FIND_GAP_DAYS = 21;

/** Whole days from `a` to `b` (`YYYY-MM-DD`, the person's logical days). */
function daysBetween(a: string, b: string): number {
  const ms = Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`);
  return Number.isFinite(ms) ? Math.round(ms / 86_400_000) : 0;
}

/**
 * arc: the seasonal find a trip told on `day` brings, or null: this season's next one, then one left over from a
 * season that has already started, in each season's fixed order; never sooner than three weeks after the last one.
 */
export function nextSeasonalFind(found: readonly Pick<FoundItem, 'id' | 'dateKey'>[], seed: string, day: string, season: Season): FindId | null {
  const seasonal = found.filter((f) => !!findById(f.id)?.season);
  const last = seasonal.reduce((a, f) => (f.dateKey > a ? f.dateKey : a), '');
  if (last && daysBetween(last, day) < SEASONAL_FIND_GAP_DAYS) return null;
  const have = new Set(found.map((f) => f.id));
  const own = seasonalFindOrder(seed, season).find((id) => !have.has(id));
  if (own) return own;
  for (const other of SEASONS_FROM_SPRING) {
    if (other === season || !SEASONAL_FINDS[other].some((id) => have.has(id))) continue;
    const left = seasonalFindOrder(seed, other).find((id) => !have.has(id));
    if (left) return left;
  }
  return null;
}

/**
 * One find for each told trip that hasn't brought one yet (oldest told first): the next of the first 36 in this
 * user's order; once those are all here, the season's next one at most every three weeks (arc; `seasonOf` turns a
 * day into its season on this person's island — without it, no seasonal finds). Idempotent by expedition id. Returns
 * `d` unchanged when nothing new arrived. `dayOf` turns a time into the user's logical day.
 */
export function awardFinds(d: FindsData, trips: readonly TripRecord[], seed: string, dayOf: (ms: number) => string, seasonOf?: (day: string) => Season): FindsData {
  if (d.since === null) return d;
  const brought = new Set(d.found.map((f) => f.expeditionId));
  const due = trips
    .filter((t) => !brought.has(t.id) && bringsFind(d, t))
    .sort((a, b) => a.toldAt! - b.toldAt! || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (due.length === 0) return d;
  const have = new Set(d.found.map((f) => f.id));
  const next = findOrder(seed).filter((id) => !have.has(id));
  const found = [...d.found];
  const unseen = [...d.unseen];
  // (seasonal finds go to trips told after the 36th find arrived, so an older trip never brings one late)
  let baseDoneAt = next.length === 0 ? Math.max(0, ...found.filter((f) => !findById(f.id)?.season).map((f) => f.at)) : Infinity;
  for (const t of due) {
    const day = dayOf(t.toldAt!);
    let id: FindId | null | undefined = next.shift();
    if (!id) {
      if (!seasonOf || t.toldAt! <= baseDoneAt) continue;
      id = nextSeasonalFind(found, seed, day, seasonOf(day));
      if (!id) continue;
    }
    found.push({ id, expeditionId: t.id, at: t.toldAt!, dateKey: day });
    unseen.push(id);
    if (next.length === 0 && baseDoneAt === Infinity) baseDoneAt = t.toldAt!;
  }
  return found.length === d.found.length ? d : { ...d, found, unseen };
}

/** What the find card shows: the finds not seen yet, and whether this is the moment the cabinet became complete. */
export function pendingMoment(d: FindsData): { finds: FindId[]; complete: boolean } {
  const complete = cabinetComplete(d) && d.completeShownOn === null;
  return { finds: complete || d.unseen.length ? [...d.unseen] : [], complete };
}

/** The find card was shown: those finds are seen, and the complete moment too when it came with them. */
export function markShown(d: FindsData, shown: readonly FindId[], complete: boolean, today: string): FindsData {
  const unseen = d.unseen.filter((id) => !shown.includes(id));
  const completeShownOn = complete && d.completeShownOn === null ? today : d.completeShownOn;
  if (unseen.length === d.unseen.length && completeShownOn === d.completeShownOn) return d;
  return { ...d, unseen, completeShownOn };
}

/* ------------------------------------------------------- on the island (explore) */

/**
 * Where on the island a find sits: an area with a landmark that stands in every place (the pond, the toadstools, the
 * bench, the mailbox, the lantern, the stepping stones, the old fence, the far side), or under one of the meadow's
 * two trees, which the realms don't have (there it is simply "at the back of the island").
 */
export type FindArea =
  | 'pond'
  | 'pond-water'
  | 'reeds'
  | 'toadstools'
  | 'bench'
  | 'mailbox'
  | 'lantern'
  | 'stones'
  | 'big-tree'
  | 'blossom-tree'
  | 'fence'
  | 'far-side';

interface AreaWords {
  /** After "It’s ": "by the pond". */
  where: string;
  /** On its own: "By the pond". */
  label: string;
}

export const FIND_AREAS: Readonly<Record<FindArea, AreaWords & { needs?: 'trees'; elsewhere?: AreaWords }>> = {
  pond: { where: 'by the pond', label: 'By the pond' },
  'pond-water': { where: 'on the pond', label: 'On the pond' },
  reeds: { where: 'at the far end of the pond', label: 'At the far end of the pond' },
  toadstools: { where: 'in the toadstool ring', label: 'In the toadstool ring' },
  bench: { where: 'by the bench', label: 'By the bench' },
  mailbox: { where: 'by the mailbox', label: 'By the mailbox' },
  lantern: { where: 'by the lantern', label: 'By the lantern' },
  stones: { where: 'by the stepping stones', label: 'By the stepping stones' },
  'big-tree': { where: 'under the big tree', label: 'Under the big tree', needs: 'trees', elsewhere: { where: 'at the back of the island', label: 'At the back of the island' } },
  'blossom-tree': { where: 'under the blossom tree', label: 'Under the blossom tree', needs: 'trees', elsewhere: { where: 'at the back of the island', label: 'At the back of the island' } },
  fence: { where: 'by the old fence', label: 'By the old fence' },
  'far-side': { where: 'on the far side', label: 'On the far side' },
};

/** Each find's area (its exact spot: world/findSpots.ts `FIND_SPOTS`). */
export const FIND_AREA: Readonly<Record<FindId, FindArea>> = {
  'blue-marble': 'toadstools',
  'acorn-cap': 'big-tree',
  'speckled-feather': 'pond',
  'tiny-key': 'mailbox',
  'sea-glass': 'pond',
  'poppy-pod': 'stones',
  thimble: 'toadstools',
  button: 'bench',
  'snail-shell': 'reeds',
  lavender: 'toadstools',
  pinecone: 'big-tree',
  'hag-stone': 'pond',
  'maple-key': 'far-side',
  eggshell: 'blossom-tree',
  'pencil-stub': 'mailbox',
  crayon: 'lantern',
  'rubber-duck': 'pond-water',
  'lace-leaf': 'blossom-tree',
  'paper-star': 'lantern',
  'fan-shell': 'pond',
  'heart-pebble': 'stones',
  conker: 'big-tree',
  teaspoon: 'lantern',
  spool: 'bench',
  ticket: 'mailbox',
  'toy-block': 'stones',
  'spinning-top': 'stones',
  'moss-ball': 'reeds',
  fossil: 'fence',
  moonstone: 'lantern',
  'bottle-cap': 'fence',
  'sunflower-seed': 'fence',
  'paperclip-heart': 'mailbox',
  'message-bottle': 'reeds',
  whistle: 'far-side',
  'star-anise': 'toadstools',
  // arc batch: the seasons' finds (spots measured against everything on the island: world/findSpots.ts)
  'daisy-chain': 'stones',
  'tulip-bulb': 'fence',
  'seed-packet': 'far-side',
  'willow-twig': 'reeds',
  'paper-boat': 'pond-water',
  cherries: 'stones',
  'sand-bucket': 'far-side',
  pinwheel: 'fence',
  'red-leaf': 'far-side',
  walnut: 'lantern',
  'tiny-pumpkin': 'fence',
  apple: 'stones',
  mitten: 'far-side',
  'holly-sprig': 'lantern',
  'snow-globe': 'reeds',
  'jingle-bell': 'stones',
};

/** Where a find sits, in words, in a world with or without the meadow's trees (the realms have none). */
export function findWhere(id: FindId, trees = true): AreaWords {
  const a = FIND_AREAS[FIND_AREA[id]];
  return a.needs === 'trees' && !trees && a.elsewhere ? a.elsewhere : a;
}

/** Finds that are seeds: they sprout where they lie (a seed pod → poppies, a sunflower seed, a maple key → a sapling). */
export const SEED_FINDS: readonly FindId[] = ['poppy-pod', 'sunflower-seed', 'maple-key'];
export const isSeedFind = (id: FindId): boolean => SEED_FINDS.includes(id);

/** How far a seed grows: 0 the seed itself, 1 a sprout, 2 a young plant, 3 grown (it stays grown). */
export const SPROUT_STAGES = 3;

/**
 * How far a seed that arrived on `arrivedDay` has grown by `today`: one step for each day showed up from its arrival
 * day up to yesterday (never today, which an undone step could still un-count), so it only ever grows.
 */
export function sproutStage(arrivedDay: string, showedUpDays: readonly string[], today: string): number {
  if (!arrivedDay) return 0;
  let n = 0;
  for (const d of showedUpDays) if (d >= arrivedDay && d < today) n += 1;
  return Math.min(SPROUT_STAGES, n);
}

/** A grown seed's plant, for the Finds page (a seed still waiting to sprout says nothing more). */
export const SEED_GROWN: Readonly<Partial<Record<FindId, string>>> = {
  'poppy-pod': 'It grew into poppies.',
  'sunflower-seed': 'It grew into a sunflower.',
  'maple-key': 'It grew into a little maple.',
};

/* --------------------------------------------------------------------- copy */

/**
 * Every visible line of the finds, so one copy check covers all of it. Explore: the card and the Finds page say where
 * each find sits on the island (`findWhere`) and offer Show me where. `to` is a trip's place after "the trip": "to the
 * reeds", "under the island" (ExpeditionCard's `tripPlace`).
 */
export const FIND_COPY = {
  cardKicker: 'From a trip',
  cardKickerFrom: (from: string) => `From ${from}`,
  cardTitle: (name: string, n: number) => (n > 1 ? `${name} found a few things` : `${name} found something`),
  /** Where it went: "It’s by the pond now." */
  cardWhere: (where: string) => `It’s ${where} now.`,
  cardManyWhere: 'Each one has its own spot on the island now.',
  showMe: 'Show me where',
  close: 'Close',
  completeTitle: 'Every shelf is full',
  /** arc: the first 36 are here; the seasons' finds come next, one every three weeks (said plainly, no countdown). */
  completeBody: (name: string) => `The first 36 finds have a spot on the island now. From now on, each season brings four finds of its own, one every three weeks. ${name} says thank you for every trip.`,
  cabinetTitle: 'Finds',
  cabinetCount: (owned: number) => (owned === 1 ? '1 find' : `${owned} finds`),
  cabinetCountLabel: (owned: number) => (owned === 1 ? '1 find on the island' : `${owned} finds on the island`),
  cabinetIntro: (name: string) => `Every trip that comes home brings ${name} one small find. Each one has its own spot on the island.`,
  cabinetEmpty: (name: string) => `No finds yet. When ${name}’s next trip comes home, its find gets a spot on the island.`,
  cabinetComplete: 'Complete',
  cabinetCompleteNote: (total: number, date: string) => `All ${total} finds are on the island${date ? ` · ${date}` : ''}`,
  sits: (where: string) => `It’s ${where}.`,
  foundOn: (date: string) => `Found ${date}`,
  foundOnTrip: (to: string, date: string) => `Found on the trip ${to}${date ? ` · ${date}` : ''}`,
  sprouted: 'It has sprouted.',
  look: (name: string) => `${name}, look closer`,
  showMeLabel: (name: string) => `Show me where the ${name.toLowerCase()} is`,
  back: 'Back to finds',
  /** Mallow's one line, once, for a save whose finds were in the cabinet before they stood on the island. */
  islandNote: 'I put my finds around the island.',
} as const;
