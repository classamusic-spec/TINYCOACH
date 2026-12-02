/**
 * Watch mode (flavor pass, watch track): Home's interface fades away and the island plays by itself, like a desk toy.
 * Not saved: the app always opens with the interface showing.
 *
 * While `watching`, Home's HUD, care dock and Today sheet and the main nav hide the same way they hide for an
 * evolution (HomeScreen `hide`, AppShell), and one-time moments wait (`calmNow()` in features/home/moments/calm.ts).
 */
import { create } from 'zustand';

export const useWatch = create<{ watching: boolean }>(() => ({ watching: false }));

export const isWatching = (): boolean => useWatch.getState().watching;

export function setWatching(watching: boolean): void {
  if (useWatch.getState().watching !== watching) useWatch.setState({ watching });
}
