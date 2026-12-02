/**
 * "Show me on the island" — the camera side (plants; the request store and resolvers are in islandFocus.ts, which any
 * screen may import). When a page asks to see a thing (a habit's plant, explore's finds), Home's camera — or the
 * Island screen's — frames it, holds it for about FOCUS_HOLD seconds, then lets go and glides back.
 *
 * - The shot: from outside the island, looking in at the spot from its own side, swung toward the front so the island
 *   stands behind it; close enough that the thing and a little ground around it fill part of the free band the UI
 *   leaves (Home: between the HUD and the Today sheet or panel; the Island screen: above its sheet).
 * - It is the director's ordinary glide that carries the camera there and back; under reduced motion every framing
 *   snaps, so this is a cut. Home's follow (the companion) steps aside while it holds (`active`).
 * - Never during a cinematic, the first-run tour or Watch mode; leaving the screen it started on lets go. A request
 *   that can't be shown within STALE_MS (nothing there, another screen) is dropped, so nothing moves later by surprise.
 * - Letting go clears the request (`setIslandFocus(null)`), so asking again is a new request.
 *
 * No per-frame allocation: one shot vector pair and one screen-focus object are reused.
 */
import * as THREE from 'three';
import { groundHeight } from '@/game/world/island';
import { isWatching } from '@/features/watch/watchStore';
import { resolveFocus, setIslandFocus, useIslandFocus, type FocusTarget, type IslandFocus } from './islandFocus';

/** How long a framing holds before it lets go (seconds). */
export const FOCUS_HOLD = 6;
/** A request that couldn't be shown within this long (ms) is dropped. */
export const STALE_MS = 4000;
/** The shot looks down this much (radians, ≈ 29°). */
const ELEVATION = 0.5;
/** Small targets (a find): a steeper look down (≈ 52°), past the toadstool caps and the bench seat. */
const SMALL_ELEVATION = 0.9;

/** The free band the UI leaves (normalized 0..1, y from the top), as stageStore publishes it. */
export interface FocusBand {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface FocusFrameInput {
  view: string;
  portrait: boolean;
  band: FocusBand | null;
  /** The view's field of view (degrees). */
  fov: number;
}

/**
 * Pure: the camera's aim, offset and screen focus to show `t` (no three.js state beyond the output vectors). The aim
 * is a little above the ground at the spot; the offset points from it to the camera.
 */
export function focusShot(t: FocusTarget, o: FocusFrameInput, aim: THREE.Vector3, offset: THREE.Vector3, screen: { x: number; y: number }): void {
  const gy = t.y ?? groundHeight(t.x, t.z);
  aim.set(t.x, gy + t.r * 0.42, t.z);
  // outward from the island's centre, swung toward the front (+z) by up to ~36°, so the island stands behind it
  const d = Math.hypot(t.x, t.z);
  const out = d < 0.3 ? Math.PI / 2 : Math.atan2(t.z, t.x);
  let diff = Math.PI / 2 - out;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  const az = out + Math.max(-1.05, Math.min(1.05, diff)) * 0.6 + (t.turn ?? 0);
  // how much of the screen the free band offers, and where its middle is
  let fx: number;
  let fy: number;
  let bandH: number;
  if (o.view === 'home' && o.band) {
    fx = (o.band.left + o.band.right) / 2;
    fy = o.band.top + (o.band.bottom - o.band.top) * 0.55;
    bandH = Math.max(0.15, o.band.bottom - o.band.top);
  } else if (o.view === 'garden') {
    // the Island screen: phones show the world above the sheet (its top ~40% of the height), wide screens left of it
    fx = o.portrait ? 0.5 : 0.36;
    fy = o.portrait ? 0.21 : 0.48;
    bandH = o.portrait ? 0.38 : 0.84;
  } else {
    fx = o.portrait ? 0.5 : 0.4;
    fy = o.portrait ? 0.36 : 0.5;
    bandH = o.portrait ? 0.4 : 0.8;
  }
  // close enough to see it plainly, with a little of the island around it: its framing circle (2r: the thing, its
  // tag, some ground) fills about a quarter of the screen's height, never more than the band offers (a tall plant in
  // bloom stops at the far limit)
  const share = Math.min(o.portrait ? 0.24 : 0.28, bandH * 0.8);
  // (small things — a find, r 0.2 — may come closer than 3.2, never nearer than 2; a plant's frame is wider than that)
  const near = THREE.MathUtils.clamp(t.r * 6, 2, 3.2);
  const dist = THREE.MathUtils.clamp((2 * t.r) / (2 * share * Math.tan(THREE.MathUtils.degToRad(o.fov / 2))), near, 9);
  // (small things sit among stems, under a bench, by the rim stones: they're seen from higher up, looking down past
  // whatever stands beside them)
  const elev = t.elev ?? (t.r < 0.3 ? SMALL_ELEVATION : ELEVATION);
  offset.set(Math.cos(az) * Math.cos(elev), Math.sin(elev), Math.sin(az) * Math.cos(elev)).multiplyScalar(dist);
  screen.x = fx;
  screen.y = fy;
}

export class IslandFocusCamera {
  /** A framing is being held (Home's follow steps aside). */
  active = false;
  private n = -1;
  private req: IslandFocus | null = null;
  private askedAt = 0;
  private target: FocusTarget | null = null;
  private view = '';
  private held = 0;
  private readonly aim = new THREE.Vector3();
  private readonly offset = new THREE.Vector3();
  private readonly shot = { x: 0.5, y: 0.5 };
  private readonly out = { x: 0.5, y: 0.5 };

  /**
   * Once a frame from WorldDirector.updateCamera: while a framing holds, replaces the view's target, offset and screen
   * focus (mutated in place; returns the screen focus, a reused object). Otherwise hands the inputs back.
   */
  frame(dt: number, o: FocusFrameInput & { cinematic: boolean; tour: boolean }, target: THREE.Vector3, offset: THREE.Vector3, fx: number, fy: number): { x: number; y: number } {
    const st = useIslandFocus.getState();
    if (st.n !== this.n) {
      // a new request (or the page cleared it: let go)
      if (this.n >= 0 || st.focus) {
        this.req = st.focus;
        this.askedAt = st.at;
        this.target = null;
        this.active = false;
        this.held = 0;
      }
      this.n = st.n;
    }
    const can = (o.view === 'home' || o.view === 'garden') && !o.cinematic && !o.tour && !isWatching();
    if (this.req && !this.active) {
      if (Date.now() - this.askedAt > STALE_MS) this.letGo();
      else if (can) {
        this.target = resolveFocus(this.req);
        if (this.target) {
          this.active = true;
          this.held = 0;
          this.view = o.view;
        }
      }
    }
    if (this.active) {
      this.held += dt;
      if (!can || o.view !== this.view || this.held >= FOCUS_HOLD) this.letGo();
    }
    this.out.x = fx;
    this.out.y = fy;
    if (!this.active || !this.target) return this.out;
    focusShot(this.target, o, this.aim, this.offset, this.shot);
    target.copy(this.aim);
    offset.copy(this.offset);
    this.out.x = this.shot.x;
    this.out.y = this.shot.y;
    return this.out;
  }

  /** Let go: the camera glides back, and the request is cleared so asking again is new. */
  private letGo(): void {
    this.active = false;
    this.req = null;
    this.target = null;
    this.held = 0;
    if (useIslandFocus.getState().focus) setIslandFocus(null);
    this.n = useIslandFocus.getState().n;
  }

  /** The request being held, and what it frames (null when nothing holds); no copies, for per-frame readers. */
  get heldRequest(): IslandFocus | null {
    return this.active ? this.req : null;
  }
  get heldTarget(): FocusTarget | null {
    return this.active ? this.target : null;
  }

  /** QA / diagnostics. */
  info(): { active: boolean; request: IslandFocus | null; target: FocusTarget | null; held: number } {
    return { active: this.active, request: this.req ? { ...this.req } : null, target: this.target ? { ...this.target } : null, held: +this.held.toFixed(2) };
  }
}
