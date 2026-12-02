/**
 * Island journal stickers (./journal), drawn lazily: the twelve page drawings ride in their own small chunk, fetched
 * when the Island screen first shows a journal tile or page. Until it lands, or if it can't (retried once,
 * lazyModule.ts), an empty box of the same size holds the place, so nothing shifts.
 */
import type { StickerProps } from './core';
import type { JournalSticker } from './journal';
import { lazyModule } from './lazyModule';

const art = lazyModule(() => import('./journal'));

/** Fetch the drawings quietly (the Island screen calls it when it mounts). Never rejects. */
export function preloadJournalStickers(): void {
  void art.load();
}

/** A journal page's drawing through the lazy chunk; an empty box of the same size until it lands. */
export function LazyJournalArt({ page, ...p }: StickerProps & { page: JournalSticker }) {
  const m = art.use();
  const size = p.size ?? 48;
  if (!m) return <span className={p.className} style={{ display: 'inline-block', flexShrink: 0, width: size, height: size }} aria-hidden />;
  const Art = m.JOURNAL_STICKERS[page];
  return <Art {...p} />;
}
