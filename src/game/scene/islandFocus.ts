/**
 * "Show me on the island" (flavor pass): a card or a journal page asks the camera to frame one thing on the island,
 * on Home or on the Island screen. Not saved. No three.js here, so any screen can import it.
 *
 * - Pages call `setIslandFocus({ kind, id })`, and `setIslandFocus(null)` when they leave or are done.
 * - Each kind's owner says where its things stand by calling `registerFocusResolver` from its own world module:
 *   plants (`'plant'`, id = the habit's id) and finds (`'find'`, id = the find's id).
 * - The camera side (scene/focusCamera.ts, plants): frames the resolved spot on Home or the Island screen, holds it
 *   for about 6 s, then lets go and clears the request (so asking again is new). A soft glide; a cut under reduced
 *   motion. Never during a cinematic, the first-run tour or Watch mode. A request that can't be shown within a few
 *   seconds (no such thing on the island, another screen) is dropped, so nothing moves later by surprise.
 */
import { create } from 'zustand';

// (b7 morning) `spot`: a place the morning reveal points at (the pond, the mailbox, the lawn's dew, a new flower,
// footprints in the snow, a visitor: `visitor:<id>`), resolved by scene/morningBridge.ts
export type FocusKind = 'plant' | 'find' | 'spot';

export interface IslandFocus {
  kind: FocusKind;
  id: string;
  /** (b7 morning) How long the framing holds (seconds; the default is the camera's FOCUS_HOLD). */
  hold?: number;
}

/** A spot on the island's ground (world units, the island's own frame) and how much ground around it to show. */
export interface FocusTarget {
  x: number;
  z: number;
  r: number;
  /** Its base height when that isn't the ground there (a find floating on the pond); the ground otherwise. */
  y?: number;
  /** A view of its own when the usual one is blocked (radians): `turn` swings the camera round it, `elev` sets the
   * look-down angle. */
  turn?: number;
  elev?: number;
}

/**
 * `n` counts requests, so asking for the same thing again (after it was cleared) is still seen as new; `at` is when
 * it was asked (Date.now()), so a request nobody could show soon is never acted on later.
 */
export const useIslandFocus = create<{ focus: IslandFocus | null; n: number; at: number }>(() => ({ focus: null, n: 0, at: 0 }));

export function setIslandFocus(focus: IslandFocus | null): void {
  const cur = useIslandFocus.getState().focus;
  if (cur?.kind === focus?.kind && cur?.id === focus?.id) return;
  useIslandFocus.setState((s) => ({ focus, n: s.n + 1, at: Date.now() }));
}

const resolvers = new Map<FocusKind, (id: string) => FocusTarget | null>();

export function registerFocusResolver(kind: FocusKind, resolve: (id: string) => FocusTarget | null): void {
  resolvers.set(kind, resolve);
}

export function resolveFocus(focus: IslandFocus | null): FocusTarget | null {
  return focus ? (resolvers.get(focus.kind)?.(focus.id) ?? null) : null;
}
