/**
 * "Show me where" for a find (explore, flavor pass; shared contract 4): asks the island camera to frame the find's
 * spot (game/scene/islandFocus.ts; the plants track builds the camera, which holds the shot and lets go after about
 * 6 s), then clears the request a little after that, so the same find can be asked for again. A page that goes away
 * clears its own request (`releaseFindFocus`).
 */
import type { FindId } from '@/game/rules/finds';
import { setIslandFocus, useIslandFocus } from '@/game/scene/islandFocus';
import { isWatching } from '@/features/watch/watchStore';

/** How long a request stays up (the camera's own hold is about 6 s). */
export const FIND_FOCUS_MS = 7000;

let timer: number | null = null;

const ours = (id?: string) => {
  const f = useIslandFocus.getState().focus;
  return f?.kind === 'find' && (id === undefined || f.id === id);
};

/** Frame this find on the island. Never while Watch mode is on (the island is playing by itself). */
export function showFindOnIsland(id: FindId): boolean {
  if (isWatching()) return false;
  if (timer !== null) window.clearTimeout(timer);
  // (a fresh request even when the same find was asked for a moment ago)
  if (ours()) setIslandFocus(null);
  setIslandFocus({ kind: 'find', id });
  timer = window.setTimeout(() => {
    timer = null;
    if (ours(id)) setIslandFocus(null);
  }, FIND_FOCUS_MS);
  return true;
}

/** A page showing finds went away: its request (if it's still up) ends with it. */
export function releaseFindFocus(): void {
  if (timer !== null) window.clearTimeout(timer);
  timer = null;
  if (ours()) setIslandFocus(null);
}
