/**
 * b4 r3 (arc): where the Design studio shows Mallow. The studio's panel docks on the right of wide screens and rests at
 * the bottom of narrower ones; the studio publishes the free band the panel leaves (`stageStore.band`, like Home and
 * onboarding), and the camera frames the whole form inside it: the crown, room for a hop above it and the widest
 * leaves all stay in the band, so the panel never covers the face or the crown. Pure, so it can be tested.
 */

/** A screen band, 0..1, y from the top (as `stageStore.band`). */
export interface StudioBand {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** The framing's tuning (screen shares). */
export const STUDIO_FRAME = {
  /** Room above the resting form for a hop, a celebration or the evolution's swell (share of its height). */
  hop: 1.3,
  /** Space kept between the form (and its hop) and each edge of the band, as a share of the screen's height. */
  margin: 0.035,
  /** …and of the screen's width (the crown's widest leaves). */
  marginX: 0.03,
  /** The big view: the resting form at most this share of the screen's height (wide screens). */
  maxShare: 0.56,
  /** Portrait screens: at most this share (the island around it stays in view). */
  maxSharePortrait: 0.42,
} as const;

export interface StudioShot {
  /** Camera distance from the aim point (world units). */
  dist: number;
  /** The aim point's height above the companion's feet (world units): the middle of the form and its hop room. */
  aimY: number;
  /** Where the aim point lands on screen (0..1, y from the top): the band's middle. */
  fx: number;
  fy: number;
}

/**
 * The studio shot for a form `height` tall and `halfWidth` wide on each side (world units, as on screen), in a band,
 * for a camera with a vertical field of view `fovDeg` on a screen `aspect` wide (width / height). The form and its hop
 * room fit inside the band with a margin, never bigger than the big view's share of the screen. Small-angle
 * approximation (the camera looks nearly level at the form; the margin covers the rest). Writes into `out`.
 */
export function studioShot(
  o: { band: StudioBand; aspect: number; fovDeg: number; height: number; halfWidth: number },
  out: StudioShot = { dist: 0, aimY: 0, fx: 0.5, fy: 0.5 },
): StudioShot {
  const k = STUDIO_FRAME;
  const t = Math.tan((o.fovDeg * Math.PI) / 360);
  const aspect = Math.max(0.2, o.aspect);
  const span = o.height * k.hop;
  const roomH = Math.max(0.08, o.band.bottom - o.band.top - 2 * k.margin);
  const roomW = Math.max(0.08, o.band.right - o.band.left - 2 * k.marginX);
  const share = aspect < 0.95 ? k.maxSharePortrait : k.maxShare;
  // the closest the camera may come: the form and its hop fit the band's height, its widest leaves the band's width,
  // and the resting form is no bigger than the big view
  const byHeight = span / (2 * t * roomH);
  const byWidth = (2 * o.halfWidth) / (2 * t * aspect * roomW);
  const bySize = o.height / (2 * t * share);
  out.dist = Math.max(byHeight, byWidth, bySize);
  out.aimY = span / 2;
  out.fx = (o.band.left + o.band.right) / 2;
  out.fy = (o.band.top + o.band.bottom) / 2;
  return out;
}

/** Where a point `y` world units above the feet lands on screen (0..1, y from the top) for a shot, level camera. */
export function studioScreenY(shot: StudioShot, y: number, fovDeg: number): number {
  const t = Math.tan((fovDeg * Math.PI) / 360);
  return shot.fy - (y - shot.aimY) / (2 * shot.dist * t);
}

/** A point or direction in the world (three's Vector3 is one). */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** How fast a changed band is glided to (1/s): about half a second (Calm mode's low stimulation: about a second). */
const GLIDE_RATE = 6;
const GLIDE_RATE_CALM = 3;

/**
 * The studio's framing over time, for the director (no allocation per frame). `update` works the shot out again only
 * when the band, the screen's shape or the form changes, keeping the distance inside the orbit's zoom range; `place`
 * moves the orbit camera and its target in place: a new form (or a fresh visit) is placed at the shot's distance along
 * the studio's own angle, and a changed shot is glided to from the angle the person orbited to (reduced motion: at once).
 * Once there, the camera is the person's again (their zoom and turns are kept).
 */
export class StudioFit {
  readonly shot: StudioShot = { dist: 6, aimY: 0.7, fx: 0.5, fy: 0.5 };
  private readonly key = { top: -1, bottom: -1, left: -1, right: -1, aspect: -1, height: -1, halfWidth: -1 };
  private gliding = false;

  /** True when the shot changed. */
  update(band: StudioBand, aspect: number, fovDeg: number, height: number, halfWidth: number, minDist: number, maxDist: number): boolean {
    const k = this.key;
    if (k.top === band.top && k.bottom === band.bottom && k.left === band.left && k.right === band.right && k.aspect === aspect && k.height === height && k.halfWidth === halfWidth) return false;
    k.top = band.top;
    k.bottom = band.bottom;
    k.left = band.left;
    k.right = band.right;
    k.aspect = aspect;
    k.height = height;
    k.halfWidth = halfWidth;
    studioShot({ band, aspect, fovDeg, height, halfWidth }, this.shot);
    this.shot.dist = Math.min(maxDist, Math.max(minDist, this.shot.dist));
    this.gliding = true;
    return true;
  }

  /**
   * Moves `pos` (the camera) and `target` (the orbit's) toward the shot; `dir` is the studio's own angle (any length).
   * Returns true when it moved them (the orbit controls must then take the new place).
   */
  place(fresh: boolean, dt: number, reduced: boolean, pos: Vec3, target: Vec3, dir: readonly [number, number, number], calm = false): boolean {
    const s = this.shot;
    if (fresh) {
      this.gliding = false;
      const len = Math.hypot(dir[0], dir[1], dir[2]) || 1;
      target.x = 0;
      target.y = s.aimY;
      target.z = 0;
      pos.x = (dir[0] / len) * s.dist;
      pos.y = s.aimY + (dir[1] / len) * s.dist;
      pos.z = (dir[2] / len) * s.dist;
      return true;
    }
    if (!this.gliding) return false;
    const a = reduced ? 1 : 1 - Math.exp(-dt * (calm ? GLIDE_RATE_CALM : GLIDE_RATE));
    const ox = pos.x - target.x;
    const oy = pos.y - target.y;
    const oz = pos.z - target.z;
    const d = Math.hypot(ox, oy, oz) || 1;
    const next = d + (s.dist - d) * a;
    target.y += (s.aimY - target.y) * a;
    pos.x = target.x + (ox / d) * next;
    pos.y = target.y + (oy / d) * next;
    pos.z = target.z + (oz / d) * next;
    if (Math.abs(next - s.dist) < 0.01 && Math.abs(target.y - s.aimY) < 0.005) this.gliding = false;
    return true;
  }
}
