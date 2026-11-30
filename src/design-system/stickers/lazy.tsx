/**
 * Lazy postcard art for screens that load with the app (the Sunbeam card, the trip story). The 50 stamp motifs and
 * six scenes are ~35 KB compressed, so they ride in their own chunk instead of the first load; `preloadStickers()`
 * warms that chunk in the background a few seconds after start, so the art is ready long before a postcard shows.
 * Garden and the Memory Book load lazily anyway and import the art directly.
 *
 * The art never throws into React (lazyModule.ts): while the chunk loads, or if it can't (retried once), an empty
 * box of the same size holds its place and the card around it works as usual.
 */
import type { ComponentProps } from 'react';
import type { PostcardFront as PostcardFrontType, StampArt as StampArtType } from './stamps';
import { lazyModule } from './lazyModule';

const stamps = lazyModule(() => import('./stamps'));

/** Fetch the art chunk quietly (call after the first screen has settled). Never rejects. */
export function preloadStickers(): void {
  void stamps.load();
}

export function LazyPostcardFront(props: ComponentProps<typeof PostcardFrontType>) {
  const art = stamps.use();
  if (!art) return <div className={props.className} aria-hidden />;
  return <art.PostcardFront {...props} />;
}

export function LazyStampArt(props: ComponentProps<typeof StampArtType>) {
  const art = stamps.use();
  if (!art) return <span className={props.className} style={{ display: 'inline-block', width: props.size, height: props.size }} aria-hidden />;
  return <art.StampArt {...props} />;
}
