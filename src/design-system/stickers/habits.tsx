/**
 * Habit icons: one drawn sticker per emoji a habit can carry (the editor's picker, the habit templates, coach
 * suggestions and the part-of-day marks). Saved habits keep their emoji string; this registry maps it to art.
 * Keys drop variation selectors (habitIconKey), so '🛏️' and '🛏' find the same bed.
 *
 * Motifs that already exist are reused so the set stays one family: dew (💧), bubbles (🫧), sun (🌞 ☀️), rainbow,
 * star, moon, pink bloom (🌸), tulip, autumn leaf (🍂), and the sprout (🌱), round tree (🌳) and love-letter (💌)
 * achievements. Everything else is drawn in habitsCare/Home/Move/Mind/Joy/More.tsx (shared bits in habitsKit.tsx).
 * Render one with <HabitIcon> (HabitIcon.tsx), which loads this module lazily: it holds all the art, so it stays out
 * of the first-load chunk. The art-free key helpers live in habitIconKey.ts (re-exported here).
 */
import type { StickerComponent } from './core';
import { habitIconKey } from './habitIconKey';
import { EnvelopeHeartSticker, RoundTreeSticker, SproutSoilSticker } from './achievements';
import { CARE_ICONS } from './habitsCare';
import { HOME_ICONS } from './habitsHome';
import { JOY_ICONS } from './habitsJoy';
import { MIND_ICONS } from './habitsMind';
import { MORE_ICONS } from './habitsMore';
import { MOVE_ICONS } from './habitsMove';
import { RainbowSticker, SunSticker } from './motifsDay';
import { FlowerPinkSticker, TulipSticker } from './motifsFlowers';
import { LeafAutumnSticker } from './motifsNature';
import { MoonSticker, StarSticker } from './motifsNight';
import { BubblesSticker, DewSticker } from './motifsWater';

export interface HabitSticker {
  /** Plain words for the icon (the picker's accessible names). */
  label: string;
  Art: StickerComponent;
}

const REUSED = {
  '💧': { label: 'Water drop', Art: DewSticker },
  '🫧': { label: 'Bubbles', Art: BubblesSticker },
  '🌞': { label: 'Sunshine', Art: SunSticker },
  '☀️': { label: 'Sun', Art: SunSticker },
  '🌈': { label: 'Rainbow', Art: RainbowSticker },
  '⭐': { label: 'Star', Art: StarSticker },
  '🌙': { label: 'Moon', Art: MoonSticker },
  '🌸': { label: 'Blossom', Art: FlowerPinkSticker },
  '🌷': { label: 'Tulip', Art: TulipSticker },
  '🍂': { label: 'Autumn leaf', Art: LeafAutumnSticker },
  '🌱': { label: 'Sprout', Art: SproutSoilSticker },
  '🌳': { label: 'Tree', Art: RoundTreeSticker },
  '💌': { label: 'Love letter', Art: EnvelopeHeartSticker },
} as const;

export { habitIconKey, sameHabitIcon } from './habitIconKey';

const SOURCES: readonly Readonly<Record<string, HabitSticker>>[] = [CARE_ICONS, HOME_ICONS, MOVE_ICONS, MIND_ICONS, JOY_ICONS, MORE_ICONS, REUSED];

/** Every drawn habit icon, by registry key (habitIconKey). */
export const HABIT_STICKERS: Readonly<Record<string, HabitSticker>> = Object.fromEntries(
  SOURCES.flatMap((group) => Object.entries(group).map(([emoji, icon]) => [habitIconKey(emoji), icon] as const)),
);

/** The drawn icon for an emoji, or undefined when the set has none (an old save, anything unexpected). */
export function habitSticker(emoji: string): HabitSticker | undefined {
  const key = habitIconKey(emoji);
  return Object.hasOwn(HABIT_STICKERS, key) ? HABIT_STICKERS[key] : undefined;
}

/** Plain words for an emoji's icon (accessible names); the emoji itself when the set doesn't know it. */
export function habitIconLabel(emoji: string): string {
  return habitSticker(emoji)?.label ?? emoji;
}
