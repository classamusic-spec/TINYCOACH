/**
 * Ways to play stickers (./tricks), drawn lazily: the nine drawings ride in their own chunk, fetched when the Garden's
 * "Ways to play" card or a first-find toast first shows one. Until it lands, or if it can't (retried once,
 * lazyModule.ts), an empty box of the same size holds the place.
 */
import type { TrickId } from '@/game/rules/touch';
import type { StickerProps } from './core';
import { lazyModule } from './lazyModule';
import { TOAST_ART_SIZE } from './ui';

const art = lazyModule(() => import('./tricks'));

/** Fetch the drawings quietly (the card calls it when it mounts). Never rejects. */
export function preloadTrickStickers(): void {
  void art.load();
}

/** A trick's drawing through the lazy chunk; an empty box of the same size until it lands. */
export function LazyTrickArt({ trick, ...p }: StickerProps & { trick: TrickId }) {
  const m = art.use();
  if (!m) return <span className={p.className} style={{ display: 'inline-block', flexShrink: 0, width: p.size ?? 48, height: p.size ?? 48 }} aria-hidden />;
  const Art = m.TRICK_STICKERS[trick];
  return <Art {...p} />;
}

/** A decorative toast icon (the size other sticker toasts use). */
export function trickIcon(trick: TrickId, size = TOAST_ART_SIZE) {
  return <LazyTrickArt trick={trick} size={size} />;
}
