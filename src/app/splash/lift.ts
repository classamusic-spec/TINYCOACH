/**
 * When the splash lifts (D-060, unchanged by splash v3), and the honest load progress it shows meanwhile.
 *
 * It lifts when the routed screen really exists and, on 3D screens, the world has drawn (or can't run: D-075), but
 * never before a short minimum (first run 1400 ms so the lockup can land, returning people 350 ms; reduced motion
 * 700 / 200 ms). A slow world still lifts at SOFT_MAX_MS once the screen exists; HARD_MAX_MS is the last resort.
 */
export const FIRST_RUN_MIN_MS = 1400;
export const RETURNING_MIN_MS = 350;
export const SOFT_MAX_MS = 4500;
export const HARD_MAX_MS = 12000;
/** "Growing your garden…" only appears if we're still waiting this long. */
export const WAITING_HINT_MS = 2200;

/** How long the hand-off plays after the lift: the full reveal, returning people's short one, reduced motion's crossfade. */
export const EXIT_MS = { full: 820, quick: 480, calm: 220 } as const;

export function minShowMs(returning: boolean, reduce: boolean): number {
  return returning ? (reduce ? 200 : RETURNING_MIN_MS) : reduce ? 700 : FIRST_RUN_MIN_MS;
}

export interface LiftSignals {
  /** ms since the splash mounted */
  elapsed: number;
  /** the routed screen exists (seen on two ticks in a row) */
  mounted: boolean;
  /** the world has drawn a frame, can't run, or this screen has none */
  worldDone: boolean;
  returning: boolean;
  reduce: boolean;
}

export function liftDue({ elapsed, mounted, worldDone, returning, reduce }: LiftSignals): boolean {
  return (elapsed >= minShowMs(returning, reduce) && mounted && worldDone) || (elapsed >= SOFT_MAX_MS && mounted) || elapsed >= HARD_MAX_MS;
}

/**
 * The dewdrop's level, 0..3, from the same real signals the lift waits for: 0 = only the boot sky (no script yet),
 * 1 = the app's code is running, 2 = the screen exists, 3 = the world has drawn too (or the screen needs none).
 */
export function loadLevel(booted: boolean, mounted: boolean, worldDone: boolean): 0 | 1 | 2 | 3 {
  if (!booted) return 0;
  if (!mounted) return 1;
  return worldDone ? 3 : 2;
}
