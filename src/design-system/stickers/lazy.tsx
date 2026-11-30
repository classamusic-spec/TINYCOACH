/**
 * Lazy postcard art for screens that load with the app (the Sunbeam card, the trip story). The 50 stamp motifs and
 * six scenes are ~35 KB compressed, so they ride in their own chunk instead of the first load; `preloadStickers()`
 * warms that chunk in the background a few seconds after start, so the art is ready long before a postcard shows.
 * Garden and the Memory Book load lazily anyway and import the art directly.
 */
import { lazy, Suspense, type ComponentProps } from 'react';
import type { PostcardFront as PostcardFrontType, StampArt as StampArtType } from './stamps';

const load = () => import('./stamps');
const PostcardFrontLazy = lazy(() => load().then((m) => ({ default: m.PostcardFront })));
const StampArtLazy = lazy(() => load().then((m) => ({ default: m.StampArt })));

let warmed = false;
/** Fetch the art chunk once, quietly (call after the first screen has settled). */
export function preloadStickers(): void {
  if (warmed) return;
  warmed = true;
  void load().catch(() => {
    warmed = false;
  });
}

export function LazyPostcardFront(props: ComponentProps<typeof PostcardFrontType>) {
  return (
    <Suspense fallback={<div className={props.className} aria-hidden />}>
      <PostcardFrontLazy {...props} />
    </Suspense>
  );
}

export function LazyStampArt(props: ComponentProps<typeof StampArtType>) {
  return (
    <Suspense fallback={<span className={props.className} style={{ display: 'inline-block', width: props.size, height: props.size }} aria-hidden />}>
      <StampArtLazy {...props} />
    </Suspense>
  );
}
