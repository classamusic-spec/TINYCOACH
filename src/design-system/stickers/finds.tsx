/**
 * Daily find art: one drawn sticker per find a trip brings home (src/game/rules/finds.ts), in the stamp motifs'
 * style. FIND_STICKERS is a full Record, so the compiler flags any find without art. The drawings live in
 * findsA.tsx, findsB.tsx and (the seasons' finds, arc batch) findsC.tsx. Only lazy code imports this (the find card's chunk and the Curiosity cabinet in
 * Garden), so none of it rides in the first load. Asset names: ui__sticker__find-{key}.
 */
import type { FindId } from '@/game/rules/finds';
import type { StickerComponent } from './core';
import { FIND_ART_A } from './findsA';
import { FIND_ART_B } from './findsB';
// arc batch: the seasons' finds
import { FIND_ART_C } from './findsC';

export const FIND_STICKERS: Readonly<Record<FindId, StickerComponent>> = { ...FIND_ART_A, ...FIND_ART_B, ...FIND_ART_C };

/** One find's art. Decorative (aria-hidden) unless it gets a `title`. */
export function FindArt({ find, size, className, title }: { find: FindId; size?: number; className?: string; title?: string }) {
  const Art: StickerComponent | undefined = FIND_STICKERS[find];
  return Art ? <Art size={size} className={className} title={title} /> : null;
}
