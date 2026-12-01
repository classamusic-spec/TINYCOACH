/**
 * Story art: every sticker the trip and dream stories, the keepsake shelf, the visitor book, the bond, the week
 * card and their toasts draw, by key (STORY_STICKERS). It gathers the kit's existing art (the postcard stamp
 * motifs, achievements, wardrobe, places) with the story set drawn for these surfaces (storyMagic, storyThings,
 * storyNature, storyCritters, visitors), so a story panel, a chip or a toast can name any of them.
 *
 * - Data names art by key (`sticker` on story panels, tricks, week themes and visitors); the compiler checks
 *   every key against StorySticker.
 * - Screens that load with the app draw through `LazyStoryArt` (storyLazy.tsx), which keeps this module and its
 *   art out of the first load. Lazy screens (Garden, Memories) may import `StoryArt` directly.
 * Asset names: ui__sticker__{key}.
 */
import type { StickerComponent } from './core';
import { ACHIEVEMENT_STICKERS } from './achievements';
import { ANIMAL_STAMPS } from './motifsAnimals';
import { CRITTER_STAMPS } from './motifsCritters';
import { DAY_STAMPS } from './motifsDay';
import { FLOWER_STAMPS } from './motifsFlowers';
import { GEM_STAMPS } from './motifsGems';
import { NATURE_STAMPS } from './motifsNature';
import { NIGHT_STAMPS } from './motifsNight';
import { TRAVEL_STAMPS } from './motifsTravel';
import { TREAT_STAMPS } from './motifsTreats';
import { WATER_STAMPS } from './motifsWater';
import { PLACE_STICKERS } from './places';
import { STORY_CRITTERS } from './storyCritters';
import { STORY_MAGIC } from './storyMagic';
import { STORY_MORE } from './storyMore';
import { STORY_NATURE } from './storyNature';
import { STORY_THINGS } from './storyThings';
import { VISITOR_ART } from './visitors';
import { WARDROBE_STICKERS } from './wardrobe';

/** The art drawn for the story set (contact sheets and tests list these). */
export const STORY_NEW_STICKERS = {
  ...STORY_MAGIC,
  ...STORY_THINGS,
  ...STORY_NATURE,
  ...STORY_CRITTERS,
  ...VISITOR_ART,
  ...STORY_MORE,
} as const;

/** Every sticker a story surface can name: the stamp motifs (stamps.tsx without its scenes), the kit's other sets, and the story set. */
export const STORY_STICKERS = {
  ...NATURE_STAMPS,
  ...FLOWER_STAMPS,
  ...CRITTER_STAMPS,
  ...ANIMAL_STAMPS,
  ...NIGHT_STAMPS,
  ...DAY_STAMPS,
  ...WATER_STAMPS,
  ...GEM_STAMPS,
  ...TREAT_STAMPS,
  ...TRAVEL_STAMPS,
  ...ACHIEVEMENT_STICKERS,
  ...WARDROBE_STICKERS,
  ...PLACE_STICKERS,
  ...STORY_NEW_STICKERS,
} as const satisfies Readonly<Record<string, StickerComponent>>;

export type StorySticker = keyof typeof STORY_STICKERS;

export function isStorySticker(key: unknown): key is StorySticker {
  return typeof key === 'string' && Object.prototype.hasOwnProperty.call(STORY_STICKERS, key);
}

/** One sticker by key. Decorative (aria-hidden) unless it gets a `title`. */
export function StoryArt({ sticker, size, className, title }: { sticker: StorySticker; size?: number; className?: string; title?: string }) {
  const Art: StickerComponent | undefined = STORY_STICKERS[sticker];
  return Art ? <Art size={size} className={className} title={title} /> : null;
}
