/**
 * Garden visitors (3D) — seven small animals (rules: src/game/rules/visitors.ts) in the companion's sticker
 * style: smooth vinyl-toy shading and a dark ink outline (an inverted hull grown along welded, smooth
 * normals, like the companion's). Only today's visitors (≤ 3) are merged: ONE mesh for their bodies (one draw
 * plus one shadow draw) and ONE for their ink (one draw, no shadow), however many visit. Idle motion runs in
 * the vertex shader from per-vertex "part" data that both meshes share (so the ink always hugs its part):
 * the frog hops on its lily pad, the owl blinks, the bunny twitches an ear, the hedgehog breathes in its nap,
 * the songbird tilts its head and flicks its tail, the snail waves its eye stalks and the ladybug turns about
 * on its daisy. Reduced motion: everyone holds still.
 *
 * Each visitor has its own spot, chosen (and checked on a phone and a desktop) to stay clear of the
 * companion's face, the path, the care buttons, the sheet and the line between the camera and the companion.
 */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { VisitorId } from '@/game/rules/visitors';
import { groundHeight } from './island';
import { WORLD_TIME } from './foliage';

/** Animation kinds (aAnim.x). */
const A = { still: 0, hop: 1, blink: 2, twitch: 3, breathe: 4, sway: 5 } as const;

/** Ink line width in world units (the companion's is ~0.02 on a body five times their size). */
export const INK_WIDTH = 0.0075;
/** Everyone grew a little (art audit: at their first size they read as specks on a phone). */
const SIZE = 1.25;

type V3 = [number, number, number];

interface PartOpts {
  color: THREE.ColorRepresentation;
  /** Outline colour; parts without one sit inside another part's outline (eyes, bellies, spots). */
  ink?: THREE.ColorRepresentation;
  /** Outline width relative to INK_WIDTH (thin parts such as spines and petals take a finer line). */
  inkScale?: number;
  anim?: number;
  pivot?: V3;
  axis?: V3;
  /** phase (cycles), amplitude, speed (cycles per second) */
  phase?: number;
  amp?: number;
  speed?: number;
}

/** One animal: its coloured parts and the ink hulls of the parts that carry an outline. */
interface Kit {
  body: THREE.BufferGeometry[];
  ink: THREE.BufferGeometry[];
}

const kit = (): Kit => ({ body: [], ink: [] });

/** Bake colour + animation data into a primitive (non-indexed: position, normal, colour, anim attributes). */
function bake(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, o: PartOpts, inkScale?: number): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  const n = g.getAttribute('position').count;
  const c = new THREE.Color(color);
  const col = new Float32Array(n * 3);
  const anim = new Float32Array(n * 4);
  const pivot = new Float32Array(n * 3);
  const axis = new Float32Array(n * 3);
  const [px, py, pz] = o.pivot ?? [0, 0, 0];
  const ax = new THREE.Vector3(...(o.axis ?? [1, 0, 0])).normalize();
  for (let i = 0; i < n; i += 1) {
    col.set([c.r, c.g, c.b], i * 3);
    anim.set([o.anim ?? A.still, o.phase ?? 0, o.amp ?? 0, o.speed ?? 0], i * 4);
    pivot.set([px, py, pz], i * 3);
    axis.set([ax.x, ax.y, ax.z], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aAnim', new THREE.BufferAttribute(anim, 4));
  g.setAttribute('aPivot', new THREE.BufferAttribute(pivot, 3));
  g.setAttribute('aAxis', new THREE.BufferAttribute(axis, 3));
  if (inkScale !== undefined) g.setAttribute('aInk', new THREE.BufferAttribute(new Float32Array(n).fill(inkScale), 1));
  return g;
}

/** A welded copy with smooth normals, for an ink hull (closed seams, so the outline never splits). */
function hull(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', geo.getAttribute('position').clone());
  if (geo.index) g.setIndex(geo.index.clone());
  const welded = mergeVertices(g, 1e-5);
  welded.computeVertexNormals();
  return welded;
}

/** Add a part (and, if it has an ink colour, its outline) to an animal. */
function add(k: Kit, geo: THREE.BufferGeometry, o: PartOpts): void {
  if (o.ink !== undefined) k.ink.push(bake(hull(geo), o.ink, o, o.inkScale ?? 1));
  k.body.push(bake(geo, o.color, o));
}

// tiny primitive helpers (local units: metres, +y up, +z forward, origin on the ground under the animal)
const ball = (r: number, at: V3, s: V3 = [1, 1, 1], detail = r >= 0.03 ? 2 : 1) => {
  const g = new THREE.IcosahedronGeometry(r, detail);
  g.scale(...s);
  g.translate(...at);
  return g;
};
const cone = (r: number, h: number, at: V3, rot: V3 = [0, 0, 0], segs = 6) => {
  const g = new THREE.ConeGeometry(r, h, segs);
  g.rotateX(rot[0]);
  g.rotateY(rot[1]);
  g.rotateZ(rot[2]);
  g.translate(...at);
  return g;
};
const rod = (r0: number, r1: number, h: number, at: V3, rot: V3 = [0, 0, 0], segs = 6) => {
  const g = new THREE.CylinderGeometry(r1, r0, h, segs);
  g.translate(0, h / 2, 0);
  g.rotateX(rot[0]);
  g.rotateZ(rot[2]);
  g.translate(...at);
  return g;
};

const INK = '#2b2320';
const SHINE = '#ffffff';

/** Two shiny dark eyes (with a sparkle), symmetric about x = 0. */
function eyes(k: Kit, x: number, y: number, z: number, r: number, extra: Partial<PartOpts> = {}): void {
  for (const s of [-1, 1]) {
    add(k, ball(r, [s * x, y, z], [1, 1, 0.8], 1), { color: INK, ...extra });
    add(k, ball(r * 0.36, [s * x - r * 0.3, y + r * 0.38, z + r * 0.72], [1, 1, 1], 0), { color: SHINE, ...extra });
  }
}

// ------------------------------------------------------------------ the animals

function frog(): Kit {
  const k = kit();
  const hop: Partial<PartOpts> = { anim: A.hop, pivot: [0, 0.012, 0], amp: 0.06, speed: 1 / 3.4 };
  const green = '#7ccf68';
  const ink = '#2f6a2c';
  // its own lily pad (with the notch), floating just above the pond
  const pad = new THREE.CylinderGeometry(0.115, 0.115, 0.012, 20, 1, false, 0.35, Math.PI * 2 - 0.7);
  pad.translate(0, 0.006, 0);
  add(k, pad, { color: '#5fb04a', ink: '#2c6a2b' });
  add(k, ball(0.07, [0, 0.062, 0], [1.2, 0.72, 1.0]), { color: green, ink, ...hop });
  add(k, ball(0.056, [0, 0.05, 0.03], [1.05, 0.62, 0.85]), { color: '#eef6c4', ...hop });
  for (const s of [-1, 1]) {
    add(k, ball(0.028, [s * 0.04, 0.108, 0.03]), { color: green, ink, ...hop });
    add(k, ball(0.036, [s * 0.072, 0.032, -0.012], [0.65, 0.5, 1.25]), { color: '#66b957', ink, ...hop });
    add(k, ball(0.017, [s * 0.046, 0.022, 0.066], [1, 0.7, 1.2]), { color: '#66b957', ink, ...hop });
    add(k, ball(0.012, [s * 0.06, 0.075, 0.058], [1, 0.7, 0.5]), { color: '#ffb0b8', ...hop });
  }
  eyes(k, 0.042, 0.114, 0.05, 0.016, hop);
  return k;
}

function owl(): Kit {
  const k = kit();
  const brown = '#b08562';
  const dark = '#8a6448';
  const ink = '#4e3422';
  add(k, ball(0.075, [0, 0.092, 0], [1, 1.22, 0.95]), { color: brown, ink });
  add(k, ball(0.06, [0, 0.078, 0.034], [0.9, 1.05, 0.6]), { color: '#f1ddb9' });
  for (const s of [-1, 1]) {
    add(k, ball(0.036, [s * 0.029, 0.148, 0.05], [1, 1, 0.5]), { color: '#f8ecd6' });
    add(k, ball(0.046, [s * 0.072, 0.088, -0.006], [0.36, 1, 0.82]), { color: dark, ink });
    add(k, cone(0.016, 0.042, [s * 0.045, 0.2, -0.004], [0, 0, -s * 0.38]), { color: dark, ink });
    add(k, ball(0.013, [s * 0.024, 0.01, 0.05], [1.2, 0.6, 1.2]), { color: '#f2a83b' });
    // eyelids: hidden (scaled to nothing) until a blink closes them over the eye
    add(k, ball(0.021, [s * 0.029, 0.152, 0.073], [1, 1, 0.75]), { color: '#a27a59', anim: A.blink, pivot: [s * 0.029, 0.152, 0.073], speed: 1 / 3.8, phase: 0.3 });
  }
  eyes(k, 0.029, 0.152, 0.068, 0.0185);
  add(k, cone(0.012, 0.026, [0, 0.128, 0.083], [Math.PI * 0.78, 0, 0]), { color: '#f2a83b' });
  return k;
}

function hedgehog(): Kit {
  const k = kit();
  const nap: Partial<PartOpts> = { anim: A.breathe, pivot: [0, 0, 0], amp: 0.045, speed: 0.26 };
  const ink = '#4a3426';
  add(k, ball(0.07, [0, 0.05, -0.008], [1.22, 0.82, 1.05]), { color: '#8b6a50', ink, ...nap });
  // spines: little cones over the back
  const spikes: THREE.BufferGeometry[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion();
  for (let i = 0; i < 26; i += 1) {
    const t = i / 26;
    const az = t * Math.PI * 2 * 4.3;
    const el = 0.25 + 0.95 * ((i * 0.618) % 1);
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el) * 1.2, Math.sin(el) * 0.85, Math.cos(az) * Math.cos(el) - 0.25).normalize();
    if (dir.z > 0.55) continue; // keep the face clear
    const c = new THREE.ConeGeometry(0.014, 0.04, 5);
    c.translate(0, 0.02, 0);
    q.setFromUnitVectors(up, dir);
    c.applyQuaternion(q);
    c.translate(dir.x * 0.07, 0.05 + dir.y * 0.055, -0.008 + dir.z * 0.065);
    spikes.push(c.toNonIndexed());
  }
  add(k, mergeGeometries(spikes)!, { color: '#6d513d', ink, inkScale: 0.45, ...nap });
  add(k, ball(0.036, [0, 0.036, 0.066], [0.95, 0.78, 1.15]), { color: '#f0d8b2', ink, ...nap });
  add(k, ball(0.0105, [0, 0.036, 0.107]), { color: INK, ...nap });
  for (const s of [-1, 1]) {
    // closed, sleepy eyes and little ears
    add(k, ball(0.009, [s * 0.021, 0.05, 0.093], [1.7, 0.42, 0.6]), { color: '#4a3426', ...nap });
    add(k, ball(0.012, [s * 0.036, 0.07, 0.056], [1, 1, 0.6]), { color: '#e6c49a', ...nap });
  }
  return k;
}

function songbird(): Kit {
  const k = kit();
  const blue = '#84c5ef';
  const wing = '#5e9fd8';
  const ink = '#24507e';
  const tilt: Partial<PartOpts> = { anim: A.sway, pivot: [0, 0.078, 0.012], axis: [0, 0, 1], amp: 0.32, speed: 0.21 };
  add(k, ball(0.045, [0, 0.05, 0], [1, 0.95, 1.2]), { color: blue, ink });
  add(k, ball(0.037, [0, 0.042, 0.02], [0.92, 0.82, 0.9]), { color: '#fff1d8' });
  for (const s of [-1, 1]) {
    add(k, ball(0.03, [s * 0.041, 0.052, -0.006], [0.32, 0.72, 1.12]), { color: wing, ink });
    add(k, rod(0.0035, 0.0035, 0.02, [s * 0.013, -0.004, 0.004]), { color: '#f2b43b' });
  }
  const tail = new THREE.BoxGeometry(0.03, 0.007, 0.05);
  tail.translate(0, 0, -0.025);
  tail.rotateX(-0.55);
  tail.translate(0, 0.05, -0.042);
  add(k, tail, { color: wing, ink, inkScale: 0.7, anim: A.sway, pivot: [0, 0.05, -0.042], axis: [1, 0, 0], amp: 0.22, speed: 0.55 });
  add(k, ball(0.032, [0, 0.096, 0.02]), { color: blue, ink, ...tilt });
  add(k, cone(0.009, 0.022, [0, 0.092, 0.058], [Math.PI / 2, 0, 0]), { color: '#f4b63e', ...tilt });
  eyes(k, 0.02, 0.102, 0.04, 0.0078, tilt);
  return k;
}

function bunny(): Kit {
  const k = kit();
  const fur = '#f7f1e8';
  const ink = '#7d6b63';
  add(k, ball(0.07, [0, 0.064, -0.01], [0.95, 0.95, 1.15]), { color: fur, ink });
  add(k, ball(0.05, [0, 0.136, 0.04], [1.05, 0.95, 1]), { color: fur, ink });
  add(k, ball(0.022, [0, 0.05, -0.086]), { color: '#ffffff', ink });
  for (const s of [-1, 1]) {
    // each ear twitches on its own beat
    const ear: Partial<PartOpts> = { anim: A.twitch, pivot: [s * 0.022, 0.172, 0.03], axis: [1, 0, s * 0.3], amp: 0.42, speed: 1 / 2.7, phase: s > 0 ? 0.47 : 0 };
    const outer = ball(0.022, [0, 0, 0], [0.85, 3.1, 0.55]);
    outer.rotateZ(-s * 0.16);
    outer.translate(s * 0.03, 0.235, 0.024);
    const inner = ball(0.0135, [0, 0, 0], [0.7, 2.8, 0.3]);
    inner.rotateZ(-s * 0.16);
    inner.translate(s * 0.03, 0.232, 0.034);
    add(k, outer, { color: fur, ink, ...ear });
    add(k, inner, { color: '#ffc2cc', ...ear });
    add(k, ball(0.015, [s * 0.022, 0.014, 0.06], [1, 0.7, 1.2]), { color: fur, ink });
    add(k, ball(0.022, [s * 0.046, 0.012, 0.0], [0.7, 0.45, 1.5]), { color: fur, ink });
    add(k, ball(0.01, [s * 0.032, 0.122, 0.078], [1, 0.7, 0.5]), { color: '#ffc9d2' });
  }
  add(k, ball(0.0075, [0, 0.13, 0.09], [1.2, 0.9, 1]), { color: '#ff9fb0' });
  eyes(k, 0.027, 0.148, 0.08, 0.0095);
  return k;
}

function ladybug(): Kit {
  const k = kit();
  // a daisy to sit on
  add(k, rod(0.007, 0.006, 0.12, [0, 0, 0]), { color: '#5aa043' });
  const leaf = ball(0.026, [0, 0, 0], [1, 0.22, 2]);
  leaf.rotateY(0.8);
  leaf.translate(0.022, 0.035, 0.0);
  add(k, leaf, { color: '#6fbf54', ink: '#2f6a2c', inkScale: 0.6 });
  const tilt = 0.5; // the daisy's face looks up and toward the camera
  const petals: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i += 1) {
    const p = ball(0.028, [0, 0, 0], [0.42, 0.14, 1]);
    p.translate(0, 0, 0.034);
    p.rotateY((i / 9) * Math.PI * 2);
    p.rotateX(tilt);
    p.translate(0, 0.122, 0);
    petals.push(p);
  }
  add(k, mergeGeometries(petals)!, { color: '#fff7ea', ink: '#a8956c', inkScale: 0.5 });
  const center = ball(0.02, [0, 0, 0], [1, 0.45, 1]);
  center.rotateX(tilt);
  center.translate(0, 0.126, 0);
  add(k, center, { color: '#ffd23f' });
  // the ladybug, turning slowly on top of the flower; its parts are built upright, then tilted with the
  // daisy (pivot + axis are given in that final frame: the bug's own origin and up after the tilt)
  const turn: Partial<PartOpts> = { anim: A.sway, pivot: [0, 0.134, 0], axis: [0, Math.cos(tilt), Math.sin(tilt)], amp: 0.7, speed: 0.09 };
  const m = new THREE.Matrix4().makeRotationX(tilt).premultiply(new THREE.Matrix4().makeTranslation(0, 0.134, 0));
  const bug = (g: THREE.BufferGeometry, o: PartOpts) => add(k, g.applyMatrix4(m), { ...turn, ...o });
  bug(ball(0.03, [0, 0.01, 0], [1, 0.62, 1.2]), { color: '#e8493f', ink: '#5e1712' });
  bug(ball(0.015, [0, 0.008, 0.034], [1, 0.8, 0.9]), { color: INK, ink: '#140e0c' });
  for (const [x, z, r] of [
    [0.013, 0.008, 0.0062],
    [-0.013, 0.008, 0.0062],
    [0.012, -0.016, 0.0058],
    [-0.012, -0.016, 0.0058],
    [0, -0.028, 0.005],
  ] as V3[]) {
    const y = 0.01 + 0.03 * 0.62 * Math.sqrt(Math.max(0, 1 - (x / 0.03) ** 2 - (z / 0.036) ** 2)) - 0.001;
    bug(ball(r, [x, y, z], [1, 0.5, 1], 0), { color: INK });
  }
  for (const s of [-1, 1]) bug(ball(0.0032, [s * 0.006, 0.014, 0.046], [1, 1, 1], 0), { color: SHINE });
  return k;
}

function snail(): Kit {
  const k = kit();
  const body = '#dcc9a2';
  const ink = '#7a5c3a';
  add(k, ball(0.03, [0, 0.017, 0.012], [0.82, 0.58, 2.6]), { color: body, ink });
  add(k, ball(0.024, [0, 0.038, 0.072], [1, 1, 1.05]), { color: body, ink });
  for (const s of [-1, 1]) {
    const stalk: Partial<PartOpts> = { anim: A.sway, pivot: [s * 0.011, 0.052, 0.078], axis: [0, 0, 1], amp: 0.28, speed: 0.33, phase: s > 0 ? 0.5 : 0 };
    add(k, rod(0.0042, 0.0034, 0.042, [s * 0.011, 0.052, 0.078], [0.35, 0, -s * 0.28]), { color: body, ...stalk });
    const tipY = 0.052 + 0.042 * Math.cos(0.35) * Math.cos(0.28);
    const tipX = s * (0.011 + 0.042 * Math.sin(0.28));
    const tipZ = 0.078 + 0.042 * Math.sin(0.35);
    add(k, ball(0.0085, [tipX, tipY, tipZ]), { color: INK, ...stalk });
    add(k, ball(0.003, [tipX - 0.002, tipY + 0.004, tipZ + 0.006], [1, 1, 1], 0), { color: SHINE, ...stalk });
  }
  // the shell: a round house with a spiral stripe
  add(k, ball(0.048, [0, 0.066, -0.016], [0.86, 1, 1]), { color: '#f2c27a', ink: '#7a4a26' });
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 40; i += 1) {
    const t = i / 40;
    const a = t * Math.PI * 4.2;
    const r = 0.044 * (1 - t * 0.82);
    pts.push(new THREE.Vector3(0.86 * Math.sqrt(Math.max(0, 0.048 ** 2 - r * r)) + 0.0015, 0.066 + Math.sin(a) * r, -0.016 + Math.cos(a) * r));
  }
  for (const s of [-1, 1]) {
    const spiral = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p.x * s, p.y, p.z))), 48, 0.0045, 4);
    add(k, spiral, { color: '#c98a52' });
  }
  return k;
}

const BUILDERS: Record<VisitorId, () => Kit> = { frog, owl, hedgehog, songbird, bunny, ladybug, snail };

/** Where each visitor stays (world x/z, facing yaw, height above the ground or an absolute y, size). */
interface Spot {
  x: number;
  z: number;
  yaw: number;
  /** absolute y (pond surface, bench seat, lantern roof); otherwise sits on the ground */
  y?: number;
  scale: number;
}

const BENCH = { x: -1.05, z: -2.15, rot: 0.5 };
/** A point on the bench (its own frame: x along the seat, z out of the backrest) in world x/z. */
const onBench = (lx: number, lz: number) => ({
  x: BENCH.x + lx * Math.cos(BENCH.rot) + lz * Math.sin(BENCH.rot),
  z: BENCH.z - lx * Math.sin(BENCH.rot) + lz * Math.cos(BENCH.rot),
});

// On a phone with the small Sprout the camera sits closest and the care buttons take the right edge: no spot
// between the companion's face and the buttons stays clear, so everyone keeps to the left and the back.
export const VISITOR_SPOTS: Record<VisitorId, Spot> = {
  // on its own lily pad in the pond's near-right corner, looking toward the companion
  frog: { x: -1.22, z: 0.8, yaw: 0.75, y: -0.03, scale: 1.3 * SIZE },
  // on the seat's left end
  owl: { ...onBench(-0.19, 0), yaw: BENCH.rot, y: groundHeight(BENCH.x, BENCH.z) + 0.222, scale: 1.25 * SIZE },
  // napping by the toadstools, left of the companion's clearing
  hedgehog: { x: -0.85, z: -0.85, yaw: 0.75, scale: 1.35 * SIZE },
  // on top of the backrest's right end (room for the owl on the seat below)
  songbird: { ...onBench(0.2, -0.135), yaw: 0.3, y: groundHeight(BENCH.x, BENCH.z) + 0.405, scale: 1.3 * SIZE },
  // on the left lawn between the toadstools and the pond, beside (not in front of) the companion
  bunny: { x: -1.15, z: -0.33, yaw: 0.8, scale: 1.3 * SIZE },
  // on a daisy on the left front lawn, clear of the path
  ladybug: { x: -0.74, z: 1.36, yaw: 0.35, scale: 1.45 * SIZE },
  // behind the toadstools, on the way to the bench
  snail: { x: -1.05, z: -1.5, yaw: 1.35, scale: 1.35 * SIZE },
};

const cache = new Map<VisitorId, { body: THREE.BufferGeometry; ink: THREE.BufferGeometry }>();

/** A visitor's body and ink placed at its spot (world space), with pivots/axes moved along. */
function placed(id: VisitorId): { body: THREE.BufferGeometry; ink: THREE.BufferGeometry } {
  const hit = cache.get(id);
  if (hit) return hit;
  const spot = VISITOR_SPOTS[id];
  const y = spot.y ?? groundHeight(spot.x, spot.z);
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(spot.x, y, spot.z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), spot.yaw),
    new THREE.Vector3(spot.scale, spot.scale, spot.scale),
  );
  const rot = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationY(spot.yaw));
  const k = BUILDERS[id]();
  const body = mergeGeometries(k.body)!;
  const ink = mergeGeometries(k.ink)!;
  // grow each outline along its smooth normals: the same world width on every animal, whatever its size
  const ip = ink.getAttribute('position');
  const inr = ink.getAttribute('normal');
  const iw = ink.getAttribute('aInk');
  for (let i = 0; i < ip.count; i += 1) {
    const t = (iw.getX(i) * INK_WIDTH) / spot.scale;
    ip.setXYZ(i, ip.getX(i) + inr.getX(i) * t, ip.getY(i) + inr.getY(i) * t, ip.getZ(i) + inr.getZ(i) * t);
  }
  ink.deleteAttribute('aInk');
  ink.deleteAttribute('normal');
  const v = new THREE.Vector3();
  for (const g of [body, ink]) {
    g.applyMatrix4(m);
    const pivot = g.getAttribute('aPivot') as THREE.BufferAttribute;
    const axis = g.getAttribute('aAxis') as THREE.BufferAttribute;
    const anim = g.getAttribute('aAnim') as THREE.BufferAttribute;
    for (let i = 0; i < pivot.count; i += 1) {
      v.fromBufferAttribute(pivot, i).applyMatrix4(m);
      pivot.setXYZ(i, v.x, v.y, v.z);
      v.fromBufferAttribute(axis, i).applyMatrix3(rot).normalize();
      axis.setXYZ(i, v.x, v.y, v.z);
      // hop heights scale with the animal
      if (anim.getX(i) === A.hop) anim.setZ(i, anim.getZ(i) * spot.scale);
    }
    g.computeBoundingSphere();
  }
  const out = { body, ink };
  cache.set(id, out);
  return out;
}

const VERTEX_PARS = /* glsl */ `
attribute vec4 aAnim;
attribute vec3 aPivot;
attribute vec3 aAxis;
uniform float uTime;
uniform float uMotion;
vec3 tcRotate(vec3 v, vec3 k, float a) {
  float c = cos(a), s = sin(a);
  return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c);
}
float tcTurn() {
  float kind = aAnim.x;
  float t = uTime * aAnim.w + aAnim.y;
  if (kind > 2.5 && kind < 3.5) {
    // twitch: a quick flick and back
    float c = fract(t);
    return (c < 0.09 ? sin(c / 0.09 * 3.14159) : 0.0) * aAnim.z * uMotion;
  }
  // sway: a slow back-and-forth turn
  if (kind > 4.5) return sin(t * 6.28318) * aAnim.z * uMotion;
  return 0.0;
}
vec3 tcVisitor(vec3 p) {
  float kind = aAnim.x;
  float t = uTime * aAnim.w + aAnim.y;
  vec3 q = p - aPivot;
  if (kind > 0.5 && kind < 1.5) {
    // hop: a quick arc every cycle, squash before take-off and on landing
    float c = fract(t);
    float air = c < 0.2 ? sin(c / 0.2 * 3.14159) : 0.0;
    float squash = c > 0.9 ? (c - 0.9) / 0.1 : (c > 0.2 && c < 0.32 ? 1.0 - (c - 0.2) / 0.12 : 0.0);
    squash *= uMotion;
    air *= uMotion;
    q.y *= (1.0 - 0.16 * squash) * (1.0 + 0.1 * air);
    q.xz *= 1.0 + 0.07 * squash;
    return aPivot + q + vec3(0.0, air * aAnim.z, 0.0);
  }
  if (kind > 1.5 && kind < 2.5) {
    // blink: eyelids exist only for a moment each cycle (open eyes otherwise)
    float c = fract(t);
    float s = (1.0 - smoothstep(0.0, 0.03, abs(c - 0.035))) * uMotion;
    return aPivot + q * s;
  }
  if (kind > 3.5 && kind < 4.5) {
    // breathe
    float b = sin(t * 6.28318) * aAnim.z * uMotion;
    return aPivot + q * vec3(1.0 + b * 0.5, 1.0 + b, 1.0 + b * 0.5);
  }
  if (kind > 2.5) return aPivot + tcRotate(q, aAxis, tcTurn());
  return p;
}
`;

/** Vertex motion for a visitors material; `normals` also turns the shading normals with twitching/swaying parts. */
function animate(mat: THREE.Material, uniforms: { uTime: { value: number }; uMotion: { value: number } }, key: string, normals = false) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uMotion = uniforms.uMotion;
    let vs = VERTEX_PARS + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = tcVisitor(transformed);');
    if (normals) vs = vs.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = tcRotate(objectNormal, aAxis, tcTurn());');
    shader.vertexShader = vs;
  };
  mat.customProgramCacheKey = () => key;
}

export interface VisitorLayer {
  /** The bodies (its child `garden-visitors-ink` draws their outlines). */
  mesh: THREE.Mesh;
  /** Show exactly these visitors (≤ 3); rebuilds the merged meshes only when the set changes. */
  set: (ids: readonly VisitorId[]) => void;
  setReducedMotion: (reduced: boolean) => void;
  /** Ids currently on the island. */
  readonly shown: readonly VisitorId[];
}

export function buildVisitors(): VisitorLayer {
  const uniforms = { uTime: WORLD_TIME, uMotion: { value: 1 } };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: '#120c08' });
  animate(mat, uniforms, 'garden-visitors-smooth', true);
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  animate(depth, uniforms, 'garden-visitors-depth');
  const inkMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide });
  animate(inkMat, uniforms, 'garden-visitors-ink');
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  mesh.name = 'garden-visitors';
  mesh.customDepthMaterial = depth;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.dynamic = true;
  mesh.visible = false;
  // the outlines ride along as a child: hidden with the bodies, never in the shadow pass
  const ink = new THREE.Mesh(new THREE.BufferGeometry(), inkMat);
  ink.name = 'garden-visitors-ink';
  ink.castShadow = false;
  ink.receiveShadow = false;
  ink.userData.dynamic = true;
  mesh.add(ink);
  let shown: VisitorId[] = [];
  let last: readonly VisitorId[] | null = null;
  let reduced = false;
  return {
    mesh,
    get shown() {
      return shown;
    },
    set: (ids) => {
      if (ids === last) return; // same list as last frame (the scene passes a memoized array)
      last = ids;
      const next = [...new Set(ids)].filter((id) => id in BUILDERS).slice(0, 3);
      if (next.length === shown.length && next.every((id, i) => id === shown[i])) return;
      shown = next;
      mesh.geometry.dispose();
      ink.geometry.dispose();
      const parts = next.map((id) => placed(id));
      mesh.geometry = parts.length ? mergeGeometries(parts.map((p) => p.body))! : new THREE.BufferGeometry();
      ink.geometry = parts.length ? mergeGeometries(parts.map((p) => p.ink))! : new THREE.BufferGeometry();
      mesh.visible = parts.length > 0;
    },
    setReducedMotion: (r) => {
      if (r === reduced) return;
      reduced = r;
      uniforms.uMotion.value = r ? 0 : 1;
    },
  };
}
