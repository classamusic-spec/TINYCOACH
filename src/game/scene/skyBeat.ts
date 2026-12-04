/**
 * The morning reveal's sky beat (b7 morning; the request is scene/morningBeat.ts): while it holds, Home's framing
 * tilts up and pulls back a little, and Mallow sits lower in the free band, so the sky above the island shows (a
 * rainbow, an aurora, shooting stars, the rain or the snow) with Mallow still in the frame. It is the director's
 * ordinary glide that carries the camera there and back (about a second each way).
 *
 * Never under reduced motion or Calm's low stimulation (the reveal is a still frame there), in a cinematic or in Watch
 * mode, and only on Home. No allocation per frame.
 */
import * as THREE from 'three';
import { skyBeatOn } from './morningBeat';

/** The look-down angle the beat settles at (degrees), how much it pulls back, and how much lower Mallow sits. */
export const SKY_BEAT = {
  pitch: { portrait: 16, wide: 10 },
  pull: 1.1,
  lens: { portrait: 0.16, wide: 0.12 },
  /** The lowest Mallow's middle may sit on screen (share of the height from the top). */
  lensMax: 0.8,
} as const;

export interface SkyBeatInput {
  view: string;
  reduced: boolean;
  lowStim?: boolean;
  cinematic: boolean;
  watching?: boolean;
  aspect: number;
}

export class SkyBeat {
  /** The beat is shaping the framing this frame. */
  active = false;

  /** Bend Home's framing (`offset`: aim → camera; `lens`: where the aim sits on screen) while a sky beat holds. */
  shape(i: SkyBeatInput, offset: THREE.Vector3, lens: { x: number; y: number }, now = Date.now()): void {
    this.active = i.view === 'home' && !i.reduced && !i.lowStim && !i.cinematic && !i.watching && skyBeatOn(now);
    if (!this.active) return;
    const portrait = i.aspect < 0.95;
    const len = offset.length();
    const flat = Math.hypot(offset.x, offset.z);
    if (len < 1e-6 || flat < 1e-6) return;
    const want = THREE.MathUtils.degToRad(portrait ? SKY_BEAT.pitch.portrait : SKY_BEAT.pitch.wide);
    const pitch = Math.min(Math.atan2(offset.y, flat), want);
    const L = len * SKY_BEAT.pull;
    const s = (Math.cos(pitch) * L) / flat;
    offset.set(offset.x * s, Math.sin(pitch) * L, offset.z * s);
    lens.y = Math.min(SKY_BEAT.lensMax, lens.y + (portrait ? SKY_BEAT.lens.portrait : SKY_BEAT.lens.wide));
  }
}
