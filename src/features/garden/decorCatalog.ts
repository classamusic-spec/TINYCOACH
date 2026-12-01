/**
 * Island decor catalog (kind 'decor'): pieces to buy with Dewdrops and place on the island, one per slot
 * (game/rules/decor.ts). Cosmetic only, fixed prices, nothing timed or seasonal, no odds; a few wait for a form purely
 * for flavour, like the hats. Each style slot's first piece is its free default. Framed postcard sets are free: one
 * frame for every postcard set you complete.
 *
 * Where things show: free-standing pieces (bench, lantern, flower bed, birdbath, picnic blanket) stand in every place,
 * realms included, like the mailbox. Cottage pieces (paint, framed sets, wind chime, bunting) show wherever the
 * cottage stands: Sunny meadow, Moonlight garden, Magical woodland and Honey bloom garden; the Rainy greenhouse,
 * Starlight grove and Prism isle stand something else in its place.
 *
 * Loaded only by the Garden's Island shelf and the 3D world (never the first load). Art: the decor stickers
 * (design-system/stickers/decor.tsx, drawn lazily like the other item art); 3D: game/world/decor.ts.
 */
import type { CatalogItem } from './catalog';
import type { DecorSticker } from '@/design-system/stickers/decor';
import { cottageShown } from '@/game/world/walkMap';
import { frameFor } from '@/game/rules/decor';
import type { PostcardSetId } from '@/game/rules/postcards';

export interface DecorItem extends Omit<CatalogItem, 'sticker'> {
  kind: 'decor';
  /** Drawn art (design-system/stickers/decor.tsx, drawn lazily through DECOR_STICKERS in ./decorLazy). */
  sticker: DecorSticker;
  slot: string;
  /** Where it goes, in a few words. */
  where: string;
  /** 'everywhere': stands in every place · 'cottage': shows wherever the cottage stands. */
  shows: 'everywhere' | 'cottage';
  /** A style slot's free default (always yours). */
  isDefault?: boolean;
  /** Framed sets: the postcard set that unlocks it, free, once every card is in the album. */
  set?: PostcardSetId;
}

export type DecorSection = 'bench' | 'lantern' | 'bed' | 'paint' | 'extras' | 'frames';

const d = (item: Omit<DecorItem, 'kind' | 'emoji'> & { emoji?: string }): DecorItem => ({ kind: 'decor', emoji: '🏡', ...item });

const BENCH = 'Under the trees, behind your clearing';
const LANTERN = 'By the path, at the front';
const BED = 'In the front garden, by the lantern';
const COTTAGE = 'On the cottage';

export const DECOR_ITEMS: readonly DecorItem[] = [
  // Bench (the visitors' perch: the owl still fits on the seat and the songbird on the backrest)
  d({ id: 'bench-classic', slot: 'bench', name: 'Garden bench', sticker: 'garden-bench', price: 0, isDefault: true, where: BENCH, shows: 'everywhere', description: 'Three warm slats and a backrest for two.' }),
  d({ id: 'bench-log', slot: 'bench', name: 'Log bench', sticker: 'log-bench', price: 80, where: BENCH, shows: 'everywhere', description: 'A split log on two stumps, with a tuft of moss.' }),
  d({ id: 'bench-painted', slot: 'bench', name: 'Painted bench', sticker: 'painted-bench', price: 130, where: BENCH, shows: 'everywhere', description: 'Sky-blue slats and a little heart on the back.' }),
  d({ id: 'bench-swing', slot: 'bench', name: 'Swing seat', sticker: 'swing-seat', price: 180, where: BENCH, shows: 'everywhere', description: 'A cushioned seat that hangs from a wooden frame.' }),
  // Lantern (they all glow once the sun goes down)
  d({ id: 'lantern-classic', slot: 'lantern', name: 'Glass lantern', sticker: 'glass-lantern', price: 0, isDefault: true, where: LANTERN, shows: 'everywhere', description: 'A round glass lantern on a turned post.' }),
  d({ id: 'lantern-paper', slot: 'lantern', name: 'Paper lantern', sticker: 'paper-lantern', price: 90, where: LANTERN, shows: 'everywhere', description: 'A round paper lantern that glows peach at dusk.' }),
  d({ id: 'lantern-mushroom', slot: 'lantern', name: 'Mushroom lamp', sticker: 'mushroom-lamp', price: 120, where: LANTERN, shows: 'everywhere', description: 'A plump toadstool with a softly glowing cap.' }),
  d({ id: 'lantern-bluebell', slot: 'lantern', name: 'Bluebell lamp', sticker: 'bluebell-lamp', price: 150, where: LANTERN, shows: 'everywhere', description: 'Two bluebells on a curly stem, lit from inside.' }),
  d({ id: 'lantern-star', slot: 'lantern', name: 'Star lamp', sticker: 'star-lamp', price: 220, minStage: 4, where: LANTERN, shows: 'everywhere', description: 'A little star on a post, warm all night.' }),
  // Flower bed (no default: plain lawn until you plant one)
  d({ id: 'bed-wildflower', slot: 'bed', name: 'Wildflower patch', sticker: 'wildflower-patch', price: 70, where: BED, shows: 'everywhere', description: 'Daisies, cornflowers and buttercups, a little wild.' }),
  d({ id: 'bed-herb', slot: 'bed', name: 'Herb planter', sticker: 'herb-planter', price: 90, where: BED, shows: 'everywhere', description: 'A raised box of rosemary, basil and lavender.' }),
  d({ id: 'bed-tulip', slot: 'bed', name: 'Tulip bed', sticker: 'tulip-bed', price: 110, where: BED, shows: 'everywhere', description: 'Rows of tulips in a stone-edged bed.' }),
  // Cottage paint (walls and roof)
  d({ id: 'paint-classic', slot: 'paint', name: 'Classic', sticker: 'paint-classic', price: 0, isDefault: true, where: COTTAGE, shows: 'cottage', description: 'Cream walls under a cornflower roof.' }),
  d({ id: 'paint-sage', slot: 'paint', name: 'Sage', sticker: 'paint-sage', price: 140, where: COTTAGE, shows: 'cottage', description: 'Soft sage walls under a mossy green roof.' }),
  d({ id: 'paint-butter', slot: 'paint', name: 'Butter', sticker: 'paint-butter', price: 140, where: COTTAGE, shows: 'cottage', description: 'Butter-yellow walls under a terracotta roof.' }),
  d({ id: 'paint-rose', slot: 'paint', name: 'Rose', sticker: 'paint-rose', price: 160, minStage: 3, where: COTTAGE, shows: 'cottage', description: 'Blush walls under a raspberry roof.' }),
  d({ id: 'paint-sky', slot: 'paint', name: 'Sky', sticker: 'paint-sky', price: 160, where: COTTAGE, shows: 'cottage', description: 'Pale sky walls under a deep blue roof.' }),
  // Little extras (each has a spot of its own)
  d({ id: 'decor-chime', slot: 'decor-chime', name: 'Wind chime', sticker: 'wind-chime', price: 60, where: 'Under the eaves, by the door', shows: 'cottage', description: 'Five glassy chimes and a little sail.' }),
  d({ id: 'decor-bunting', slot: 'decor-bunting', name: 'Bunting', sticker: 'bunting', price: 90, where: 'From the cottage to a pole by the pink tree', shows: 'cottage', description: 'A string of little flags in every colour.' }),
  d({ id: 'decor-birdbath', slot: 'decor-birdbath', name: 'Birdbath', sticker: 'birdbath', price: 120, where: 'Behind the pond', shows: 'everywhere', description: 'A stone birdbath, always full of sky.' }),
  d({ id: 'decor-blanket', slot: 'decor-blanket', name: 'Picnic blanket', sticker: 'picnic-blanket', price: 130, where: 'On the lawn in front of the pond', shows: 'everywhere', description: 'Gingham, a basket and two cups of something warm.' }),
];

/** One free frame per postcard set, hung on the cottage wall right of the window. */
export const FRAME_ITEMS: readonly DecorItem[] = (
  [
    ['meadow', 'Meadow finds'],
    ['pond', 'Pond friends'],
    ['sky', 'Sky notes'],
    ['honey', 'Honey blooms'],
    ['starlight', 'Starlight wishes'],
    ['prism', 'Prism gleams'],
  ] as const
).map(([set, label]) =>
  d({
    id: frameFor(set),
    slot: frameFor(set),
    set,
    name: `${label}, framed`,
    sticker: `framed-${set}`,
    price: 0,
    where: 'On the cottage wall, right of the window',
    shows: 'cottage',
    description: `Every postcard of ${label} in one little frame.`,
  }),
);

export const ALL_DECOR: readonly DecorItem[] = [...DECOR_ITEMS, ...FRAME_ITEMS];

export const DECOR_SECTIONS: readonly { id: DecorSection; title: string; blurb: string; items: readonly DecorItem[] }[] = [
  { id: 'bench', title: 'Bench', blurb: 'Under the trees, where visitors like to perch.', items: DECOR_ITEMS.filter((i) => i.slot === 'bench') },
  { id: 'lantern', title: 'Lantern', blurb: 'By the path. Every one glows at night.', items: DECOR_ITEMS.filter((i) => i.slot === 'lantern') },
  { id: 'bed', title: 'Flower bed', blurb: 'In the front garden, by the lantern.', items: DECOR_ITEMS.filter((i) => i.slot === 'bed') },
  { id: 'paint', title: 'Cottage paint', blurb: 'Walls and roof, wherever your cottage stands.', items: DECOR_ITEMS.filter((i) => i.slot === 'paint') },
  { id: 'extras', title: 'Little extras', blurb: 'Each one has a spot of its own.', items: DECOR_ITEMS.filter((i) => i.slot.startsWith('decor-')) },
  { id: 'frames', title: 'Framed sets', blurb: 'Complete a postcard set and its frame is yours, free.', items: FRAME_ITEMS },
];

const BY_ID = new Map(ALL_DECOR.map((i) => [i.id, i]));

export function decorById(id: string): DecorItem | undefined {
  return BY_ID.get(id);
}

/** Does this piece show in that place? (Cottage pieces need the cottage.) */
export function decorShowsIn(item: Pick<DecorItem, 'shows'>, env: string): boolean {
  return item.shows === 'everywhere' || cottageShown(env);
}

/** "Shows in every place" / "Shows where your cottage stands" — the line every card's dialog carries. */
export function showsLabel(item: Pick<DecorItem, 'shows'>): string {
  return item.shows === 'everywhere' ? 'Shows in every place' : 'Shows wherever your cottage stands';
}
