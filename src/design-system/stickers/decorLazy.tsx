/**
 * Island decor stickers (the item-art pattern of ITEM_STICKERS, keyed by decorCatalog.ts's `sticker`), drawn lazily: the 35 drawings (./decor) ride in their own chunk, fetched
 * when the Garden's Island shelf first shows them, so the Garden screen opens as fast as before. Until the chunk
 * lands, or if it can't (retried once, lazyModule.ts), an empty box of the same size holds the place.
 */
import type { StickerProps } from './core';
import type { DecorSticker } from './decor';
import { lazyModule } from './lazyModule';

const art = lazyModule(() => import('./decor'));

/** Fetch the decor art quietly (the shelf calls it when it mounts). Never rejects. */
export function preloadDecorStickers(): void {
  void art.load();
}

const KEYS = [
  'garden-bench',
  'log-bench',
  'painted-bench',
  'swing-seat',
  'glass-lantern',
  'paper-lantern',
  'mushroom-lamp',
  'bluebell-lamp',
  'star-lamp',
  'wildflower-patch',
  'herb-planter',
  'tulip-bed',
  'paint-classic',
  'paint-sage',
  'paint-butter',
  'paint-rose',
  'paint-sky',
  'wind-chime',
  'bunting',
  'birdbath',
  'picnic-blanket',
  'framed-meadow',
  'framed-pond',
  'framed-sky',
  'framed-honey',
  'framed-starlight',
  'framed-prism',
  // (b11) the decor sets
  'driftwood-bench',
  'toadstool-bench',
  'buoy-lantern',
  'glowcap-lantern',
  'shell-bed',
  'moss-bed',
  'paint-seaside',
  'paint-toadstool',
] as const satisfies readonly DecorSticker[];
// every drawing has a lazy entry
const complete: Exclude<DecorSticker, (typeof KEYS)[number]> extends never ? true : false = true;
void complete;

function lazySticker(key: DecorSticker) {
  return function LazyDecorSticker(p: StickerProps) {
    const m = art.use();
    if (!m) return <span className={p.className} style={{ display: 'inline-block', width: p.size ?? 48, height: p.size ?? 48 }} aria-hidden />;
    const Art = m.DECOR_STICKERS[key];
    return <Art {...p} />;
  };
}

export const DECOR_STICKERS = Object.fromEntries(KEYS.map((k) => [k, lazySticker(k)])) as Record<(typeof KEYS)[number], (p: StickerProps) => React.ReactNode>;
