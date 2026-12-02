/**
 * Snack art (care batch): one drawn sticker per snack on the tray (src/game/rules/snacks.ts), in the kit's look.
 * SNACK_STICKERS is a full Record, so the compiler flags any snack without art. The drawings live in snacksA.tsx and
 * snacksB.tsx. Only lazy code imports this (the snack tray's chunk, the Snack book in Garden, the 2D companion's
 * munch), so none of it rides in the first load. Asset names: ui__sticker__snack-{key}.
 */
import type { SnackId } from '@/game/rules/snacks';
import type { StickerComponent } from './core';
import { SNACK_ART_A } from './snacksA';
import { SNACK_ART_B } from './snacksB';

export const SNACK_STICKERS = { ...SNACK_ART_A, ...SNACK_ART_B } as Readonly<Record<SnackId, StickerComponent>>;

/** One snack's art. Decorative (aria-hidden) unless it gets a `title`. */
export function SnackArt({ snack, size, className, title }: { snack: SnackId; size?: number; className?: string; title?: string }) {
  const Art: StickerComponent | undefined = SNACK_STICKERS[snack];
  return Art ? <Art size={size} className={className} title={title} /> : null;
}
