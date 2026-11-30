/**
 * Lazy story art for screens that load with the app: Home's trip story and packing card, the week card, the
 * evolution reveal and toasts (bond, Memory Jar, dreams). The story set and the art it gathers (story.tsx) ride in
 * their own chunk instead of the first load; `preloadStoryStickers()` warms that chunk in the background, so the
 * art is ready long before a card or toast shows. Garden and Memories load lazily anyway and may import
 * `StoryArt` from story.tsx directly.
 *
 * The art never throws into React (lazyModule.ts): while the chunk loads, or if it can't (retried once), an empty
 * box of the same size holds its place, so a failed chunk never takes a card, a toast or the app down with it.
 */
import type { ComponentProps, ReactElement } from 'react';
import type { StoryArt as StoryArtType, StorySticker } from './story';
import { TOAST_ART_SIZE } from './ui';
import { lazyModule } from './lazyModule';

const story = lazyModule(() => import('./story'));

/** Fetch the story art chunk quietly (call after the first screen has settled, or when art is about to show). */
export function preloadStoryStickers(): void {
  void story.load();
}

/** StoryArt through the lazy chunk; an empty box of the same size holds its place while it loads (or if it can't). */
export function LazyStoryArt(props: ComponentProps<typeof StoryArtType>) {
  const art = story.use();
  if (!art) {
    return <span className={props.className} style={{ display: 'inline-block', flexShrink: 0, width: props.size, height: props.size }} aria-hidden />;
  }
  return <art.StoryArt {...props} />;
}

/** A decorative toast icon (the size other sticker toasts use). */
export function storyIcon(sticker: StorySticker, size = TOAST_ART_SIZE): ReactElement {
  return <LazyStoryArt sticker={sticker} size={size} />;
}
