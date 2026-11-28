/**
 * Little Sprouts activity registry — the single list of the 12 mini-games,
 * which world each lives in, its spoken instruction, and its stickers.
 */
export type ActivityId =
  | 'water'
  | 'sunshine'
  | 'color'
  | 'shapes'
  | 'animals'
  | 'counting'
  | 'cleanup'
  | 'music'
  | 'bubbles'
  | 'feelings'
  | 'memory'
  | 'bedtime';

export type WorldId = 'sunny-garden' | 'rainbow-meadow' | 'animal-forest' | 'music-pond' | 'moon-garden';

export type StickerId = string;

export interface ActivityDef {
  id: ActivityId;
  number: string;
  name: string;
  world: WorldId;
  /** Short spoken instruction (replayable). Kept simple for ages 2–5. */
  instruction: string;
  /** Pictorial icon (art registry id). */
  icon: string;
  tint: string;
  stickers: readonly [StickerId, StickerId];
}

export const ACTIVITIES: readonly ActivityDef[] = [
  {
    id: 'water',
    number: '01',
    name: 'Water the Sprout',
    world: 'sunny-garden',
    instruction: 'Drag the watering can to the sprout!',
    icon: 'wateringCan',
    tint: '#8FD0F0',
    stickers: ['st-watering-can', 'st-raindrop'],
  },
  {
    id: 'sunshine',
    number: '02',
    name: 'Sunshine Maker',
    world: 'sunny-garden',
    instruction: 'Tap the clouds away, then tap the sun!',
    icon: 'sun',
    tint: '#FFD23F',
    stickers: ['st-sun', 'st-cloud'],
  },
  {
    id: 'color',
    number: '03',
    name: 'Color Match',
    world: 'rainbow-meadow',
    instruction: 'Put each balloon in the basket with the same color!',
    icon: 'balloon',
    tint: '#F2797B',
    stickers: ['st-balloon', 'st-rainbow'],
  },
  {
    id: 'shapes',
    number: '04',
    name: 'Shape Sorter',
    world: 'rainbow-meadow',
    instruction: 'Find the hole that fits each shape!',
    icon: 'shapeStar',
    tint: '#A57FD8',
    stickers: ['st-star-shape', 'st-blocks'],
  },
  {
    id: 'animals',
    number: '05',
    name: 'Animal Sounds',
    world: 'animal-forest',
    instruction: 'Tap the animals to hear them say hello!',
    icon: 'dog',
    tint: '#F5B98A',
    stickers: ['st-puppy', 'st-kitty'],
  },
  {
    id: 'counting',
    number: '06',
    name: 'Counting Garden',
    world: 'sunny-garden',
    instruction: 'Let’s count the flowers together!',
    icon: 'flower',
    tint: '#F7A8BE',
    stickers: ['st-flower', 'st-ladybug'],
  },
  {
    id: 'cleanup',
    number: '07',
    name: 'Clean-Up Time',
    world: 'animal-forest',
    instruction: 'Help put the toys in the basket!',
    icon: 'basket',
    tint: '#E8B77A',
    stickers: ['st-teddy', 'st-duck'],
  },
  {
    id: 'music',
    number: '08',
    name: 'Little Music Maker',
    world: 'music-pond',
    instruction: 'Tap the flowers to make music!',
    icon: 'musicNote',
    tint: '#7FD6C8',
    stickers: ['st-music-note', 'st-froggy'],
  },
  {
    id: 'bubbles',
    number: '09',
    name: 'Bubble Pop',
    world: 'rainbow-meadow',
    instruction: 'Pop the floating bubbles!',
    icon: 'bubble',
    tint: '#A9D8F5',
    stickers: ['st-bubble', 'st-butterfly'],
  },
  {
    id: 'feelings',
    number: '10',
    name: 'Match the Feeling',
    world: 'music-pond',
    instruction: 'Find the face that feels the same!',
    icon: 'heart',
    tint: '#F4A3A8',
    stickers: ['st-heart', 'st-smile'],
  },
  {
    id: 'memory',
    number: '11',
    name: 'Garden Memory',
    world: 'moon-garden',
    instruction: 'Flip two cards. Can you find a match?',
    icon: 'card',
    tint: '#C9B8F2',
    stickers: ['st-mushroom', 'st-leaf'],
  },
  {
    id: 'bedtime',
    number: '12',
    name: 'Bedtime Sprout',
    world: 'moon-garden',
    instruction: 'Help the sprout get cozy for bed.',
    icon: 'moon',
    tint: '#9AA6E8',
    stickers: ['st-moon', 'st-star'],
  },
] as const;

export const ACTIVITY_IDS: readonly ActivityId[] = ACTIVITIES.map((a) => a.id);

const byId = new Map(ACTIVITIES.map((a) => [a.id, a]));

export function activityDef(id: ActivityId): ActivityDef {
  const def = byId.get(id);
  if (!def) throw new Error(`Unknown activity ${id}`);
  return def;
}

export function isActivityId(v: string | undefined): v is ActivityId {
  return !!v && byId.has(v as ActivityId);
}
