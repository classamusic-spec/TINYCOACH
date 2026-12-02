/**
 * "Show me on the island" (flavor pass): a card or a journal page asks the camera to frame one thing on the island,
 * on Home or on the Island screen. Not saved. No three.js here, so any screen can import it.
 *
 * - Pages call `setIslandFocus({ kind, id })`, and `setIslandFocus(null)` when they leave or are done.
 * - Each kind's owner says where its things stand by calling `registerFocusResolver` from its own world module:
 *   plants (`'plant'`, id = the habit's id) and finds (`'find'`, id = the find's id).
 * - The camera side (frame the resolved spot, hold, then let go) is built once, by the plants track. Until it exists,
 *   a request does nothing.
 */
import { create } from 'zustand';

export type FocusKind = 'plant' | 'find';

export interface IslandFocus {
  kind: FocusKind;
  id: string;
}

/** A spot on the island's ground (world units, the island's own frame) and how much ground around it to show. */
export interface FocusTarget {
  x: number;
  z: number;
  r: number;
}

/** `n` counts requests, so asking for the same thing again (after it was cleared) is still seen as new. */
export const useIslandFocus = create<{ focus: IslandFocus | null; n: number }>(() => ({ focus: null, n: 0 }));

export function setIslandFocus(focus: IslandFocus | null): void {
  const cur = useIslandFocus.getState().focus;
  if (cur?.kind === focus?.kind && cur?.id === focus?.id) return;
  useIslandFocus.setState((s) => ({ focus, n: s.n + 1 }));
}

const resolvers = new Map<FocusKind, (id: string) => FocusTarget | null>();

export function registerFocusResolver(kind: FocusKind, resolve: (id: string) => FocusTarget | null): void {
  resolvers.set(kind, resolve);
}

export function resolveFocus(focus: IslandFocus | null): FocusTarget | null {
  return focus ? (resolvers.get(focus.kind)?.(focus.id) ?? null) : null;
}
