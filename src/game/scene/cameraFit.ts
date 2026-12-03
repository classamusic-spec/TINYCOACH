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

/**
 * b4/home (retention 4, "give the island room on phones"): the phone Home framing (portrait). The island is the hero:
 * the companion stands about `petWidth` of the screen's width tall (so a phone of any height sees about as much of the
 * island across, and as many draw calls), never more than `petBand` of the free band nor `petMax` of the screen's
 * height (a tablet held upright) (it used to fill 46% of a much
 * shorter band and hid the place); its middle stands `at` of the way down the band, and the place's landmark (the
 * cottage, the greenhouse, the crystal cluster or the gem shrine: every place has it on the same spot) comes into view
 * with it. To bring the landmark in, the framing first moves the companion left of centre (no further than `fxMin`),
 * then turns the camera a little to the left around it (no more than `yawMax` degrees), then steps back (no more than
 * `pullBack`). Deterministic for a given layout, so the framing never wanders; the director follows the companion on
 * top of it. (b4 r2: it looks 28° down, 6° more than in round 1, with the companion's middle halfway down the band, so
 * the island and its trees fill the band's top instead of flat sky: sky 24–29% → 13–17% of the band by day at 390×844)
 */
export const PHONE_HOME = { petWidth: 0.42, petBand: 0.42, petMax: 0.22, at: 0.5, landmarkX: 0.85, fxMin: 0.42, yawMax: 16, pullBack: 1.1, pitch: 28 } as const;

/**
 * b4 r2 (home): the phone Home shot while a card rests under the band (`band.card`): Mallow alone, centred and bigger
 * (about two thirds of the band's height), its middle a little below the band's middle; no landmark to keep in view.
 */
export const PHONE_CARD = { petWidth: 0.5, petBand: 0.64, petMax: 0.3, at: 0.55, landmarkX: 10, fxMin: 0.5, yawMax: 0, pullBack: 1 } as const;

/** The phone Home shot's direction before any turn: a little steeper than the wide shot, so the island fills more of a tall screen. */
export function phoneHomeDir(pitchDeg: number = PHONE_HOME.pitch): { x: number; y: number; z: number } {
  const p = (pitchDeg * Math.PI) / 180;
  return { x: 0, y: Math.sin(p), z: Math.cos(p) };
}

export interface PhoneHomeInput {
  band: Band;
  /** Viewport width / height. */
  aspect: number;
  fovDeg: number;
  /** The companion's framed height (world units). */
  petH: number;
  /** The aim point's height above the companion's feet (world units). */
  aimY: number;
  /** The shot's offset direction before any turn (any length; its pitch is kept). */
  dir: { x: number; y: number; z: number };
  /** The landmark's middle, relative to the companion's spot (world units). */
  landmark: { x: number; y: number; z: number };
}

export interface PhoneHomeShot {
  /** Camera distance from the aim point. */
  dist: number;
  /** Turn about the vertical axis (degrees; negative = the camera moves to the companion's right, our left). */
  yawDeg: number;
  /** Where the aim point lands on screen (0..1, y from the top). */
  fx: number;
  fy: number;
}

/**
 * Where a world point lands on screen (0..1, y from the top) for a camera `dist` from an aim point at `aimY` above the
 * origin, along `dir` turned by `yawDeg`, with the aim point lens-shifted to (fx, fy) — the director's projection
 * (WorldDirector.applyLensShift) in closed form.
 */
export function phoneProject(
  p: { x: number; y: number; z: number },
  o: { dist: number; yawDeg: number; fx: number; fy: number; aimY: number; aspect: number; fovDeg: number; dir: { x: number; y: number; z: number } },
): { x: number; y: number; depth: number } {
  const a = (o.yawDeg * Math.PI) / 180;
  const len = Math.hypot(o.dir.x, o.dir.y, o.dir.z) || 1;
  const hx = o.dir.x / len;
  const hz = o.dir.z / len;
  // the direction turned about y
  const ux = hx * Math.cos(a) + hz * Math.sin(a);
  const uz = -hx * Math.sin(a) + hz * Math.cos(a);
  const uy = o.dir.y / len;
  const cx = ux * o.dist;
  const cy = o.aimY + uy * o.dist;
  const cz = uz * o.dist;
  // forward (camera → aim), right (horizontal), up
  const fx = -ux;
  const fy = -uy;
  const fz = -uz;
  const rl = Math.hypot(fz, fx) || 1;
  const rx = -fz / rl;
  const rz = fx / rl;
  const upx = -fy * rz;
  const upy = rz * fx - rx * fz;
  const upz = fy * rx;
  const vx = p.x - cx;
  const vy = p.y - cy;
  const vz = p.z - cz;
  const depth = Math.max(1e-4, vx * fx + vy * fy + vz * fz);
  const t = Math.tan((o.fovDeg * Math.PI) / 360);
  const nx = (vx * rx + vz * rz) / (depth * t * o.aspect) + (2 * o.fx - 1);
  const ny = (vx * upx + vy * upy + vz * upz) / (depth * t) + (1 - 2 * o.fy);
  return { x: (nx + 1) / 2, y: (1 - ny) / 2, depth };
}

export function phoneHomeShot(
  o: PhoneHomeInput,
  k: { petWidth: number; petBand: number; petMax: number; at: number; landmarkX: number; fxMin: number; yawMax: number; pullBack: number } = PHONE_HOME,
): PhoneHomeShot {
  const bandH = Math.max(0.05, o.band.bottom - o.band.top);
  const fy = o.band.top + bandH * k.at;
  const t = Math.tan((o.fovDeg * Math.PI) / 360);
  // the companion's share of the view's height (a wide portrait screen, a tablet, keeps it at `petMax`)
  const frac = Math.max(0.06, Math.min(k.petWidth * o.aspect, k.petBand * bandH, k.petMax));
  const base = o.petH / (2 * frac * t);
  const centre = (o.band.left + o.band.right) / 2;
  const at = (dist: number, yawDeg: number, fx: number) => phoneProject(o.landmark, { dist, yawDeg, fx, fy, aimY: o.aimY, aspect: o.aspect, fovDeg: o.fovDeg, dir: o.dir }).x;
  // the companion's spot on screen that puts the landmark at `landmarkX` (the shift moves both alike), within bounds
  const fxFor = (dist: number, yawDeg: number) => Math.min(centre, Math.max(k.fxMin, k.landmarkX - (at(dist, yawDeg, 0.5) - 0.5)));
  let dist = base;
  let yawDeg = 0;
  let fx = fxFor(dist, 0);
  for (let turn = 1; turn <= k.yawMax && at(dist, yawDeg, fx) > k.landmarkX + 1e-4; turn += 1) {
    yawDeg = -turn;
    fx = fxFor(dist, yawDeg);
  }
  for (let s = 1.025; s <= k.pullBack + 1e-9 && at(dist, yawDeg, fx) > k.landmarkX + 1e-4; s += 0.025) {
    dist = base * s;
    fx = fxFor(dist, yawDeg);
  }
  return { dist, yawDeg, fx, fy };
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
