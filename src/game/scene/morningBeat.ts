/**
 * The morning reveal's beat (b7 morning): what the reveal (features/home/moments/MorningReveal.tsx) asks of the world
 * while it shows, and for how long. No three.js here, so the moments chunk can set it; the director reads it
 * (scene/skyBeat.ts frames the sky; the companion plays its small reaction; the world shows the small change).
 *
 * - `sky`: the camera tilts up and pulls back a little so the sky shows (a rainbow, an aurora, shooting stars, rain…),
 *   Mallow still in the frame, lower down. Never under reduced motion or Calm's low stimulation (a still frame there).
 * - `react`: Mallow looks up (rain, a rainbow) or sits to watch the sky (shooting stars, an aurora).
 * - `detail`: a small natural change shown on the island for the day (dew on the grass, a new flower, footprints in
 *   the snow); the camera frames it through "Show me on the island" (islandFocus.ts, kind `spot`).
 * A beat ends by itself at `until` (Date.now()), or with `endMorningBeat()`. Nothing is saved.
 */
import { create } from 'zustand';

export type MorningReact = 'look-up' | 'stargaze' | null;
export type MorningDetail = 'dew' | 'flower' | 'prints';

export interface MorningBeatState {
  sky: boolean;
  react: MorningReact;
  /** The small change shown today (it stays for the day once revealed: `detailDay`). */
  detail: MorningDetail | null;
  detailDay: string | null;
  /** When the beat ends (Date.now()); 0: none. */
  until: number;
  /** Bumped by every new beat (the director plays each reaction once). */
  n: number;
}

export const useMorningBeat = create<MorningBeatState>(() => ({ sky: false, react: null, detail: null, detailDay: null, until: 0, n: 0 }));

/** Start a beat for `ms`. A detail stays on the island for `day` (dew lifts with the morning anyway). */
export function startMorningBeat(o: { sky?: boolean; react?: MorningReact; detail?: MorningDetail | null; day?: string; ms: number }): void {
  useMorningBeat.setState((s) => ({
    sky: !!o.sky,
    react: o.react ?? null,
    detail: o.detail ?? s.detail,
    detailDay: o.detail ? (o.day ?? null) : s.detailDay,
    until: Date.now() + Math.max(0, o.ms),
    n: s.n + 1,
  }));
}

/** End the beat now (the camera glides home; a detail stays for its day). */
export function endMorningBeat(): void {
  if (useMorningBeat.getState().until !== 0 || useMorningBeat.getState().sky) useMorningBeat.setState({ sky: false, until: 0 });
}

/** Is a beat on now? */
export function morningBeatOn(now = Date.now()): boolean {
  return useMorningBeat.getState().until > now;
}

/** Is the camera framing the sky for the reveal now? */
export function skyBeatOn(now = Date.now()): boolean {
  const s = useMorningBeat.getState();
  return s.sky && s.until > now;
}
