/**
 * Watch mode (flavor pass, watch track): Home's interface fades away and the island plays by itself, like a desk toy.
 * Not saved: the app always opens with the interface showing.
 *
 * While `watching`, Home's HUD, care dock and Today sheet and the main nav hide the same way they hide for an
 * evolution (HomeScreen `hide`, AppShell), and one-time moments wait (`calmNow()` in features/home/moments/calm.ts).
 * The Watch layer (WatchLayer.tsx, a lazy chunk) owns everything else: leaving, the camera's drift, Mallow's
 * pottering, its rare lines.
 */
import { create } from 'zustand';

/** The Watch button's id: focus comes back to it when Watch mode ends. */
export const WATCH_BUTTON_ID = 'tc-watch-button';
/** QA (`setState('watchLine=now')`): Watch mode says its next line now. */
export const WATCH_LINE_EVENT = 'tc:watch-line';

/** What the companion is up to while watched (the 3D world publishes it; Watch's lines follow it). */
export type WatchDoing = 'nap' | 'pond' | 'snail' | 'sky' | 'sit' | 'walk' | null;

export const useWatch = create<{ watching: boolean; doing: WatchDoing }>(() => ({ watching: false, doing: null }));

export const isWatching = (): boolean => useWatch.getState().watching;

export function setWatching(watching: boolean): void {
  if (useWatch.getState().watching !== watching) useWatch.setState({ watching });
}

/** The 3D world: what the companion is doing now (only while watching; null otherwise). */
export function setWatchDoing(doing: WatchDoing): void {
  if (useWatch.getState().doing !== doing) useWatch.setState({ doing });
}
