/**
 * Daily finds: every trip that comes home brings one small thing to keep, shelved in the Curiosity cabinet
 * (Garden → Keepsakes).
 *
 * - One find per trip whose story was told (read or closed: `toldAt` set). Dreams bring none.
 * - Every find is equal: no rarity, no odds, nothing random when one arrives. They come in this user's own fixed
 *   order, a shuffle seeded from the postcard deck seed (the same scheme as `deckOrder` in postcards.ts).
 * - Idempotent by expedition id: a trip brings at most one find, however often (or in however many tabs) it is
 *   looked at, and a trip told in an earlier session is caught up on the next start.
 * - Trips told before the cabinet existed (an older save) predate it and bring nothing; a trip packed or told after
 *   it opened always counts.
 * - Nothing expires and nothing is tied to a missed day. Once every find has arrived the cabinet is complete (a
 *   small moment, once) and later trips bring no finds.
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
  | 'star-anise';

export interface Find {
  id: FindId;
  name: string;
  /** One line in the companion's voice. */
  note: string;
}

/** Every find, in catalogue order (each user's arrival order is `findOrder`). */
export const FINDS: readonly Find[] = [
  { id: 'blue-marble', name: 'Blue marble', note: 'A whole swirl of sky, small enough to hold.' },
  { id: 'acorn-cap', name: 'Acorn cap', note: 'A hat for a very small someone.' },
  { id: 'speckled-feather', name: 'Speckled feather', note: 'Spotted like toast and soft as a yawn.' },
  { id: 'tiny-key', name: 'Tiny key', note: 'Nobody knows what it opens. It’s nice to hold.' },
  { id: 'sea-glass', name: 'Sea glass', note: 'The sea smoothed it for a hundred years.' },
  { id: 'poppy-pod', name: 'Seed pod', note: 'Shake it gently: it’s a tiny maraca.' },
  { id: 'thimble', name: 'Thimble', note: 'A teacup for a ladybug, or a hat for me.' },
  { id: 'button', name: 'Red button', note: 'Four little holes, ready for a coat.' },
  { id: 'snail-shell', name: 'Snail shell', note: 'Its snail moved somewhere roomier. Very cozy.' },
  { id: 'lavender', name: 'Lavender sprig', note: 'It smells like a long, lovely nap.' },
  { id: 'pinecone', name: 'Pinecone', note: 'Every scale is a tiny door.' },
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
  { id: 'conker', name: 'Conker', note: 'Shiny as a polished boot, round as a giggle.' },
  { id: 'teaspoon', name: 'Tiny spoon', note: 'Just right for stirring a dewdrop.' },
  { id: 'spool', name: 'Spool of thread', note: 'Enough mint thread for a very long scarf.' },
  { id: 'ticket', name: 'Ticket stub', note: 'Admit one, to anywhere you like.' },
  { id: 'toy-block', name: 'Toy block', note: 'One wooden block with a star on it. A start.' },
  { id: 'spinning-top', name: 'Spinning top', note: 'It spins and spins, then lies down for a rest.' },
  { id: 'moss-ball', name: 'Moss ball', note: 'A soft green ball of moss. Very, very calm.' },
  { id: 'fossil', name: 'Spiral fossil', note: 'A little spiral from long, long ago.' },
  { id: 'moonstone', name: 'Moonstone', note: 'It glows a little brighter at bedtime.' },
  { id: 'bottle-cap', name: 'Bottle cap', note: 'Crinkly all round, like a tiny crown.' },
  { id: 'sunflower-seed', name: 'Sunflower seed', note: 'A whole sunflower, folded up small.' },
  { id: 'paperclip-heart', name: 'Paperclip heart', note: 'Someone bent it into a heart. So sweet.' },
  { id: 'message-bottle', name: 'Bottle with a note', note: 'The note inside says: hello, friend.' },
  { id: 'whistle', name: 'Wooden whistle', note: 'It sounds just like a sleepy bird.' },
  { id: 'star-anise', name: 'Star anise', note: 'A spice star. It smells like warm cookies.' },
];

export const FIND_IDS: readonly FindId[] = FINDS.map((f) => f.id);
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

/** This user's arrival order: every find once, shuffled with the deck seed (its own salt, so it isn't the postcards'). */
export function findOrder(seed: string): FindId[] {
  const out = [...FIND_IDS];
  const rand = mulberry32(hashSeed(`${String(seed ?? '')}:finds`));
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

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
}

export const emptyFinds = (): FindsData => ({ found: [], unseen: [], since: null, baseTrips: 0, completeShownOn: null });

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

/** Every find has arrived. */
export function cabinetComplete(d: Pick<FindsData, 'found'>): boolean {
  const have = new Set(d.found.map((f) => f.id));
  return FIND_IDS.every((id) => have.has(id));
}

/**
 * One find for each told trip that hasn't brought one yet (oldest told first), the next ones in this user's order.
 * Idempotent by expedition id; once the cabinet is complete, later trips bring nothing. Returns `d` unchanged when
 * nothing new arrived. `dayOf` turns a time into the user's logical day.
 */
export function awardFinds(d: FindsData, trips: readonly TripRecord[], seed: string, dayOf: (ms: number) => string): FindsData {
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
  for (const t of due) {
    const id = next.shift();
    if (!id) break; // the cabinet is complete
    found.push({ id, expeditionId: t.id, at: t.toldAt!, dateKey: dayOf(t.toldAt!) });
    unseen.push(id);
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

/* --------------------------------------------------------------------- copy */

/** Every visible line of the finds, so one copy check covers all of it. */
export const FIND_COPY = {
  cardKicker: 'From today’s trip',
  cardTitle: (name: string, n: number) => (n > 1 ? `${name} found a few things` : `${name} found something`),
  cardKept: (n: number) => (n > 1 ? 'They’re in the Curiosity cabinet now.' : 'It’s in the Curiosity cabinet now.'),
  cardButton: 'Into the cabinet',
  completeTitle: 'Every shelf is full',
  completeBody: (name: string) => `The Curiosity cabinet is complete. ${name} says thank you for every trip.`,
  completeButton: 'How lovely',
  cabinetTitle: 'Curiosity cabinet',
  cabinetCount: (owned: number, total: number) => `${owned} of ${total}`,
  cabinetCountLabel: (owned: number, total: number) => `${owned} of ${total} finds on the shelves`,
  cabinetIntro: (name: string) => `Every trip that comes home brings ${name} one small find.`,
  cabinetEmpty: (name: string) => `When ${name}’s next trip comes home, its find will sit here.`,
  cabinetComplete: 'Complete',
  cabinetCompleteNote: (date: string) => `Every shelf filled${date ? ` · ${date}` : ''}`,
  slotOpen: 'An empty spot on the shelf',
  foundOn: (date: string) => `Found ${date}`,
  foundOnTrip: (place: string, date: string) => `Found on a trip to the ${place}${date ? ` · ${date}` : ''}`,
  look: (name: string) => `${name}, look closer`,
  back: 'Back to the cabinet',
} as const;
