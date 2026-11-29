/**
 * Garden catalog — cosmetic only, bought with earned Dewdrops, fully
 * deterministic (no loot boxes, no paid currency, no limited-time pressure).
 * Nothing here is required to use any wellness feature.
 */
export type ItemKind = 'hat' | 'environment';

export interface CatalogItem {
  id: string;
  kind: ItemKind;
  name: string;
  emoji: string;
  price: number;
  description: string;
  /** Optional growth gate (cosmetic flavor, never pay-to-unlock). */
  minStage?: number;
}

export const CATALOG: CatalogItem[] = [
  { id: 'hat-flower-crown', kind: 'hat', name: 'Daisy crown', emoji: '🌼', price: 20, description: 'Six tiny blooms, hand-picked.' },
  { id: 'hat-bow', kind: 'hat', name: 'Ribbon bow', emoji: '🎀', price: 25, description: 'A puffy pink bow for good days.' },
  { id: 'hat-beanie', kind: 'hat', name: 'Cozy beanie', emoji: '🧶', price: 35, description: 'Knitted for chilly mornings.' },
  { id: 'hat-party', kind: 'hat', name: 'Party cone', emoji: '🥳', price: 40, description: 'Every tiny step is a little party.' },
  { id: 'hat-straw', kind: 'hat', name: 'Sun hat', emoji: '👒', price: 50, description: 'Wide brim, sunny vibes.' },
  { id: 'hat-mushroom', kind: 'hat', name: 'Toadstool cap', emoji: '🍄', price: 55, description: 'Polite, spotted, and very fashionable.' },
  { id: 'hat-crown', kind: 'hat', name: 'Little crown', emoji: '👑', price: 90, description: 'For a guardian in training.', minStage: 3 },
  { id: 'hat-wizard', kind: 'hat', name: 'Star wizard hat', emoji: '🪄', price: 120, description: 'Slightly bendy. Very magical.', minStage: 4 },
  { id: 'env-meadow', kind: 'environment', name: 'Sunny meadow', emoji: '🌤️', price: 0, description: 'Your floating home island.' },
  { id: 'env-moonlight', kind: 'environment', name: 'Moonlight garden', emoji: '🌙', price: 60, description: 'Glowing mushrooms and fireflies, always night.' },
  { id: 'env-greenhouse', kind: 'environment', name: 'Rainy greenhouse', emoji: '🌧️', price: 80, description: 'Soft rain and cozy grey light.' },
  { id: 'env-woodland', kind: 'environment', name: 'Magical woodland', emoji: '🌲', price: 100, description: 'Pines, spores, and teal-green light.' },
  // Evolution realms: free, and opened by growing into the form they were made for.
  { id: 'env-blossom', kind: 'environment', name: 'Honey bloom garden', emoji: '🌼', price: 0, minStage: 3, description: 'Giant blooms, golden light and drifting petals.' },
  { id: 'env-starbloom', kind: 'environment', name: 'Starlight grove', emoji: '🌌', price: 0, minStage: 4, description: 'Glowing crystals under a sky that stays starry.' },
  { id: 'env-prism', kind: 'environment', name: 'Prism isle', emoji: '🌈', price: 0, minStage: 5, description: 'A rainbow, floating gems and a pale diamond.' },
];

/** The place a form opens when the companion grows into it (Blossom, Starbloom, Prism). */
export function worldForStage(stage: number): CatalogItem | undefined {
  return CATALOG.find((i) => i.kind === 'environment' && i.minStage === stage);
}

export function itemById(id: string): CatalogItem | undefined {
  return CATALOG.find((i) => i.id === id);
}
