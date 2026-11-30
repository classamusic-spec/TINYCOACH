/**
 * Pure camera-fit math for the WorldDirector (unit tested): where the companion sits on screen, how far the camera
 * must be to keep a vertical span inside the free band the UI leaves, the onboarding dolly, and the pitch floor.
 * Screen positions are normalized 0..1 with y measured from the top (like `stageStore.band`).
 */

export interface Band {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** Onboarding dolly (zoom-out factor on the shot's offset) at progress 0 (intro) … 1 (hatch): one steady push in. */
export const ONBOARDING_ZOOM: readonly number[] = [2.1, 1.7, 1.5, 1.35, 0.95, 0.84];
/**
 * Wide screens end the push further out (art audit 2026-11-30: at 0.84 the desktop hatch close-up filled the foreground
 * with a huge, cut-off lantern and flat grass blades).
 */
export const ONBOARDING_ZOOM_WIDE: readonly number[] = [2.1, 1.7, 1.5, 1.35, 1.05, 1.0];

/** Piecewise-linear zoom factor for an onboarding progress (clamped to 0..1; knots evenly spaced). */
export function onboardingZoom(progress: number, knots: readonly number[] = ONBOARDING_ZOOM): number {
  const p = Math.min(1, Math.max(0, Number.isFinite(progress) ? progress : 0));
  const seg = knots.length - 1;
  const x = p * seg;
  const i = Math.min(seg - 1, Math.floor(x));
  const f = x - i;
  return knots[i]! + (knots[i + 1]! - knots[i]!) * f;
}

/** Camera distance at which a span of `height` world units fills `frac` of the view height (vertical fov). */
export function fitDistance(height: number, frac: number, fovDeg: number): number {
  return height / (2 * Math.max(1e-3, frac) * Math.tan((fovDeg * Math.PI) / 360));
}

/** Screen point at `at` (0 = top, 1 = bottom) of the band's height, centred across it. */
export function bandFocus(band: Band, at = 0.55): { x: number; y: number } {
  return { x: (band.left + band.right) / 2, y: band.top + (band.bottom - band.top) * at };
}

/**
 * Smallest camera distance that keeps a vertical span inside the band: the camera aims at `aimY` (world), which
 * lands on screen at `focusY`; the span runs from `bottomY` to `topY` (world) and must stay `margin` (screen
 * fraction) inside the band's top and bottom edges. Small-angle approximation (the span sits near the aim depth).
 */
export function minDistanceInBand(o: {
  band: Band;
  focusY: number;
  aimY: number;
  topY: number;
  bottomY: number;
  fovDeg: number;
  margin?: number;
}): number {
  const m = o.margin ?? 0.02;
  const above = Math.max(1e-4, o.focusY - o.band.top - m); // screen room above the aim point
  const below = Math.max(1e-4, o.band.bottom - m - o.focusY); // screen room below it
  const viewH = Math.max((o.topY - o.aimY) / above, (o.aimY - o.bottomY) / below, 0);
  return viewH / (2 * Math.tan((o.fovDeg * Math.PI) / 360));
}

/** Pitch (degrees, positive = looking down) of a camera placed at `offset` from its target. */
export function pitchDeg(offset: { x: number; y: number; z: number }): number {
  return (Math.atan2(offset.y, Math.hypot(offset.x, offset.z)) * 180) / Math.PI;
}

/**
 * Keep the camera looking down at least `minDeg` (rotates the offset up around the target, length kept), so the
 * island's underside never fills the frame. Returns the same object for chaining.
 */
export function clampPitch<T extends { x: number; y: number; z: number }>(offset: T, minDeg: number): T {
  const horiz = Math.hypot(offset.x, offset.z);
  const len = Math.hypot(horiz, offset.y);
  if (len < 1e-6 || pitchDeg(offset) >= minDeg) return offset;
  const a = (minDeg * Math.PI) / 180;
  const h = Math.cos(a) * len;
  const k = horiz > 1e-6 ? h / horiz : 0;
  offset.x *= k;
  offset.z = horiz > 1e-6 ? offset.z * k : h;
  offset.y = Math.sin(a) * len;
  return offset;
}

/** Tilt the camera `deg` further down around its target (rotates the offset up, length kept). */
export function tiltDown<T extends { x: number; y: number; z: number }>(offset: T, deg: number): T {
  return clampPitch(offset, pitchDeg(offset) + deg);
}

/**
 * Home camera follow (2026-11-30): the framing's anchor trails the strolling companion. While it walks, the anchor
 * only moves once the companion is more than `deadZone` (world units) away — small steps never pan — and then
 * keeps it near the edge of that zone; once it has stood still for `settleAfter` seconds the anchor settles back
 * toward it, slowly, stopping `settleSlack` short. Phones (portrait) follow closely: the view is ~2.7 units across.
 * Wide screens have room for it to stroll across the frame, so the camera pans less and never fully re-centres
 * (it would slide the island toward its rim). Pure (mutates and returns `anchor`), so the calm can be tested.
 */
export interface FollowTuning {
  deadZone: number;
  rate: number;
  settleAfter: number;
  settleRate: number;
  settleSlack: number;
}
export const FOLLOW: FollowTuning = { deadZone: 0.15, rate: 5, settleAfter: 0.8, settleRate: 0.9, settleSlack: 0 };
export const FOLLOW_WIDE: FollowTuning = { deadZone: 0.55, rate: 4, settleAfter: 0.8, settleRate: 0.7, settleSlack: 0.35 };

export function followStep<T extends { x: number; z: number }>(anchor: T, petX: number, petZ: number, idle: number, dt: number, o: FollowTuning = FOLLOW): T {
  const dx = petX - anchor.x;
  const dz = petZ - anchor.z;
  const d = Math.hypot(dx, dz);
  let k = 0;
  if (idle > o.settleAfter) {
    if (d > o.settleSlack) k = ((1 - Math.exp(-dt * o.settleRate)) * (d - o.settleSlack)) / d;
  } else if (d > o.deadZone) {
    k = ((1 - Math.exp(-dt * o.rate)) * (d - o.deadZone)) / d;
  }
  anchor.x += dx * k;
  anchor.z += dz * k;
  return anchor;
}
