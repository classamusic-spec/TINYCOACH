/**
 * Sunbeam postcards — tiny keepsakes your companion "brings back" when the
 * day's Sunbeam fills. Six sets, one per corner of its world: the starter
 * island (Meadow, Pond, Sky) and one for each realm a later form opens; and
 * (arc batch, 2026-12-02) four seasonal sets, one for each season of the year.
 *
 * Rules: every card is equal (no rarity, no odds). The order is a per-user
 * seeded deck, so nothing is random at draw time, and a card never repeats
 * until every card the companion can reach has arrived.
 *
 * Seasonal sets: a season's set opens in its season, from the 10th day showed up (the starter sets lead the first
 * weeks), and its cards come first while it lasts; any left from an earlier season come next. A set that has had a
 * card stays in the deck for good, so nothing seasonal expires: an unfinished set keeps arriving later, and a season
 * someone wasn't around for opens again the next year. Equal value, no rarity, no odds, nothing timed.
 */
import type { Season } from '@/game/world/seasons';

export type PostcardSetId = 'meadow' | 'pond' | 'sky' | 'honey' | 'starlight' | 'prism' | 'spring' | 'summer' | 'autumn' | 'winter';

/**
 * Drawn stamp motifs: a compact set shared by the 54 cards, the six set badges and the keepsakes
 * (expeditionStories.ts). Art: STAMP_STICKERS in src/design-system/stickers/stamps.tsx (drawn in
 * stickers/motifs*.tsx); each set's front is one illustrated scene (POSTCARD_SCENES in stickers/scenes.tsx).
 */
export type PostcardStamp =
  | 'acorn'
  | 'snail'
  | 'shell'
  | 'clover'
  | 'mushroom'
  | 'leaf-autumn'
  | 'leaf-gold'
  | 'petal'
  | 'feather'
  | 'bee'
  | 'ladybug'
  | 'firefly'
  | 'strawberry'
  | 'heart'
  | 'balloon'
  | 'flower-sun'
  | 'flower-daisy'
  | 'flower-pink'
  | 'flower-cookie'
  | 'flower-lilac'
  | 'tulip'
  | 'dandelion'
  | 'pebble'
  | 'dew'
  | 'bubbles'
  | 'berries'
  | 'frog'
  | 'duck'
  | 'turtle'
  | 'moon'
  | 'star'
  | 'star-white'
  | 'shooting-star'
  | 'sun'
  | 'planet'
  | 'owl'
  | 'cloud'
  | 'rainbow'
  | 'kite'
  | 'bird'
  | 'honey'
  | 'gem-violet'
  | 'gem-blue'
  | 'gem-pale'
  | 'gem-amber'
  | 'gem-cyan'
  | 'gem-teal'
  | 'compass'
  | 'bell'
  | 'map';

export interface Postcard {
  id: string;
  set: PostcardSetId;
  title: string;
  /** Platform emoji: share text and last-resort fallback only (the app draws `stamp`). */
  emoji: string;
  /** The drawn stamp motif for this card. */
  stamp: PostcardStamp;
  text: string;
  tint: string;
}

export interface PostcardSet {
  id: PostcardSetId;
  /** The place the cards come from. */
  name: string;
  /** Collection name shown in the album and on the card ("Pond friends · 4/9"). */
  label: string;
  emoji: string;
  /** The set's badge motif (album headings, the progress pill). Its front scene is keyed by the set id. */
  stamp: PostcardStamp;
  /** Stage index (see STAGES in evolution.ts) that opens this set. */
  minStage: number;
  /** A seasonal set (arc batch): it opens in this season instead of with a form (`openSeasonalSets`). */
  season?: Season;
  /** Who "noticed" the day's steps on a fresh card ("The meadow noticed."). */
  noticedBy: string;
  cardIds: readonly string[];
}

// The original 16 ids (pc-acorn … pc-moon, no set prefix) are already in people's albums: keep them forever.
export const POSTCARDS: readonly Postcard[] = [
  // Meadow
  { id: 'pc-acorn', set: 'meadow', title: 'Acorn hat', emoji: '🌰', stamp: 'acorn', text: 'It fits perfectly. Do not tell the squirrels.', tint: '#F3E3CF' },
  { id: 'pc-snail', set: 'meadow', title: 'A slow friend', emoji: '🐌', stamp: 'snail', text: 'We walked together for a while. No rush at all.', tint: '#EAF2DA' },
  { id: 'pc-clover', set: 'meadow', title: 'Four-leaf clover', emoji: '🍀', stamp: 'clover', text: 'Counted the leaves three times. Still four!', tint: '#DDF0D5' },
  { id: 'pc-mushroom', set: 'meadow', title: 'Polite mushroom', emoji: '🍄', stamp: 'mushroom', text: 'It said nothing, which felt very respectful.', tint: '#F6DCD8' },
  { id: 'pc-leaf', set: 'meadow', title: 'The perfect leaf', emoji: '🍁', stamp: 'leaf-autumn', text: 'Crunchy level: maximum. Kept it for you.', tint: '#F9E1C8' },
  { id: 'pc-bee', set: 'meadow', title: 'A busy bee', emoji: '🐝', stamp: 'bee', text: 'It was very busy. We waved anyway.', tint: '#FFF0BF' },
  { id: 'pc-ladybug', set: 'meadow', title: 'Ladybug parade', emoji: '🐞', stamp: 'ladybug', text: 'Seven spots. Seven tiny steps. Coincidence?', tint: '#F8D9D6' },
  { id: 'pc-meadow-butterfly', set: 'meadow', title: 'Butterfly tag', emoji: '🦋', stamp: 'flower-lilac', text: 'It was “it” the whole time. Nobody minded one bit.', tint: '#E9E2F7' },
  { id: 'pc-meadow-strawberry', set: 'meadow', title: 'Tiny strawberry', emoji: '🍓', stamp: 'strawberry', text: 'Smaller than a button. Sweeter than a song.', tint: '#FBDDE0' },
  { id: 'pc-meadow-sunflower', set: 'meadow', title: 'Sunflower nod', emoji: '🌻', stamp: 'flower-sun', text: 'It nodded at the sun, so I nodded too. We agree.', tint: '#FFF1C2' },
  // Pond
  { id: 'pc-pebble', set: 'pond', title: 'A shiny pebble', emoji: '🪨', stamp: 'pebble', text: 'Found by the pond. It looks like a tiny moon.', tint: '#DCE6F2' },
  { id: 'pc-shell', set: 'pond', title: 'A spiral shell', emoji: '🐚', stamp: 'shell', text: 'If you listen closely it sounds like a nap.', tint: '#F7E7DF' },
  { id: 'pc-dew', set: 'pond', title: 'Morning dew', emoji: '💧', stamp: 'dew', text: 'Each drop had a tiny sunrise inside.', tint: '#DDF0F8' },
  { id: 'pc-moon', set: 'pond', title: 'Moon puddle', emoji: '🌙', stamp: 'moon', text: 'The moon took a bath in the pond tonight.', tint: '#E1E1F6' },
  { id: 'pc-firefly', set: 'pond', title: 'A firefly hello', emoji: '✨', stamp: 'firefly', text: 'It blinked twice. In firefly, that means hello.', tint: '#FFF4CC' },
  { id: 'pc-pond-frog', set: 'pond', title: 'Lily pad nap', emoji: '🐸', stamp: 'frog', text: 'A frog shared its lily pad. We said nothing. Perfect.', tint: '#DDF1DC' },
  { id: 'pc-pond-duck', set: 'pond', title: 'Duck hello', emoji: '🦆', stamp: 'duck', text: 'It said “quack.” I said “quack.” Instant friends.', tint: '#E4F1EA' },
  { id: 'pc-pond-bubbles', set: 'pond', title: 'Pond bubbles', emoji: '🫧', stamp: 'bubbles', text: 'A fish said hello in bubbles. I think it meant you.', tint: '#DCEFF5' },
  { id: 'pc-pond-turtle', set: 'pond', title: 'Turtle crossing', emoji: '🐢', stamp: 'turtle', text: 'It took the long way over the stepping stones. So did we.', tint: '#E3EDD5' },
  // Sky
  { id: 'pc-feather', set: 'sky', title: 'A blue feather', emoji: '🪶', stamp: 'feather', text: 'A bird left it on the fence. Very fancy.', tint: '#D8ECF7' },
  { id: 'pc-cloud', set: 'sky', title: 'Cloud shaped like you', emoji: '☁️', stamp: 'cloud', text: 'It floated by and waved. Probably.', tint: '#EEF2FA' },
  { id: 'pc-rainbow', set: 'sky', title: 'Half a rainbow', emoji: '🌈', stamp: 'rainbow', text: 'The other half is probably on its way.', tint: '#F6E6F2' },
  { id: 'pc-star', set: 'sky', title: 'A wishing star', emoji: '🌟', stamp: 'star', text: 'I wished for your day to feel a little lighter.', tint: '#FFF2C7' },
  { id: 'pc-sky-kite', set: 'sky', title: 'A kite said hi', emoji: '🪁', stamp: 'kite', text: 'It was having the best day up there. I could tell.', tint: '#E2EEFB' },
  { id: 'pc-sky-balloon', set: 'sky', title: 'Humming balloon', emoji: '🎈', stamp: 'balloon', text: 'A balloon drifted by, humming. I hummed along.', tint: '#FBE0DE' },
  { id: 'pc-sky-sunrise', set: 'sky', title: 'Sunrise sip', emoji: '🧃', stamp: 'sun', text: 'The sky poured itself a cup of orange. I had one too.', tint: '#FCE6D2' },
  { id: 'pc-sky-bird', set: 'sky', title: 'A tiny tweet', emoji: '🐦', stamp: 'bird', text: 'A bird sang three notes. I sang the fourth.', tint: '#E3F0F7' },
  { id: 'pc-sky-shooting', set: 'sky', title: 'Shooting star', emoji: '☄️', stamp: 'shooting-star', text: 'It zipped by so fast I wished twice. Both for you.', tint: '#E6E4F7' },
  // Honey bloom garden (opens with Blossom)
  { id: 'pc-honey-jar', set: 'honey', title: 'Honey jar', emoji: '🍯', stamp: 'honey', text: 'The bees said I could have one drop. I saved it for you.', tint: '#FCE7B8' },
  { id: 'pc-honey-petal', set: 'honey', title: 'Petal parachute', emoji: '🌸', stamp: 'petal', text: 'One petal floated down slowly, like it had all day.', tint: '#FBE1EA' },
  { id: 'pc-honey-cookie', set: 'honey', title: 'Cookie bloom', emoji: '🍪', stamp: 'flower-cookie', text: 'This flower looks exactly like a cookie. I did not nibble. Mostly.', tint: '#F6E2C4' },
  { id: 'pc-honey-daisy', set: 'honey', title: 'Giant daisy', emoji: '🌼', stamp: 'flower-daisy', text: 'I sat right in the middle, like a sunny little chair.', tint: '#FFF3C9' },
  { id: 'pc-honey-bouquet', set: 'honey', title: 'A tiny bouquet', emoji: '💐', stamp: 'flower-pink', text: 'One of every color. Even the shy ones.', tint: '#F7DDEB' },
  { id: 'pc-honey-golden', set: 'honey', title: 'Golden hour', emoji: '☀️', stamp: 'sun', text: 'Everything turned honey-colored. Even my leaves.', tint: '#FFE9B0' },
  { id: 'pc-honey-tulip', set: 'honey', title: 'Tulip teacup', emoji: '🌷', stamp: 'tulip', text: 'It held exactly one raindrop. A very small tea party.', tint: '#FADAE0' },
  { id: 'pc-honey-tea', set: 'honey', title: 'Honey tea', emoji: '🫖', stamp: 'honey', text: 'Warm, sweet, and just the right size for two.', tint: '#F3E4CC' },
  { id: 'pc-honey-frond', set: 'honey', title: 'Golden frond', emoji: '🌿', stamp: 'leaf-gold', text: 'A big leaf made a patch of shade just for me. So polite.', tint: '#EAF0C8' },
  // Starlight grove (opens with Starbloom)
  { id: 'pc-star-aurora', set: 'starlight', title: 'Aurora ribbon', emoji: '🎀', stamp: 'rainbow', text: 'The sky put on its fanciest ribbon tonight.', tint: '#DCE4F7' },
  { id: 'pc-star-crystal', set: 'starlight', title: 'Humming crystal', emoji: '🔮', stamp: 'gem-violet', text: 'It hums a little when you sit close. I sat very close.', tint: '#E8DDF5' },
  { id: 'pc-star-gold', set: 'starlight', title: 'A visiting star', emoji: '⭐', stamp: 'star', text: 'A gold star drifted down to visit. Warm, like cocoa.', tint: '#FFF0C2' },
  { id: 'pc-star-constellation', set: 'starlight', title: 'New constellation', emoji: '💫', stamp: 'star-white', text: 'I joined the dots. It looks like a sprout, waving.', tint: '#E2E6F8' },
  { id: 'pc-star-telescope', set: 'starlight', title: 'Telescope peek', emoji: '🔭', stamp: 'planet', text: 'I looked at the moon. The moon looked back. We both blinked.', tint: '#DDE3F2' },
  { id: 'pc-star-owl', set: 'starlight', title: 'Night owl', emoji: '🦉', stamp: 'owl', text: 'An owl asked “who?” and I said “me!” Good chat.', tint: '#E6E0D8' },
  { id: 'pc-star-moonbeam', set: 'starlight', title: 'Moonbeam slide', emoji: '🌛', stamp: 'moon', text: 'Slid down a moonbeam. Landed softly in the moss.', tint: '#E4E2F6' },
  { id: 'pc-star-planet', set: 'starlight', title: 'A ball with a ring', emoji: '🪐', stamp: 'planet', text: 'It spun by with its little ring, like a hula hoop.', tint: '#F2E3D9' },
  { id: 'pc-star-chimes', set: 'starlight', title: 'Crystal chimes', emoji: '🎐', stamp: 'gem-cyan', text: 'The crystals chimed in the breeze. It sounded like good news.', tint: '#DDF0F3' },
  // Prism isle (opens with Prism Guardian)
  { id: 'pc-prism-rainbow', set: 'prism', title: 'The other half', emoji: '🌈', stamp: 'rainbow', text: 'Remember half a rainbow? Found the rest. It fits!', tint: '#F3E5F5' },
  { id: 'pc-prism-gem', set: 'prism', title: 'Pocket gem', emoji: '💎', stamp: 'gem-blue', text: 'It caught the light and tossed tiny rainbows everywhere. Show-off.', tint: '#E3E8FA' },
  { id: 'pc-prism-diamond', set: 'prism', title: 'Floating diamond', emoji: '💠', stamp: 'gem-pale', text: 'It floats above the isle like a quiet night-light.', tint: '#E2F0F8' },
  { id: 'pc-prism-berries', set: 'prism', title: 'Gem berries', emoji: '🫐', stamp: 'berries', text: 'They sparkle instead of taste. I admired them politely.', tint: '#DFE5F7' },
  { id: 'pc-prism-glitter', set: 'prism', title: 'Glitter tree', emoji: '🌳', stamp: 'gem-teal', text: 'It sneezed sparkles on me. I am now a little bit fancy.', tint: '#D9F1EE' },
  { id: 'pc-prism-disco', set: 'prism', title: 'Mirror ball', emoji: '🪩', stamp: 'star-white', text: 'The isle threw a tiny dance party. We were both invited.', tint: '#EEE6F6' },
  { id: 'pc-prism-amber', set: 'prism', title: 'Amber gem', emoji: '🔶', stamp: 'gem-amber', text: 'Warm as a sunset you can hold in one leaf.', tint: '#FCE8CF' },
  { id: 'pc-prism-note', set: 'prism', title: 'A thank-you note', emoji: '💝', stamp: 'heart', text: 'From me, to you, for every tiny step that grew us here.', tint: '#FBE3EC' },
];


/**
 * The seasons' cards (arc batch): only their ids ride with the deck (this module is in the first load); their words
 * live in postcardsSeasonal.ts, their own chunk, loaded at idle soon after start (services/seasonalPostcards.ts) and
 * added to `postcardById` by `registerPostcards`. Nine a season, in calendar order from spring.
 */
export const SEASONAL_CARD_IDS: Readonly<Record<Season, readonly string[]>> = {
  spring: ['pc-spring-tulips', 'pc-spring-petals', 'pc-spring-dandelion', 'pc-spring-nest', 'pc-spring-bee', 'pc-spring-rain', 'pc-spring-ladybug', 'pc-spring-daisies', 'pc-spring-clover'],
  summer: ['pc-summer-long-day', 'pc-summer-fireflies', 'pc-summer-strawberries', 'pc-summer-kite', 'pc-summer-sunflower', 'pc-summer-pond', 'pc-summer-bubbles', 'pc-summer-shade', 'pc-summer-shell'],
  autumn: ['pc-autumn-leaves', 'pc-autumn-acorns', 'pc-autumn-mushrooms', 'pc-autumn-gold', 'pc-autumn-owl', 'pc-autumn-berries', 'pc-autumn-wind', 'pc-autumn-moon', 'pc-autumn-pebbles'],
  winter: ['pc-winter-first-snow', 'pc-winter-frost', 'pc-winter-pond', 'pc-winter-long-night', 'pc-winter-bell', 'pc-winter-holly', 'pc-winter-stars', 'pc-winter-footprints', 'pc-winter-window'],
};

const SET_INFO: readonly Omit<PostcardSet, 'cardIds'>[] = [
  { id: 'meadow', name: 'Meadow', label: 'Meadow finds', emoji: '🍀', stamp: 'clover', minStage: 1, noticedBy: 'meadow' },
  { id: 'pond', name: 'Pond', label: 'Pond friends', emoji: '🐸', stamp: 'frog', minStage: 1, noticedBy: 'pond' },
  { id: 'sky', name: 'Sky', label: 'Sky notes', emoji: '☁️', stamp: 'cloud', minStage: 1, noticedBy: 'clouds' },
  { id: 'honey', name: 'Honey bloom garden', label: 'Honey blooms', emoji: '🍯', stamp: 'honey', minStage: 3, noticedBy: 'honey blooms' },
  { id: 'starlight', name: 'Starlight grove', label: 'Starlight wishes', emoji: '⭐', stamp: 'star', minStage: 4, noticedBy: 'stars' },
  { id: 'prism', name: 'Prism isle', label: 'Prism gleams', emoji: '💎', stamp: 'gem-blue', minStage: 5, noticedBy: 'rainbow' },
  // arc: the seasons' sets (any form; `openSeasonalSets`)
  { id: 'spring', name: 'Spring', label: 'Spring notes', emoji: '🌷', stamp: 'tulip', minStage: 1, season: 'spring', noticedBy: 'blossoms' },
  { id: 'summer', name: 'Summer', label: 'Summer notes', emoji: '🌻', stamp: 'flower-sun', minStage: 1, season: 'summer', noticedBy: 'fireflies' },
  { id: 'autumn', name: 'Autumn', label: 'Autumn notes', emoji: '🍂', stamp: 'leaf-autumn', minStage: 1, season: 'autumn', noticedBy: 'leaves' },
  { id: 'winter', name: 'Winter', label: 'Winter notes', emoji: '❄️', stamp: 'star-white', minStage: 1, season: 'winter', noticedBy: 'snow' },
];

export const POSTCARD_SETS: readonly PostcardSet[] = SET_INFO.map((s) => ({
  ...s,
  cardIds: s.season ? SEASONAL_CARD_IDS[s.season] : POSTCARDS.filter((p) => p.set === s.id).map((p) => p.id),
}));

/** Every card in every set (the album's whole count). */
export const POSTCARD_COUNT = POSTCARD_SETS.reduce((n, s) => n + s.cardIds.length, 0);

const CARD_BY_ID = new Map<string, Postcard>(POSTCARDS.map((p) => [p.id, p]));

/**
 * Add cards whose words load later (the seasons' sets: services/seasonalPostcards.ts). Only ids a set already lists
 * are taken, so a card can never appear that the deck doesn't know.
 */
export function registerPostcards(cards: readonly Postcard[]): void {
  const known = new Set(POSTCARD_SETS.flatMap((s) => s.cardIds));
  for (const c of cards) if (known.has(c.id) && !CARD_BY_ID.has(c.id)) CARD_BY_ID.set(c.id, c);
}

/** Are a card's words here (always true for the form and place sets; the seasons' once their chunk has loaded)? */
export const postcardKnown = (id: string): boolean => CARD_BY_ID.has(id);
const SET_BY_ID = new Map(POSTCARD_SETS.map((s) => [s.id, s]));
/** The sets that open with places and forms (the six from before the arc batch), in set order. */
const FORM_SETS: readonly PostcardSet[] = POSTCARD_SETS.filter((s) => !s.season);
/** The seasons' sets (arc batch), in calendar order from spring. */
export const SEASONAL_SETS: readonly PostcardSet[] = POSTCARD_SETS.filter((s) => !!s.season);
const LAST_STAGE = Math.max(...FORM_SETS.map((s) => s.minStage));
/** A season's set opens from this many days showed up (the starter sets lead the first weeks). */
export const SEASON_SETS_FROM_DAY = 10;

export function postcardById(id: string): Postcard | undefined {
  return CARD_BY_ID.get(id);
}

export function postcardSet(id: PostcardSetId): PostcardSet | undefined {
  return SET_BY_ID.get(id);
}

export const isSeasonalSet = (id: PostcardSetId): boolean => !!SET_BY_ID.get(id)?.season;

/** The seasonal set of a season. */
export function seasonSet(season: Season): PostcardSet | undefined {
  return SEASONAL_SETS.find((s) => s.season === season);
}

/**
 * Sets the companion can reach at `stage` through its forms and places (the seasons' sets open by
 * `openSeasonalSets`). The starter sets also cover the pod (stage 0).
 */
export function availableSets(stage: number): PostcardSet[] {
  const s = Number.isFinite(stage) ? Math.max(1, stage) : LAST_STAGE;
  return FORM_SETS.filter((set) => set.minStage <= s);
}

/** What the deck knows about now: the season on the island's calendar and how many days the person showed up. */
export interface DeckSeason {
  /** The calendar season today (world/seasons.ts `seasonFor`), or null for none. */
  season?: Season | null;
  /** Days showed up so far (the season's set opens from `SEASON_SETS_FROM_DAY`). */
  days?: number;
}

/**
 * The seasons' sets in the deck: this season's, from the 10th day showed up, and every seasonal set that already has a
 * card in the album (once opened, a set stays: nothing seasonal expires). This season's set comes first.
 */
export function openSeasonalSets(collected: readonly string[], now: DeckSeason = {}): PostcardSetId[] {
  const out: PostcardSetId[] = [];
  const current = now.season ? seasonSet(now.season) : undefined;
  if (current && (now.days ?? 0) >= SEASON_SETS_FROM_DAY) out.push(current.id);
  const have = new Set(collected);
  for (const set of SEASONAL_SETS) if (!out.includes(set.id) && set.cardIds.some((id) => have.has(id))) out.push(set.id);
  return out;
}

export interface SetProgress {
  id: PostcardSetId;
  name: string;
  label: string;
  owned: number;
  total: number;
  complete: boolean;
}

/** Album progress per set, in set order. Repeats count once; unknown ids are ignored. */
export function setProgress(collected: readonly string[]): SetProgress[] {
  const have = new Set(collected);
  return POSTCARD_SETS.map((s) => {
    const owned = s.cardIds.filter((id) => have.has(id)).length;
    return { id: s.id, name: s.name, label: s.label, owned, total: s.cardIds.length, complete: owned === s.cardIds.length };
  });
}

/** The personal line on a fresh card, from the day's completed steps: "3 tiny steps today. The meadow noticed." */
export function postcardNote(steps: number, setId: PostcardSetId): string {
  const who = SET_BY_ID.get(setId)?.noticedBy ?? 'meadow';
  const n = Number.isFinite(steps) ? Math.max(0, Math.floor(steps)) : 0;
  if (n === 0) return `A full Sunbeam today. The ${who} noticed.`;
  return `${n} tiny step${n === 1 ? '' : 's'} today. The ${who} noticed.`;
}

// ------------------------------------------------------------------ deck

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

function shuffled<T>(items: readonly T[], rand: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/**
 * This user's deck order for the form and place sets: each set is shuffled with its own seed, then the sets are dealt
 * in turns (the turn order rotates every round) so neighbouring cards come from different places. Seeded per user,
 * so everyone's journey differs but nothing is random at draw time. With `stage`, only the cards the companion can
 * reach are listed, in the same relative order. (The seasons' sets have their own piles: `seasonPile`.)
 */
export function deckOrder(seed: string, stage = LAST_STAGE): string[] {
  const key = String(seed ?? '');
  const turns = shuffled(FORM_SETS, mulberry32(hashSeed(key)));
  const piles = turns.map((s) => shuffled(s.cardIds, mulberry32(hashSeed(`${key}:${s.id}`))));
  const rounds = Math.max(...piles.map((p) => p.length));
  const open = new Set(availableSets(stage).map((s) => s.id));
  const deck: string[] = [];
  for (let r = 0; r < rounds; r += 1) {
    for (let k = 0; k < turns.length; k += 1) {
      const i = (r + k) % turns.length;
      const card = piles[i]![r];
      if (card && open.has(turns[i]!.id)) deck.push(card);
    }
  }
  return deck;
}

/** A seasonal set's cards in this user's own fixed order (seeded like every other set's pile). */
export function seasonPile(seed: string, set: PostcardSetId): string[] {
  const s = SET_BY_ID.get(set);
  return s ? shuffled(s.cardIds, mulberry32(hashSeed(`${String(seed ?? '')}:${s.id}`))) : [];
}

/**
 * Next postcard for a full Sunbeam: the first card that has arrived the fewest times, looked for in this order: this
 * season's set (once open), then any seasonal set left unfinished from an earlier season, then this user's deck of
 * form and place sets. So cards never repeat until every reachable card is in the album; then a gentle second round
 * walks the same order again (and a newly opened set always comes before any repeat). Sets above `stage` wait until
 * the matching form is reached; a season's set waits for its season (`now`). Equal value, no rarity, no odds.
 */
export function nextPostcardId(collected: readonly string[], seed: string, stage = 5, now: DeckSeason = {}): string {
  const seasonal = openSeasonalSets(collected, now).flatMap((set) => seasonPile(seed, set));
  const deck = [...seasonal, ...deckOrder(seed, stage)];
  const counts = new Map<string, number>();
  for (const id of collected) counts.set(id, (counts.get(id) ?? 0) + 1);
  let best = deck[0]!;
  let fewest = Infinity;
  for (const id of deck) {
    const n = counts.get(id) ?? 0;
    if (n < fewest) {
      best = id;
      fewest = n;
      if (n === 0) break;
    }
  }
  return best;
}

/**
 * Every place that shows collected postcards (the album, the Memory Book and its share text) leaves out the one
 * riding in a packed trip: the return story reveals it (D-051). Only its newest copy is held back, so a card
 * already found in an earlier round stays.
 */
export function withoutRiding<T extends { id: string }>(postcards: readonly T[], ridingId: string | null): readonly T[] {
  if (!ridingId) return postcards;
  const i = postcards.map((p) => p.id).lastIndexOf(ridingId);
  return i < 0 ? postcards : postcards.filter((_, k) => k !== i);
}
