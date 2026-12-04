/**
 * The tuck-in quilt (b6 care; the review: "tuck-in has no prop"). While Mallow sleeps on the island (tucked in, its
 * bedtime, a Watch-mode nap) a little patchwork quilt is pulled up to its chin, and taken away when it wakes.
 *
 * - **Kit look:** one merged, vertex-coloured mesh with its ink baked in as an inside-out hull (careProps.ts's kit and
 *   material): puffy lavender and rose patches, a scalloped cream cuff (a row of petals) under the chin and a small
 *   yellow moon on the front. One draw while shown (no shadow pass: Mallow's own shadow covers it), none otherwise;
 *   about 2,360 triangles with the hull (2,356 at first; measured then: the heaviest phone state tucked in, in Watch,
 *   295.3k of 300k).
 * - **A clean line** (the owner, on its jagged outline): the cloth's ink is pushed straight out from the quilt's middle
 *   (along the normals it stretched into spikes where they turn fast), the cuff's eight petals are each drawn the same
 *   way, and the row under the cuff tucks in under its roll, so the line under the cuff runs whole.
 * - **The moon** (the owner: "clean up the blanket moon"; it was an extruded card with a hull for ink, which floated
 *   over the puff and dipped into it, so its ink came out thick, thin and broken, and its outline crossed itself at the
 *   upper tip): the Tuck-in button's moon, lying on the cloth itself (it follows the puff, a touch padded in its middle)
 *   inside the middle row's front patch, with an even ink line round it that rounds its tips. On a short quilt (the
 *   Sprout's) a moon inside the patch would be too small to read, so it reaches over the seams onto a band of the front
 *   column whose seams' dips are filled (`moonPlace`).
 * - **It fits each form:** the quilt is made from the form itself (`fitQuilt`): its top sits under the face's lowest
 *   point (the mouth's dip or the blush), and every row stands clear of the body, the arms at rest and anything else
 *   below that height, by the form's ink plus a gap; the cloth hangs straight down from the widest part above (no
 *   cloth clings to a waist) and flares a little on the grass. It is a child of the body, so it breathes and leans
 *   with the sleeping pose. Made ahead for each form (1.5 s into a calm moment after the form appears; a few ms, its
 *   ink drawn straight from the grids) and drawn once with no colour or depth so its buffers are on the GPU, or made at
 *   the first tuck-in if that comes sooner; kept until the form changes. (Made at the tuck-in itself, and uploaded at
 *   its first draw, it cost a 40–60 ms frame at 4× CPU; made ahead, none was measured.)
 * - **In and out:** it is pulled up from the grass (0.75 s, a soft overshoot); on waking it slumps back down and is
 *   gone in 0.45 s (a few petals puff up), before the wake clip's stretch lifts the arms. Reduced motion: it fades in
 *   (0.4 s) and out (0.3 s) where it rests, without moving. On load (Mallow already asleep) it is simply there.
 * Diagnostics: `info()` (WorldCanvas `__THREE_GAME_DIAGNOSTICS__.quilt`). No per-frame allocation.
 */
import * as THREE from 'three';
import type { PetRig } from '@/game/pet/PetRig';
import type { VfxSystem } from '@/game/vfx/VfxSystem';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { INK, propMaterial } from './careProps';

/** Seconds it takes to pull the quilt up, and to take it away (reduced motion: the fades). */
export const QUILT_IN = 0.75;
export const QUILT_OUT = 0.45;
export const QUILT_FADE_IN = 0.4;
export const QUILT_FADE_OUT = 0.3;
/** Seconds of calm after a form appears before its quilt is made ahead of the first tuck-in. */
export const QUILT_AHEAD = 1.5;
/** Space left under the face's lowest point (local units, before the stage scale). */
export const QUILT_FACE_GAP = 0.035;
/** The gap between the quilt's inside and anything of the form, beyond the form's own ink. */
export const QUILT_GAP = 0.03;
/** The quilt's own ink (local units, at a form of size 1): about Mallow's line seen beside it. */
export const QUILT_INK = 0.02;
/** Patches round the quilt and up it. */
const PATCHES_AROUND = 8;
const PATCHES_UP = 3;
/** Grid: segments round, rows up (per patch), segments round the cuff (six to each of its eight petals). */
const SEG = PATCHES_AROUND * 4;
/** Where the grid starts round (a seam, at the back): the front (+z) is the middle of a patch, where the moon sits. */
const A0 = Math.PI - Math.PI / PATCHES_AROUND;
const ROWS_PER_PATCH = 3;
const CUFF_SEG = 48;
const CUFF_TUBE = 5;
const PATCH_A = new THREE.Color('#ab9df2');
const PATCH_B = new THREE.Color('#f5b4cb');
const CUFF = new THREE.Color('#fff4e2');
const CUFF_SHADE = new THREE.Color('#f3d2dc');
/** How far each patch puffs out between its seams, and the soft folds toward the grass (at a form of size 1). */
const PUFF = 0.03;
const FOLD = 0.045;
/** How much of the puff eases off under the cuff, and over which part of the quilt's height (0 on the grass, 1 at the
 * top): the row just under the cuff keeps a third of it, so its roll stands out past the cloth there. */
const TUCK = 0.8;
const TUCK_FROM = 0.72;
const TUCK_TO = 0.95;
/**
 * The moon on the front patch: the Tuck-in button's moon (lucide's: a circle of 9 with a hollow of 6 whose centre sits
 * 5√2 up and to the right), so its tips point up and right. The hollow's radius and its centre's distance, against the
 * moon's radius; the direction it opens.
 */
const MOON_HOLLOW = 6 / 9;
const MOON_SHIFT = (5 * Math.SQRT2) / 9;
const MOON_OPEN = Math.PI / 4;
/** Its radius at most (at a form of size 1), and at most this share of its patch's height (less its ink): it sits
 * inside the patch, clear of the seams where the cloth dips. On a short quilt (the Sprout's) that would be too small to
 * read, so it is never under MOON_MIN: it reaches over the seams then, onto a padded band (`moonPlace`). */
const MOON_R = 0.085;
const MOON_FIT = 0.44;
const MOON_MIN = 0.052;
/** The patch the moon sits in round the quilt (the one the front, angle 0, is the middle of). */
const FRONT = ((Math.floor(((0 - A0) / (Math.PI * 2)) * PATCHES_AROUND) % PATCHES_AROUND) + PATCHES_AROUND) % PATCHES_AROUND;
/** Its ink's width, and how far the ink tucks in under its edge (at a form of size 1). */
const MOON_INK = 0.0085;
const MOON_TUCK = 0.004;
/** How far its ink, its edge and (more) its middle stand off the cloth, at a form of size 1; the middle's padding
 * against the moon's radius. */
const MOON_INK_LIFT = 0.002;
const MOON_LIFT = 0.0035;
const MOON_PAD = 0.09;
/** Segments along the crescent (tip to tip), across it, and round each tip's ink. */
const MOON_ALONG = 24;
const MOON_ACROSS = 3;
const MOON_TIP = 6;
const MOON = new THREE.Color('#ffe07a');

export type QuiltState = 'off' | 'in' | 'on' | 'out';

/** How a form wears the quilt (local units of its body group, origin at the feet). */
export interface QuiltFit {
  /** The shell's top (the cuff's middle) and the cuff tube's radius. */
  top: number;
  cuff: number;
  /** The shell's radius at each row, bottom (on the grass) to top. */
  rows: { y: number; r: number }[];
  /** The least radius each row needs (anything of the form there, plus its ink and the gap). */
  need: number[];
  /** The form's widest ink (uThickness) and the gap used. */
  ink: number;
  /** How big the form is (its widest body radius / 0.5): sizes the puff, the cuff and the ink. */
  size: number;
}

const tmpV = new THREE.Vector3();
const tmpM = new THREE.Matrix4();
const tmpInv = new THREE.Matrix4();
const tmpE = new THREE.Euler();
const tmpQ = new THREE.Quaternion();

/** Every vertex (x, y, z in the body group's frame) of the form's parts below `maxY`, the arms at rest. */
function formPoints(pet: PetRig, maxY: number, visit: (x: number, y: number, z: number) => void): void {
  const bg = pet.bodyGroup;
  bg.updateWorldMatrix(true, true);
  tmpInv.copy(bg.matrixWorld).invert();
  const rest = pet.armRestAngle;
  bg.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.geometry || /-ink$/.test(m.name) || m.name === 'care-quilt') return;
    // the face's stickers sit on the skin above the quilt's top; the arms are taken at rest (the pose asleep)
    let face = false;
    for (let p: THREE.Object3D | null = m; p && p !== bg; p = p.parent) if (p === pet.faceGroup) face = true;
    if (face) return;
    const arm = m.name === 'armL' || m.name === 'armR';
    if (arm && m.parent) {
      // the arm pivot at rest: no forward swing, out by the rest angle (left −, right +; PetRig's apply transforms)
      const side = m.name === 'armL' ? -1 : 1;
      tmpE.set(0, 0, side * rest);
      tmpQ.setFromEuler(tmpE);
      tmpM.compose(m.parent.position, tmpQ, m.parent.scale).multiply(m.matrix);
    } else {
      tmpM.multiplyMatrices(tmpInv, m.matrixWorld);
    }
    const pos = m.geometry.getAttribute('position');
    if (!pos) return;
    for (let i = 0; i < pos.count; i += 1) {
      tmpV.fromBufferAttribute(pos, i).applyMatrix4(tmpM);
      if (tmpV.y <= maxY) visit(tmpV.x, tmpV.y, tmpV.z);
    }
  });
}

/** The widest ink the form's body or arms wear (the outline material's push, local units). */
function formInk(pet: PetRig): number {
  let ink = pet.inkWeight;
  pet.bodyGroup.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !/^(body|armL|armR)-ink$/.test(m.name)) return;
    const u = (m.material as THREE.ShaderMaterial).uniforms?.uThickness?.value;
    if (typeof u === 'number' && Number.isFinite(u)) ink = Math.max(ink, u);
  });
  return ink;
}

/**
 * How this form wears the quilt: its top under the face, each row clear of everything of the form at that height
 * (and a little above or below it), hanging straight down from the widest part above, a little flare on the grass.
 */
export function fitQuilt(pet: PetRig, rowsPerPatch = ROWS_PER_PATCH): QuiltFit {
  let maxR = 0;
  for (let y = 0; y <= pet.body.height; y += pet.body.height / 60) maxR = Math.max(maxR, pet.body.radiusAt(y));
  const size = Math.max(0.6, maxR / 0.5);
  const cuff = 0.042 * size;
  const ink = formInk(pet);
  const gap = ink + QUILT_GAP;
  // the cuff's top stays under the face's lowest point
  const top = pet.faceBottom - QUILT_FACE_GAP - cuff * 0.75;
  const n = PATCHES_UP * rowsPerPatch;
  const y0 = 0.012;
  const ys = Array.from({ length: n + 1 }, (_, j) => y0 + ((top - y0) * j) / n);
  const band = ((top - y0) / n) * 0.75;
  const need = ys.map(() => 0);
  // the top row answers for the cuff too (it reaches a tube's width above and below the shell's top)
  const reach = top + cuff * 1.1;
  formPoints(pet, reach, (x, y, z) => {
    const r = Math.hypot(x, z);
    for (let j = 0; j <= n; j += 1) {
      const lo = ys[j]! - band - (j === n ? cuff * 1.1 : 0);
      const hi = ys[j]! + band + (j === n ? cuff * 1.1 : 0);
      if (y >= lo && y <= hi && r > need[j]!) need[j] = r;
    }
  });
  for (let j = 0; j <= n; j += 1) need[j] = need[j]! + gap;
  // the cloth hangs from the widest part above it, falling a little wider toward the grass (a bell, not a drum)
  const rows = ys.map((y, j) => {
    let r = need[j]!;
    for (let k = j; k <= n; k += 1) r = Math.max(r, need[k]!);
    return { y, r: r * (1 + 0.08 * Math.pow(1 - j / n, 1.3)) };
  });
  rows[0]!.r *= 1.12;
  if (rows[1]) rows[1].r *= 1.04;
  return { top, cuff, rows, need, ink, size };
}

/** The shell's radius at height y (between the fitted rows). */
function radiusOn(fit: QuiltFit, y: number): number {
  const rows = fit.rows;
  if (y <= rows[0]!.y) return rows[0]!.r;
  for (let j = 1; j < rows.length; j += 1) {
    const a = rows[j - 1]!;
    const b = rows[j]!;
    if (y <= b.y) return a.r + ((b.r - a.r) * (y - a.y)) / (b.y - a.y);
  }
  return rows[rows.length - 1]!.r;
}

/** Under a moon bigger than its patch: the band of the front column it lies across (heights), and the puff there. */
export interface MoonPad {
  lo: number;
  hi: number;
  level: number;
}

/**
 * How far the cloth stands out from the fitted radius at angle `a`: the middle of each patch puffs out between its
 * seams (`fu`, `fv`: where in its patch, 0..1; seams stay at the fitted radius, so the bottom row lies on the grass), and
 * the cloth falls in a few soft folds toward the grass (`h`: 0 on the grass, 1 at the top; outward only, never closer to
 * the body than the fit). Under the cuff the puff eases off (TUCK), so the cloth tucks in under its roll. `padded` (in
 * the moon's band): the puff stays at `level` up the band, its seams' dips filled.
 */
function clothOut(fit: QuiltFit, a: number, fu: number, fv: number, h: number, padded = false, level = 1): number {
  const tuck = 1 - TUCK * THREE.MathUtils.smoothstep(h, TUCK_FROM, TUCK_TO);
  const up = padded ? level : Math.sin(Math.PI * Math.min(1, fv)) * tuck;
  const p = PUFF * fit.size * Math.sin(Math.PI * fu) * up;
  const f = FOLD * fit.size * (0.5 + 0.5 * Math.sin(a * 5 + 0.9)) * Math.pow(1 - h, 1.6);
  return p + f;
}

/** Whether a point of patch column `column` at height `y` is in the moon's padded band. */
const inPad = (pad: MoonPad | null, column: number, y: number) =>
  !!pad && ((column % PATCHES_AROUND) + PATCHES_AROUND) % PATCHES_AROUND === FRONT && y >= pad.lo - 1e-9 && y <= pad.hi + 1e-9;

/** The cloth's radius at angle `a` (front = 0) and height `y`: the smooth surface the shell's grid samples. */
function clothRadius(fit: QuiltFit, a: number, y: number, pad: MoonPad | null = null): number {
  const y0 = fit.rows[0]!.y;
  const h = THREE.MathUtils.clamp((y - y0) / Math.max(1e-6, fit.top - y0), 0, 1);
  const v = h * PATCHES_UP;
  const u = ((a - A0) / (Math.PI * 2)) * PATCHES_AROUND;
  const fv = v - Math.floor(Math.min(v, PATCHES_UP - 1e-6));
  return radiusOn(fit, y) + clothOut(fit, a, u - Math.floor(u), fv, h, inPad(pad, Math.floor(u), y), pad?.level);
}

/**
 * The moon's crescent in its own plane (x right, y up, in units of its radius; its centre at the origin): the outer arc
 * and the hollow's arc, each from the upper tip round the far side to the right-hand tip in `along` steps (the two arcs
 * share their ends, the tips), and the hollow's centre. A closed outline that never crosses itself: outer arc out, the
 * hollow's arc back.
 */
export function moonArcs(along = MOON_ALONG): { outer: THREE.Vector2[]; inner: THREE.Vector2[]; hollow: THREE.Vector2 } {
  const d = MOON_SHIFT;
  const k = MOON_HOLLOW;
  // the tips: where the two circles cross (opening along +x first, turned to MOON_OPEN after)
  const x0 = (d * d + 1 - k * k) / (2 * d);
  const y1 = Math.sqrt(1 - x0 * x0);
  const outerFrom = Math.atan2(y1, x0);
  const innerFrom = Math.atan2(y1, x0 - d);
  const c = Math.cos(MOON_OPEN);
  const s = Math.sin(MOON_OPEN);
  const turn = (x: number, y: number) => new THREE.Vector2(x * c - y * s, x * s + y * c);
  const outer: THREE.Vector2[] = [];
  const inner: THREE.Vector2[] = [];
  for (let i = 0; i <= along; i += 1) {
    const t = i / along;
    const a = outerFrom + t * (Math.PI * 2 - 2 * outerFrom);
    const b = innerFrom + t * (Math.PI * 2 - 2 * innerFrom);
    outer.push(turn(Math.cos(a), Math.sin(a)));
    inner.push(i === 0 || i === along ? outer[i]!.clone() : turn(d + k * Math.cos(b), k * Math.sin(b)));
  }
  return { outer, inner, hollow: turn(d, 0) };
}

/**
 * Where the moon sits on a fit: its radius, its middle's height (the middle row's front patch) and the cloth's radius
 * there. It sits inside its patch, clear of the seams, unless that would be too small (a short quilt): then it reaches
 * over the seams above and below, and `pad` is the band of the front column it lies across, from the grid row under its
 * patch to the one over it, where the cloth keeps the puff those rows have and its seams' dips are filled, so the moon
 * lies flat across them (the grid's own rows there already sit at that puff, so the shell meets it at every vertex).
 */
export function moonPlace(fit: QuiltFit): { r: number; y: number; cloth: number; pad: MoonPad | null } {
  const y0 = fit.rows[0]!.y;
  const patch = (fit.top - y0) / PATCHES_UP;
  const line = MOON_INK * fit.size;
  const inside = MOON_FIT * patch - line;
  const rowsPer = (fit.rows.length - 1) / PATCHES_UP;
  // (the band is a grid row past each seam; the moon and its ink stay a little inside it)
  const band = patch * (0.5 + 1 / rowsPer);
  const r = Math.max(0.01, Math.min(MOON_R * fit.size, Math.max(inside, MOON_MIN * fit.size), band - line - 0.006 * fit.size));
  const y = y0 + patch * 1.5;
  const pad = r > inside + 1e-9 ? { lo: y - band, hi: y + band, level: Math.sin(Math.PI / rowsPer) } : null;
  return { r, y, cloth: clothRadius(fit, 0, y, pad), pad };
}

/**
 * The moon, lying on the front patch's cloth (it follows the puff, a touch padded in its middle), and its ink: an even
 * line round it that rounds each tip (the Tuck-in button's moon has round tips), lying on the cloth and tucked a little
 * under the moon's edge. Non-indexed, position + normal + colour, wound to face out.
 */
function buildMoon(fit: QuiltFit, place = moonPlace(fit)): { moon: THREE.BufferGeometry; ink: THREE.BufferGeometry } {
  const { r: R, y: yC, cloth, pad } = place;
  const { outer, inner, hollow } = moonArcs();
  const T = MOON_ALONG;
  const S = MOON_ACROSS;
  /** A point of the moon's plane (units of R) on the cloth, `lift` out from it: x round the quilt, y up it. */
  const toCloth = (pts: [number, number, number][]) => {
    const out = new Float32Array(pts.length * 3);
    pts.forEach(([x, y, lift], i) => {
      const a = (x * R) / cloth;
      const h = yC + y * R;
      const r = clothRadius(fit, a, h, pad) + lift;
      out.set([Math.sin(a) * r, h, Math.cos(a) * r], i * 3);
    });
    return out;
  };
  /** Triangles wound to face out (counter-clockwise in the moon's plane is counter-clockwise seen from outside). */
  const wind = (pts: [number, number, number][], idx: number[], p: number, q: number, r: number) => {
    const [px, py] = pts[p]!;
    const [qx, qy] = pts[q]!;
    const [rx, ry] = pts[r]!;
    const cross = (qx - px) * (ry - py) - (qy - py) * (rx - px);
    if (Math.abs(cross) < 1e-9) return;
    if (cross > 0) idx.push(p, q, r);
    else idx.push(p, r, q);
  };
  const finish = (pts: [number, number, number][], idx: number[], color: THREE.Color) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(toCloth(pts), 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const flat = g.toNonIndexed();
    g.dispose();
    const col = new Float32Array(flat.getAttribute('position').count * 3);
    for (let i = 0; i < col.length; i += 3) col.set([color.r, color.g, color.b], i);
    flat.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return flat;
  };
  // ---- the moon: rows across the crescent from its outer edge to the hollow's, a single point at each tip; padded a
  // little in the middle of each row (less toward the tips, where it narrows)
  const lift = MOON_LIFT * fit.size;
  const dome = MOON_PAD * R;
  let widest = 0;
  for (let i = 1; i < T; i += 1) widest = Math.max(widest, outer[i]!.distanceTo(inner[i]!));
  const pts: [number, number, number][] = [[outer[0]!.x, outer[0]!.y, lift]];
  const rows: number[][] = [];
  for (let i = 1; i < T; i += 1) {
    const o = outer[i]!;
    const w = inner[i]!;
    const narrow = Math.sqrt(o.distanceTo(w) / widest);
    const row: number[] = [];
    for (let j = 0; j <= S; j += 1) {
      const f = j / S;
      row.push(pts.push([o.x + (w.x - o.x) * f, o.y + (w.y - o.y) * f, lift + dome * Math.sin(Math.PI * f) * narrow]) - 1);
    }
    rows.push(row);
  }
  const tipB = pts.push([outer[T]!.x, outer[T]!.y, lift]) - 1;
  const idx: number[] = [];
  for (let j = 0; j < S; j += 1) wind(pts, idx, 0, rows[0]![j]!, rows[0]![j + 1]!);
  for (let i = 0; i + 1 < rows.length; i += 1) {
    for (let j = 0; j < S; j += 1) {
      wind(pts, idx, rows[i]![j]!, rows[i + 1]![j]!, rows[i]![j + 1]!);
      wind(pts, idx, rows[i + 1]![j]!, rows[i + 1]![j + 1]!, rows[i]![j + 1]!);
    }
  }
  for (let j = 0; j < S; j += 1) wind(pts, idx, rows[rows.length - 1]![j]!, tipB, rows[rows.length - 1]![j + 1]!);
  const moon = finish(pts, idx, MOON);
  // ---- its ink: the outline walked once round (the outer arc out, the hollow's arc back), each point's outward normal
  // (away from the moon's centre on the outer arc, into the hollow on the inner one), and a round join at each tip
  const line = (MOON_INK * fit.size) / R;
  const tuck = (MOON_TUCK * fit.size) / R;
  const inkLift = MOON_INK_LIFT * fit.size;
  const walk: { p: THREE.Vector2; n: THREE.Vector2; tip: boolean }[] = [];
  const awayOut = (p: THREE.Vector2) => p.clone().normalize();
  const awayIn = (p: THREE.Vector2) => hollow.clone().sub(p).normalize();
  const roundTip = (p: THREE.Vector2, from: THREE.Vector2, to: THREE.Vector2) => {
    // the outline turns left at each tip (it is walked counter-clockwise), so its normal sweeps counter-clockwise
    let sweep = Math.atan2(from.x * to.y - from.y * to.x, from.dot(to));
    if (sweep < 0) sweep += Math.PI * 2;
    for (let k = 1; k < MOON_TIP; k += 1) walk.push({ p, n: from.clone().rotateAround(new THREE.Vector2(), (sweep * k) / MOON_TIP), tip: true });
  };
  for (let i = 0; i <= T; i += 1) walk.push({ p: outer[i]!, n: awayOut(outer[i]!), tip: i === 0 || i === T });
  roundTip(outer[T]!, awayOut(outer[T]!), awayIn(inner[T]!));
  for (let i = T; i >= 0; i -= 1) walk.push({ p: inner[i]!, n: awayIn(inner[i]!), tip: i === 0 || i === T });
  roundTip(outer[0]!, awayIn(inner[0]!), awayOut(outer[0]!));
  const inkPts: [number, number, number][] = [];
  const pairs = walk.map(({ p, n, tip }) => {
    const inside = tip ? p : p.clone().addScaledVector(n, -tuck);
    const outside = p.clone().addScaledVector(n, line);
    return [inkPts.push([inside.x, inside.y, inkLift]) - 1, inkPts.push([outside.x, outside.y, inkLift]) - 1] as const;
  });
  const inkIdx: number[] = [];
  for (let k = 0; k < pairs.length; k += 1) {
    const [i0, o0] = pairs[k]!;
    const [i1, o1] = pairs[(k + 1) % pairs.length]!;
    wind(inkPts, inkIdx, i0, o0, o1);
    wind(inkPts, inkIdx, i0, o1, i1);
  }
  const ink = finish(inkPts, inkIdx, INK);
  return { moon, ink };
}

/**
 * The quilt's geometry for a fit: the shell (puffy patches in a checker, a touch darker toward the grass, front = +z),
 * the scalloped cuff and the moon, merged with their ink. The body first; `bodyCount` vertices draw it alone. (`moon`,
 * `moonInk` and `cuff`: their vertices, first and count, for QA.)
 */
export function buildQuilt(fit: QuiltFit): {
  geometry: THREE.BufferGeometry;
  bodyCount: number;
  shellCount: number;
  moon: [number, number];
  moonInk: [number, number];
  cuff: [number, number];
} {
  const n = fit.rows.length - 1;
  const y0 = fit.rows[0]!.y;
  const top = fit.top;
  const puff = PUFF * fit.size;
  const place = moonPlace(fit);
  // ---- the shell: a grid round and up, sampling the cloth (each patch puffs out between its seams; padded under a moon
  // that reaches over its patch's seams)
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= n; j += 1) {
    const y = y0 + ((top - y0) * j) / n;
    const v = (j / n) * PATCHES_UP;
    const fv = v - Math.floor(Math.min(v, PATCHES_UP - 1e-6));
    for (let i = 0; i <= SEG; i += 1) {
      const a = A0 + (i / SEG) * Math.PI * 2;
      const u = (i / SEG) * PATCHES_AROUND;
      const r = radiusOn(fit, y) + clothOut(fit, a, u - Math.floor(u), fv, j / n, inPad(place.pad, Math.floor(u), y), place.pad?.level);
      pos.push(Math.sin(a) * r, y, Math.cos(a) * r);
    }
  }
  const W = SEG + 1;
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < SEG; i += 1) {
      const a = j * W + i;
      idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W);
    }
  }
  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  shell.setIndex(idx);
  shell.computeVertexNormals();
  // the seam at a = 0/2π: average its two columns' normals so the front stays smooth
  const nor = shell.getAttribute('normal');
  for (let j = 0; j <= n; j += 1) {
    const a = j * W;
    const b = a + SEG;
    tmpV.set(nor.getX(a) + nor.getX(b), nor.getY(a) + nor.getY(b), nor.getZ(a) + nor.getZ(b)).normalize();
    nor.setXYZ(a, tmpV.x, tmpV.y, tmpV.z);
    nor.setXYZ(b, tmpV.x, tmpV.y, tmpV.z);
  }
  // its ink straight from the grid (welding a merged copy, as the small props do, took most of the build's time), pushed
  // straight out from the quilt's middle, the same way and distance everywhere: pushed along the normals it stretched
  // into slivers where they turn fast (the puffs' corners, the hem's flare), and those showed past the cloth as spikes
  const ink = QUILT_INK * fit.size;
  const sp = shell.getAttribute('position');
  const outward = new Float32Array(sp.count * 3);
  for (let v = 0; v < sp.count; v += 1) {
    const l = Math.hypot(sp.getX(v), sp.getZ(v)) || 1;
    outward.set([sp.getX(v) / l, 0, sp.getZ(v) / l], v * 3);
  }
  const shellInk = gridHull(shell, ink, new THREE.BufferAttribute(outward, 3));
  // per-patch colour: each triangle takes its patch's colour (crisp patches), darker toward the grass
  const flat = shell.toNonIndexed();
  shell.dispose();
  const fp = flat.getAttribute('position');
  const colors = new Float32Array(fp.count * 3);
  const c = new THREE.Color();
  for (let t = 0; t < fp.count; t += 3) {
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (let k = 0; k < 3; k += 1) {
      cx += fp.getX(t + k) / 3;
      cy += fp.getY(t + k) / 3;
      cz += fp.getZ(t + k) / 3;
    }
    const ang = (((Math.atan2(cx, cz) - A0) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const pu = Math.floor((ang / (Math.PI * 2)) * PATCHES_AROUND);
    const pv = Math.min(PATCHES_UP - 1, Math.floor(((cy - y0) / Math.max(1e-6, top - y0)) * PATCHES_UP));
    c.copy((pu + pv) % 2 === 0 ? PATCH_A : PATCH_B).multiplyScalar(0.84 + 0.16 * THREE.MathUtils.smoothstep(cy, y0, top));
    for (let k = 0; k < 3; k += 1) colors.set([c.r, c.g, c.b], (t + k) * 3);
  }
  flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  // ---- the cuff: a rolled cream band round the top, scalloped like a ring of petals; it stands out past the row under
  // it (whose puff eases off: `clothOut`), so the ink line under its roll shows whole rather than in broken wedges
  const rTop = radiusOn(fit, top) + puff * 0.6;
  const cuffPos: number[] = [];
  const cuffCol: number[] = [];
  const cuffIdx: number[] = [];
  const cuffNor: number[] = [];
  for (let i = 0; i <= CUFF_SEG; i += 1) {
    const a = (i / CUFF_SEG) * Math.PI * 2;
    // eight petals round, one over each patch (one over the moon), each drawn by the same six segments (sixteen petals
    // in forty segments were drawn unalike, so the roll's outline came out jagged)
    const petal = Math.pow(Math.abs(Math.cos((a * PATCHES_AROUND) / 2)), 1.5);
    const tube = fit.cuff * (0.82 + 0.3 * petal);
    for (let k = 0; k <= CUFF_TUBE; k += 1) {
      const b = (k / CUFF_TUBE) * Math.PI * 2;
      const rr = rTop + Math.cos(b) * tube;
      cuffPos.push(Math.sin(a) * rr, top + Math.sin(b) * tube * 0.9, Math.cos(a) * rr);
      // the tube's own normal (the same on both sides of its seams, so its ink never cracks there)
      tmpV.set(Math.sin(a) * Math.cos(b), Math.sin(b) / 0.9, Math.cos(a) * Math.cos(b)).normalize();
      cuffNor.push(tmpV.x, tmpV.y, tmpV.z);
      c.copy(CUFF).lerp(CUFF_SHADE, THREE.MathUtils.smoothstep(-Math.sin(b), 0.2, 1) * 0.7);
      cuffCol.push(c.r, c.g, c.b);
    }
  }
  const CW = CUFF_TUBE + 1;
  for (let i = 0; i < CUFF_SEG; i += 1) {
    for (let k = 0; k < CUFF_TUBE; k += 1) {
      const a = i * CW + k;
      cuffIdx.push(a, a + CW, a + 1, a + 1, a + CW, a + CW + 1);
    }
  }
  const cuffGeo = new THREE.BufferGeometry();
  cuffGeo.setAttribute('position', new THREE.Float32BufferAttribute(cuffPos, 3));
  cuffGeo.setAttribute('normal', new THREE.Float32BufferAttribute(cuffNor, 3));
  cuffGeo.setAttribute('color', new THREE.Float32BufferAttribute(cuffCol, 3));
  cuffGeo.setIndex(cuffIdx);
  const cuffFlat = cuffGeo.toNonIndexed();
  const cuffInk = gridHull(cuffGeo, ink);
  cuffGeo.dispose();
  // ---- the moon on the front patch, and its ink
  const { moon, ink: moonInk } = buildMoon(fit, place);
  for (const g of [flat, cuffFlat]) for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal' && name !== 'color') g.deleteAttribute(name);
  // the body first (shell, cuff, moon), then the inks: `bodyCount` vertices draw the body alone
  const parts = [flat, cuffFlat, moon, shellInk, cuffInk, moonInk];
  const counts = parts.map((g) => g.getAttribute('position').count);
  const geometry = mergeGeometries(parts, false)!;
  const at = (k: number) => counts.slice(0, k).reduce((s, c) => s + c, 0);
  for (const g of parts) g.dispose();
  geometry.computeBoundingSphere();
  return { geometry, bodyCount: at(3), shellCount: counts[0]!, moon: [at(2), counts[2]!], moonInk: [at(5), counts[5]!], cuff: [at(1), counts[1]!] };
}

/** An indexed surface's ink: pushed out by `width` along `push` (unit directions per vertex; its normals if none), wound
 * inside out, in ink (no welding: the grid's vertices are shared already). Non-indexed, position + normal + colour. */
function gridHull(g: THREE.BufferGeometry, width: number, push?: THREE.BufferAttribute): THREE.BufferGeometry {
  const p = g.getAttribute('position');
  const nm = push ?? g.getAttribute('normal');
  const index = g.getIndex()!;
  const count = index.count;
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  for (let t = 0; t < count; t += 1) {
    // each triangle wound the other way (a, c, b), so its far side shows round the silhouette
    const r = t % 3;
    const v = index.getX(r === 0 ? t : r === 1 ? t + 1 : t - 1);
    const nx = nm.getX(v);
    const ny = nm.getY(v);
    const nz = nm.getZ(v);
    const o = t * 3;
    pos[o] = p.getX(v) + nx * width;
    pos[o + 1] = p.getY(v) + ny * width;
    pos[o + 2] = p.getZ(v) + nz * width;
    nor[o] = -nx;
    nor[o + 1] = -ny;
    nor[o + 2] = -nz;
    col[o] = INK.r;
    col[o + 1] = INK.g;
    col[o + 2] = INK.b;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

/** The quilt on the companion: pulled up while it sleeps, taken away when it wakes. */
export class TuckQuilt {
  readonly mesh: THREE.Mesh;
  private readonly mat: THREE.MeshStandardMaterial;
  private bodyCount = 0;
  private forBody: PetRig['body'] | null = null;
  private forStage = -1;
  private fit: QuiltFit | null = null;
  state: QuiltState = 'off';
  /** 0..1 how far in it is (1 = resting on the companion). */
  private k = 0;
  /** Whether this showing fades (reduced motion) rather than moving. */
  private fades = false;
  /** Seconds the scene has been calm with the quilt not yet fitted to this form (it is made ahead, then). */
  private calmFor = 0;
  /** One frame drawn with no colour and no depth once it is made ahead, so its buffers reach the GPU before the
   * first tuck-in (pending, and shown this frame). */
  private warmDraw = false;
  private warmShown = false;
  private readonly puffAt = new THREE.Vector3();

  constructor() {
    this.mat = propMaterial({ roughness: 0.72, transparent: true, depthWrite: true });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat);
    this.mesh.name = 'care-quilt';
    this.mesh.visible = false;
    this.mesh.castShadow = false;
  }

  /** Whether the quilt is fitted to the companion's current form. */
  fitted(pet: PetRig): boolean {
    return this.forBody === pet.body && this.forStage === pet.stage && !!this.fit;
  }

  /** (Re)build for the companion's current form when it changed since the last build. */
  private ensure(pet: PetRig): void {
    if (this.fitted(pet)) return;
    this.fit = fitQuilt(pet);
    const built = buildQuilt(this.fit);
    this.mesh.geometry.dispose();
    this.mesh.geometry = built.geometry;
    this.bodyCount = built.bodyCount;
    this.forBody = pet.body;
    this.forStage = pet.stage;
  }

  /**
   * Per frame. `want`: the companion is asleep on the island; `reduced`: fades instead of moving; `calm` (reduced
   * motion or low stimulation): no petals; `snap`: show or hide at once (the scene has just loaded); `idle`: nothing
   * else is going on (no cinematic), so a quilt for a new form can be made ahead (after 1.5 s of it), not in the
   * middle of the tuck-in itself.
   */
  update(dt: number, pet: PetRig, o: { want: boolean; reduced: boolean; calm?: boolean; snap?: boolean; idle?: boolean; vfx?: VfxSystem | null }): void {
    const { want, reduced } = o;
    if (this.warmShown) {
      this.warmShown = false;
      this.mat.colorWrite = true;
      this.mat.depthWrite = true;
    }
    if (want && !pet.body) return;
    if (!want && this.state === 'off' && pet.body && !this.fitted(pet)) {
      this.calmFor = o.idle ? this.calmFor + dt : 0;
      if (this.calmFor >= QUILT_AHEAD) {
        this.calmFor = 0;
        this.ensure(pet);
        this.warmDraw = true;
      }
    }
    if (want) {
      // fitted to the form it is on (a form changed while asleep, as in the Studio, refits it at once)
      this.ensure(pet);
      if (this.state === 'off' || this.state === 'out') {
        if (this.state === 'off') this.fades = reduced;
        this.state = 'in';
      }
      if (o.snap) this.k = 1;
      this.k = Math.min(1, this.k + dt / (this.fades ? QUILT_FADE_IN : QUILT_IN));
      if (this.k >= 1) this.state = 'on';
    } else if (this.state !== 'off') {
      if (this.state !== 'out') {
        this.state = 'out';
        this.fades = reduced;
        // a few petals puff up off the quilt as it goes (not when calm, nor when it fades)
        if (!this.fades && !o.calm && o.vfx && !o.snap && this.fit) {
          pet.bodyGroup.localToWorld(this.puffAt.set(0, this.fit.top * 0.6, (this.fit.rows[0]?.r ?? 0.5) * 0.9));
          o.vfx.burst('petal', this.puffAt, { count: 7, color: ['#ab9df2', '#f5b4cb', '#fff4e2'], speed: 0.9, up: 0.9, gravity: -0.8, size: 0.09, life: 1.1, spread: 0.9, radius: 0.25 });
        }
      }
      if (o.snap) this.k = 0;
      this.k = Math.max(0, this.k - dt / (this.fades ? QUILT_FADE_OUT : QUILT_OUT));
      if (this.k <= 0) this.state = 'off';
    }
    const m = this.mesh;
    if (this.state === 'off') {
      if (this.warmDraw && this.fitted(pet)) {
        // made ahead: drawn once with no colour and no depth (nothing shows), so the first tuck-in uploads nothing
        this.warmDraw = false;
        this.warmShown = true;
        this.mat.colorWrite = false;
        this.mat.depthWrite = false;
        if (m.parent !== pet.bodyGroup) pet.bodyGroup.add(m);
        m.scale.set(1, 1, 1);
        m.visible = true;
        return;
      }
      m.visible = false;
      if (m.parent) m.parent.remove(m);
      return;
    }
    // a child of the body: it breathes and leans with the sleeping pose (re-added after a form is rebuilt)
    if (m.parent !== pet.bodyGroup) pet.bodyGroup.add(m);
    m.visible = true;
    const k = this.k;
    let opacity = 1;
    if (this.fades) {
      m.scale.set(1, 1, 1);
      opacity = k;
    } else if (this.state === 'in' || this.state === 'on') {
      // pulled up from the grass: it rises (a soft overshoot) and draws in round the body
      const e = k >= 1 ? 1 : 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);
      m.scale.set(1 + 0.1 * (1 - k), Math.max(0.04, e), 1 + 0.1 * (1 - k));
      opacity = Math.min(1, k / 0.12);
    } else {
      // taken away: it slumps to the grass, spreading, and is gone
      const e = k * k * (3 - 2 * k);
      m.scale.set(1 + 0.16 * (1 - k), Math.max(0.04, e), 1 + 0.16 * (1 - k));
      opacity = THREE.MathUtils.smoothstep(k, 0, 0.35);
    }
    this.mat.opacity = opacity;
    // no ink while it is half clear (the hull would show through)
    m.geometry.setDrawRange(0, opacity > 0.98 ? Infinity : this.bodyCount);
  }

  /** QA / diagnostics. */
  info() {
    const g = this.mesh.geometry;
    const tris = Math.floor((g.getAttribute('position')?.count ?? 0) / 3);
    return {
      state: this.state,
      k: +this.k.toFixed(3),
      visible: this.mesh.visible,
      fades: this.fades,
      opacity: +this.mat.opacity.toFixed(2),
      scaleY: +this.mesh.scale.y.toFixed(3),
      stage: this.forStage,
      top: this.fit ? +this.fit.top.toFixed(3) : null,
      tris,
    };
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mat.dispose();
  }
}
