/**
 * Story text loader. The words of every trip and dream story (rules/expeditionStoryText.ts) ride in their own chunk
 * instead of the first load, the same way the story art does (design-system/stickers/storyLazy.tsx):
 * - the chunk is fetched at idle soon after start, and at once by any screen that reads a story;
 * - it never throws into React (lazyModule.ts: one retry; a later mount tries again), and `storyTextReady()` settles
 *   either way;
 * - screens wait for it rather than show a blank story: the return card opens only once the text is here
 *   (features/home/ExpeditionCard.tsx), and lists show a brief "…" until it lands.
 */
import { lazyModule } from '@/design-system/stickers/lazyModule';
import { storyMetaFor, type ExpeditionStory } from '@/game/rules/expeditionStories';
import { littleSproutsActive } from '@/game/services/loopMetrics';

const text = lazyModule(() => import('@/game/rules/expeditionStoryText'));

type Told = { kind: string; world: string; storyId: string };

/** Fetch the story text (once at a time). Resolves true once it's here, false if it couldn't load. Never rejects. */
export function storyTextReady(): Promise<boolean> {
  return text.load().then((m) => m !== null);
}

/** The story an expedition tells, with its words, or null while the text is still loading. */
export function storyWithText(e: Told): ExpeditionStory | null {
  return text.get()?.withText(storyMetaFor(e)) ?? null;
}

/** React: true once the story text is here (starts fetching it on mount). */
export function useStoryTextReady(): boolean {
  return text.use() !== null;
}

/** React: the story an expedition tells, with its words; null while the text loads (starts fetching it on mount). */
export function useStory(e: Told | null): ExpeditionStory | null {
  const mod = text.use();
  return mod && e ? mod.withText(storyMetaFor(e)) : null;
}

// Warm the chunk once the app has settled, so a story or the keepsake shelf never waits on it (never in Little Sprouts:
// a child session fetches nothing for the adult app).
if (typeof window !== 'undefined') {
  const warm = () => {
    if (!littleSproutsActive(window.location.pathname)) void text.load();
  };
  const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
  if (typeof idle === 'function') idle(warm, { timeout: 4000 });
  else window.setTimeout(warm, 2500);
}

/**
 * A brief stand-in while the words load, so a story is never blank. The return card waits for the text before it
 * opens, so this is only a safety net.
 */
export function waitingStory(e: Told): ExpeditionStory {
  const panel = { emoji: '🎒', sticker: 'backpack', text: 'Unpacking the story…' } as const;
  return { ...storyMetaFor(e), title: '…', panels: [panel, panel, panel] };
}
