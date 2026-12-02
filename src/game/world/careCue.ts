/**
 * Care batch: the cue between the snack tray (features/care, lazy) and whoever shows the little meal — the 3D snack
 * prop (world/careProps.ts reads it when the eat clip's 'snack' event fires) and the 2D companion without WebGL
 * (app/SkyCompanion.tsx). Three.js-free and tiny, so the first load can carry it.
 */
import type { SnackId } from '@/game/rules/snacks';

export interface SnackCue {
  /** Bumps with every snack. */
  seq: number;
  snack: SnackId | null;
  /** One of the companion's favorites (a little heart burst), and found just now (the bigger moment). */
  favorite: boolean;
  found: boolean;
  /** Reduced motion or low stimulation: the snack fades in by the mouth, a small nod, no particles. */
  calm: boolean;
}

export const snackCue: SnackCue = { seq: 0, snack: null, favorite: false, found: false, calm: false };

/** Set the next snack (before the eat clip is triggered). */
export function cueSnack(next: Omit<SnackCue, 'seq'>): SnackCue {
  Object.assign(snackCue, next, { seq: snackCue.seq + 1 });
  return snackCue;
}
