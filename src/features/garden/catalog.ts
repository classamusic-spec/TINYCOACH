/**
 * Garden catalog — cosmetic only, bought with earned Dewdrops, fully
 * deterministic (no loot boxes, no paid currency, no limited-time pressure).
 * Nothing here is required to use any wellness feature. (b11) Items marked
 * `supporter` come with the Supporter pack, a one-time purchase, instead of
 * Dewdrops (game/rules/supporter.ts); whatever a person owns stays theirs.
 *
 * Seasonal items (one or two hats a season) are on the shelf only in their season and simply come back every
 * year: out of season the card says "Returns next spring" (summer, autumn, winter) — never "Limited!", never a
 * countdown. Anything already owned stays owned and can be worn all year.
 */
import type { Season } from '@/game/world/seasons';
import type { ItemSticker } from '@/design-system/stickers';

export type ItemKind = 'hat' | 'environment' | 'decor';

export interface CatalogItem {
  id: string;
  kind: ItemKind;
  name: string;
  /** Drawn art (src/design-system/stickers: ITEM_STICKERS). */
  sticker: ItemSticker;
  /** Platform emoji, kept for the few surfaces not on stickers yet (evolution reveal, packing card) and as a fallback. */
  emoji: string;
  price: number;
  description: string;
  /** Optional growth gate (cosmetic flavor, never pay-to-unlock). */
  minStage?: number;
  /** Seasonal shelf: buyable only in this season (src/game/world/seasons.ts); returns every year. */
  season?: Season;
  /** Island decor: the slot the piece fills, one piece per slot (game/rules/decor.ts). */
  slot?: string;
  /** (b11) In the Supporter pack: no Dewdrop price; it is the person's with the pack (game/rules/supporter.ts `itemOwned`). */
  supporter?: boolean;
}

export const CATALOG: CatalogItem[] = [
  { id: 'hat-flower-crown', kind: 'hat', name: 'Daisy crown', sticker: 'daisy-crown', emoji: '🌼', price: 20, description: 'Six tiny blooms, hand-picked.' },
  { id: 'hat-bow', kind: 'hat', name: 'Ribbon bow', sticker: 'ribbon-bow', emoji: '🎀', price: 25, description: 'A puffy pink bow for good days.' },
  { id: 'hat-beanie', kind: 'hat', name: 'Cozy beanie', sticker: 'cozy-beanie', emoji: '🧶', price: 35, description: 'Knitted for chilly mornings.' },
  { id: 'hat-party', kind: 'hat', name: 'Party cone', sticker: 'party-cone', emoji: '🥳', price: 40, description: 'Every tiny step is a little party.' },
  { id: 'hat-straw', kind: 'hat', name: 'Sun hat', sticker: 'sun-hat', emoji: '👒', price: 50, description: 'Wide brim, sunny vibes.' },
  { id: 'hat-mushroom', kind: 'hat', name: 'Toadstool cap', sticker: 'toadstool-cap', emoji: '🍄', price: 55, description: 'Polite, spotted, and very fashionable.' },
  { id: 'hat-crown', kind: 'hat', name: 'Little crown', sticker: 'little-crown', emoji: '👑', price: 90, description: 'For a guardian in training.', minStage: 3 },
  { id: 'hat-wizard', kind: 'hat', name: 'Star wizard hat', sticker: 'star-wizard-hat', emoji: '🪄', price: 120, description: 'Slightly bendy. Very magical.', minStage: 4 },
  // Winter shelf: back every winter (Dec–Feb north, Jun–Aug south).
  { id: 'hat-bobble', kind: 'hat', name: 'Snowflake bobble hat', sticker: 'snowflake-bobble-hat', emoji: '❄️', price: 45, season: 'winter', description: 'Striped knit, a fold-up cuff and a big snowball pom-pom.' },
  { id: 'hat-earmuffs', kind: 'hat', name: 'Cloud earmuffs', sticker: 'cloud-earmuffs', emoji: '☁️', price: 40, season: 'winter', description: 'Two fluffy clouds to keep the chill away.' },
  // Spring, summer and autumn shelves: one hat each, back every year (north Mar–May, Jun–Aug, Sep–Nov; the south
  // six months on). Kept together in this block.
  { id: 'hat-blossom', kind: 'hat', name: 'Blossom wreath', sticker: 'blossom-wreath', emoji: '🌸', price: 45, season: 'spring', description: 'A twig ring of cherry blossoms and fresh leaves.' },
  { id: 'hat-visor', kind: 'hat', name: 'Lemonade visor', sticker: 'lemonade-visor', emoji: '🍋', price: 50, season: 'summer', description: 'Minty stripes, a shady brim and a slice of lemon.' },
  { id: 'hat-acorn', kind: 'hat', name: 'Acorn cap', sticker: 'acorn-cap', emoji: '🌰', price: 40, season: 'autumn', description: 'A snug little acorn cup, stem and all.' },
  // (b11) Supporter pack hats: no Dewdrop price, never seasonal or form-gated; whoever has the pack wears them.
  { id: 'hat-strawberry', kind: 'hat', name: 'Strawberry beanie', sticker: 'strawberry-beanie', emoji: '🍓', price: 0, supporter: true, description: 'Knitted berry red, with seed dots and a leafy top.' },
  { id: 'hat-moth', kind: 'hat', name: 'Lantern-moth clip', sticker: 'lantern-moth-clip', emoji: '🦋', price: 0, supporter: true, description: 'A fuzzy moth with butter wings and a lantern tail.' },
  { id: 'hat-snail', kind: 'hat', name: 'Snail-shell cap', sticker: 'snail-shell-cap', emoji: '🐌', price: 0, supporter: true, description: 'A spiral shell, snug as a snail’s own home.' },
  { id: 'hat-cloud', kind: 'hat', name: 'Cloud-puff beret', sticker: 'cloud-puff-beret', emoji: '☁️', price: 0, supporter: true, description: 'A soft cloud worn at a tilt, with a sunny pin.' },
  { id: 'hat-sprout', kind: 'hat', name: 'Sprout-pot hat', sticker: 'sprout-pot-hat', emoji: '🪴', price: 0, supporter: true, description: 'A tiny clay pot with a seedling growing out the top.' },
  { id: 'hat-captain', kind: 'hat', name: 'Star-map captain’s hat', sticker: 'star-map-captain', emoji: '⭐', price: 0, supporter: true, description: 'Navy and gold, with a little star map round the band.' },
  { id: 'env-meadow', kind: 'environment', name: 'Sunny meadow', sticker: 'sunny-meadow', emoji: '🌤️', price: 0, description: 'Your floating home island.' },
  { id: 'env-moonlight', kind: 'environment', name: 'Moonlight garden', sticker: 'moonlight-garden', emoji: '🌙', price: 60, description: 'Glowing mushrooms and fireflies, always night.' },
  { id: 'env-greenhouse', kind: 'environment', name: 'Rainy greenhouse', sticker: 'rainy-greenhouse', emoji: '🌧️', price: 80, description: 'Soft rain and cozy grey light.' },
  { id: 'env-woodland', kind: 'environment', name: 'Magical woodland', sticker: 'magical-woodland', emoji: '🌲', price: 100, description: 'Pines, spores, and teal-green light.' },
  // (b11) Supporter pack island themes: whole places of their own, with the cottage (Mallow's house) standing in each.
  { id: 'env-cherry', kind: 'environment', name: 'Cherry hillside', sticker: 'cherry-hillside', emoji: '🌸', price: 0, supporter: true, description: 'Soft pink trees, drifting petals and morning light.' },
  { id: 'env-cove', kind: 'environment', name: 'Lantern cove', sticker: 'lantern-cove', emoji: '🏮', price: 0, supporter: true, description: 'A sandy shore, paper lanterns and a warm dusk glow.' },
  // Evolution realms: each later form's own world. (b11, owner) The form is always free; its world comes with the
  // Supporter pack (and a device keeps the worlds of the forms it reached before the pack's lock: supporter.ts).
  { id: 'env-blossom', kind: 'environment', name: 'Honey bloom garden', sticker: 'honey-bloom-garden', emoji: '🌼', price: 0, minStage: 3, supporter: true, description: 'Giant blooms, golden light and drifting petals.' },
  { id: 'env-starbloom', kind: 'environment', name: 'Starlight grove', sticker: 'starlight-grove', emoji: '🌌', price: 0, minStage: 4, supporter: true, description: 'Glowing crystals under a sky that stays starry.' },
  { id: 'env-prism', kind: 'environment', name: 'Prism isle', sticker: 'prism-isle', emoji: '🌈', price: 0, minStage: 5, supporter: true, description: 'A rainbow, floating gems and a pale diamond.' },
  // Island decor (kind 'decor': benches, lanterns, a flower bed, cottage paint, little extras and framed postcard sets)
  // lives in ./decorCatalog.ts, which only the Garden's Island shelf and the 3D world load, so its 27 pieces stay out
  // of the first load. Same rules as above: fixed prices, cosmetic only, nothing timed.
];

/** The place a form opens when the companion grows into it (Blossom, Starbloom, Prism). */
export function worldForStage(stage: number): CatalogItem | undefined {
  return CATALOG.find((i) => i.kind === 'environment' && i.minStage === stage);
}

export function itemById(id: string): CatalogItem | undefined {
  return CATALOG.find((i) => i.id === id);
}

/** Can this item be bought right now? Non-seasonal items always can; seasonal ones only in their season. */
export function onShelf(item: CatalogItem, season: Season): boolean {
  return !item.season || item.season === season;
}

/** The gentle label a resting seasonal item wears out of season (no urgency, no countdown). */
export function restingLabel(item: CatalogItem): string | null {
  return item.season ? `Returns next ${item.season}` : null;
}
