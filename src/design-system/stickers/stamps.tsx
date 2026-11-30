/**
 * Postcard art, shared by every surface that shows a card (Garden album, the Sunbeam card, the trip's return
 * story, the Memory Book) and by the keepsakes:
 * - STAMP_STICKERS: one drawn motif per PostcardStamp key (src/game/rules/postcards.ts). It is a full Record, so
 *   the compiler flags any key without art.
 * - StampArt: one motif by key.
 * - PostcardFront: the picture side of a card: the set's scene (scenes.tsx), the card's motif on a perforated
 *   postage stamp (stampFrame.tsx), and any overlays (postmark label, progress pill) as children.
 * Asset names: ui__sticker__{key}, ui__stamp__frame.
 */
import type { ReactNode } from 'react';
import clsx from 'clsx';
import type { PostcardSetId, PostcardStamp } from '@/game/rules/postcards';
import type { StickerComponent } from './core';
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
import { POSTCARD_SCENES } from './scenes';
import { PostageStamp } from './stampFrame';

export const STAMP_STICKERS: Readonly<Record<PostcardStamp, StickerComponent>> = {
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
};

/** One stamp motif. Decorative unless it gets a `title`. */
export function StampArt({ stamp, size, className, title }: { stamp: PostcardStamp; size?: number; className?: string; title?: string }) {
  const Art = STAMP_STICKERS[stamp];
  return Art ? <Art size={size} className={className} title={title} /> : null;
}

/**
 * The picture side of a postcard (decorative: the card's title and text carry its meaning). Size the box with
 * `className`; `stampSize` is the stamp's width in px (about half the box's height reads well).
 */
export function PostcardFront({
  set,
  stamp,
  tint,
  stampSize,
  className,
  stampClassName,
  children,
}: {
  set: PostcardSetId;
  stamp: PostcardStamp;
  tint: string;
  stampSize: number;
  className?: string;
  /** e.g. a smaller scale on short screens. */
  stampClassName?: string;
  /** Overlays: the postmark label, a progress pill… */
  children?: ReactNode;
}) {
  const Scene = POSTCARD_SCENES[set];
  return (
    <div className={clsx('relative grid place-items-center overflow-hidden', className)}>
      <Scene className="absolute inset-0 block" />
      <PostageStamp size={stampSize} tint={tint} rotate={-4} className={stampClassName}>
        <StampArt stamp={stamp} size={Math.round(stampSize * 0.72)} />
      </PostageStamp>
      {children}
    </div>
  );
}
