/**
 * The seasons' postcard words (arc batch), loaded like the story words (services/storyText.ts): rules/postcards.ts
 * keeps only the seasonal card ids in the first load; their titles and texts (rules/postcardsSeasonal.ts) ride in
 * their own chunk, fetched at idle soon after start and added to `postcardById` (`registerPostcards`).
 * - It never throws into React (lazyModule.ts: one retry; a later call tries again).
 * - A card earned in the first seconds after start, before the words land, still goes into the album at once (the
 *   deck needs only ids); the postcard card waits for its words (`whenPostcard`), and every screen that lists cards
 *   re-renders when they land (`useSeasonalPostcards`).
 */
import { lazyModule } from '@/design-system/stickers/lazyModule';
import { postcardById, postcardKnown, registerPostcards, type Postcard } from '@/game/rules/postcards';
import { littleSproutsActive } from '@/game/services/loopMetrics';

const words = lazyModule(() =>
  import('@/game/rules/postcardsSeasonal').then((m) => {
    registerPostcards(m.SEASONAL_POSTCARDS);
    return m;
  }),
);

/** Fetch the seasonal cards' words (once at a time). Resolves true once they're here, false if they couldn't load. */
export function seasonalPostcardsReady(): Promise<boolean> {
  return words.load().then((m) => m !== null);
}

/**
 * A card with its words: at once for the form and place sets, after the seasons' chunk has landed for theirs (fetched
 * now if it hasn't been). Resolves undefined only for an unknown id or a chunk that couldn't load.
 */
export function whenPostcard(id: string): Promise<Postcard | undefined> {
  if (postcardKnown(id)) return Promise.resolve(postcardById(id));
  return seasonalPostcardsReady().then(() => postcardById(id));
}

/** React: true once the seasonal cards' words are here (starts fetching them on mount); re-renders when they land. */
export function useSeasonalPostcards(): boolean {
  return words.use() !== null;
}

// Warm the chunk once the app has settled (never in a child session: it fetches nothing for the adult app).
if (typeof window !== 'undefined') {
  const warm = () => {
    if (!littleSproutsActive(window.location.pathname)) void words.load();
  };
  const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
  if (typeof idle === 'function') idle(warm, { timeout: 4000 });
  else window.setTimeout(warm, 2500);
}
