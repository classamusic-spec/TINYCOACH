/**
 * The monthly time-lapse's shared state (batch b7, marks track): tiny, not saved, in the first load only because the
 * nav and the screens read whether it is open (they step aside, as they do for Watch mode). Everything else (the
 * layer, its timeline, the postcard) is a lazy chunk (TimelapseLayer.tsx, mounted by TimelapseHost.tsx); the 3D side
 * reads this each frame (game/scene/marksBridge.ts) and lays the island as it was on the day the replay has reached.
 */
import { create } from 'zustand';

export type TimelapseFrom = 'recap' | 'journal';

export interface TimelapseState {
  /** The layer is up (from the first veil until the last one has lifted): the nav and the screens step aside. */
  open: boolean;
  /** The month the island replays (YYYY-MM); null when the island shows every mark again. */
  month: string | null;
  from: TimelapseFrom | null;
  /** 'play' replays the month; 'postcard' shows how it ended at once and makes its postcard (from the journal). */
  mode: 'play' | 'postcard';
  /** The camera frames the whole island (true) or is given back to the screen (false). */
  framing: boolean;
  /** Bumped for each cut: the camera jumps (behind the veil) instead of gliding. */
  snap: number;
  /** The replay's clock: when it started (performance.now()) and its length (s). */
  playFrom: number | null;
  playS: number;
  /** A day held still (a day number: reduced motion's frames, the end, a postcard), or null. */
  hold: number | null;
  /** Published by the 3D side: the day the island shows now (YYYY-MM-DD), for the day counter. */
  shown: string | null;
  /** Published by the 3D side: the month's tiny steps (its marks), for the end card. */
  steps: number;
  /** The companion's name, for its line and the postcard's signature (handed in by whoever opened it). */
  pet: string;
}

const CLOSED: Omit<TimelapseState, 'snap'> = { open: false, month: null, from: null, mode: 'play', framing: false, playFrom: null, playS: 8, hold: null, shown: null, steps: 0, pet: 'Mallow' };

export const useTimelapse = create<TimelapseState>(() => ({ ...CLOSED, snap: 0 }));

/** Open the time-lapse for a month (the layer mounts and runs its timeline). Nothing if one is already open. */
export function startTimelapse(month: string, from: TimelapseFrom, mode: 'play' | 'postcard' = 'play', pet = 'Mallow'): void {
  if (useTimelapse.getState().open || !/^\d{4}-\d{2}$/.test(month)) return;
  useTimelapse.setState({ ...CLOSED, open: true, month, from, mode, pet: pet.trim() || 'Mallow' });
}

/** Everything back as it was (the layer calls this once its last veil has lifted, or if its chunk can't load). */
export function endTimelapse(): void {
  useTimelapse.setState({ ...CLOSED });
}

export const timelapseOpen = (): boolean => useTimelapse.getState().open;
