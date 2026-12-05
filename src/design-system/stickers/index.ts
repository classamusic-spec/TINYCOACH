/**
 * Mallow Days sticker set (original 2D art, inline SVG): wardrobe, places, achievements, postcard stamp
 * motifs, the six postcard scenes and the perforated stamp frame. Look: #244b3a ink, two-tone fills with a soft
 * gloss, a cream die-cut rim (#fff8ec) so every sticker stays crisp on dark tiles. See core.tsx.
 *
 * This barrel is for screens that load lazily (Garden, Memories). Import these by path instead, so their art stays
 * in the right chunk:
 * - `./ui` (UiArt, TOAST_ART_SIZE, uiArtReady): UI stickers; the drawings (`./uiArt`) load in their own chunk right
 *   after the entry.
 * - `./HabitIcon` (HabitIcon, habitToastIcon, habitIconsReady) and `./habitIconKey`: habit icons; the art itself
 *   (`./habits*`) loads in its own chunk right after the entry.
 * - `./storyLazy` (LazyStoryArt, storyIcon, preloadStoryStickers) for screens that load with the app; `./story`
 *   (StoryArt, STORY_STICKERS) directly only from lazy screens.
 * - `./lazy` (LazyPostcardFront, LazyStampArt, preloadStickers) for postcard art on screens that load with the app.
 */
export { Sticker, INK, CREAM, type StickerProps, type StickerComponent } from './core';
export { WARDROBE_STICKERS, type WardrobeSticker } from './wardrobe';
export { PLACE_STICKERS, type PlaceSticker } from './places';
export { ITEM_STICKERS, type ItemSticker } from './items';
export { ACHIEVEMENT_STICKERS, type AchievementSticker } from './achievements';
export { STAMP_STICKERS, StampArt, PostcardFront } from './stamps';
export { POSTCARD_SCENES, type SceneComponent, type SceneProps } from './scenes';
export { PostageStamp } from './stampFrame';
