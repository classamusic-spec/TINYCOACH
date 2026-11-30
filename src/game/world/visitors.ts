/**
 * Garden visitors (3D) — seven small animals (rules: src/game/rules/visitors.ts) in the companion's sticker
 * style: smooth vinyl-toy shading and a dark ink outline (an inverted hull grown along welded, smooth
 * normals, like the companion's). Only today's visitors (≤ 3) are merged: ONE mesh for their bodies (one draw
 * plus one shadow draw) and ONE for their ink (one draw, no shadow), however many visit. Idle motion runs in
 * the vertex shader from per-vertex "part" data that both meshes share (so the ink always hugs its part):
 * the owl blinks, the bunny twitches an ear, the hedgehog breathes in its nap, the songbird tilts its head and
 * flicks its tail, the snail waves its eye stalks and the ladybug turns about on its daisy.
 *
 * Each visitor also gets about a little (2026-11-30), still in the vertex shader: every vertex knows which of the
 * (≤ 3) visitors it belongs to (`aVis.x`, −1 for fixed scenery such as lily pads and the daisy), and per-visitor
 * uniforms updated on the CPU move, turn and squash it, and turn the owl's head (`aVis.y`). The bunny hops about,
 * the hedgehog sometimes wakes and shuffles, the snail creeps, the songbird hops along the backrest and flutters,
 * the frog hops between lily pads, the ladybug crawls on its daisy and the owl turns its head (toward the companion
 * when it comes by). When the companion waves hello, that visitor hops. Reduced motion: everyone holds still.
 *
 * Each visitor has its own spot, chosen (and checked on a phone and a desktop) to stay clear of the
 * companion's face, the path, the care buttons, the sheet and the line between the camera and the companion;
 * they only roam a short way from it (`VISITOR_ROAM`), and the companion's walk map keeps clear of them.
 */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { VisitorId } from '@/game/rules/visitors';
import { mulberry32 } from '@/game/pet/wander';
import { groundHeight } from './island';
import { WORLD_TIME } from './foliage';
import { BENCH } from './layout';
import type { VisitorPlace } from './walkMap';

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
  /** Scenery that stays put while the animal moves (lily pads, the daisy). */
  fixed?: boolean;
  /** Turns with the head (the owl). */
  head?: boolean;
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
  const vis = new Float32Array(n * 2);
  const [px, py, pz] = o.pivot ?? [0, 0, 0];
  const ax = new THREE.Vector3(...(o.axis ?? [1, 0, 0])).normalize();
  for (let i = 0; i < n; i += 1) {
    col.set([c.r, c.g, c.b], i * 3);
    anim.set([o.anim ?? A.still, o.phase ?? 0, o.amp ?? 0, o.speed ?? 0], i * 4);
    pivot.set([px, py, pz], i * 3);
    axis.set([ax.x, ax.y, ax.z], i * 3);
    vis.set([o.fixed ? -1 : 0, o.head ? 1 : 0], i * 2);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aAnim', new THREE.BufferAttribute(anim, 4));
  g.setAttribute('aPivot', new THREE.BufferAttribute(pivot, 3));
  g.setAttribute('aAxis', new THREE.BufferAttribute(axis, 3));
  g.setAttribute('aVis', new THREE.BufferAttribute(vis, 2));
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

/** Extra lily pads the frog hops between (world offsets from its spot, inside the pond). */
export const FROG_PADS: readonly (readonly [number, number])[] = [
  [0, 0],
  [-0.24, 0.07],
  [-0.17, -0.13],
];

function frog(): Kit {
  const k = kit();
  const green = '#7ccf68';
  const ink = '#2f6a2c';
  // its own lily pad (with the notch) and two more to hop to, floating just above the pond; the pads stay put
  // while the frog hops (the CPU moves it, see `buildVisitors`)
  const spot = VISITOR_SPOTS.frog;
  FROG_PADS.forEach(([wx, wz], i) => {
    const c = Math.cos(spot.yaw);
    const sn = Math.sin(spot.yaw);
    const lx = (wx * c - wz * sn) / spot.scale;
    const lz = (wx * sn + wz * c) / spot.scale;
    const r = i === 0 ? 0.115 : 0.085 + i * 0.012;
    const pad = new THREE.CylinderGeometry(r, r, 0.012, 20, 1, false, 0.35 + i * 2.1, Math.PI * 2 - 0.7);
    pad.translate(lx, 0.006 - i * 0.001, lz);
    add(k, pad, { color: i === 0 ? '#5fb04a' : '#66b84f', ink: '#2c6a2b', fixed: true });
  });
  add(k, ball(0.07, [0, 0.062, 0], [1.2, 0.72, 1.0]), { color: green, ink });
  add(k, ball(0.056, [0, 0.05, 0.03], [1.05, 0.62, 0.85]), { color: '#eef6c4' });
  for (const s of [-1, 1]) {
    add(k, ball(0.028, [s * 0.04, 0.108, 0.03]), { color: green, ink });
    add(k, ball(0.036, [s * 0.072, 0.032, -0.012], [0.65, 0.5, 1.25]), { color: '#66b957', ink });
    add(k, ball(0.017, [s * 0.046, 0.022, 0.066], [1, 0.7, 1.2]), { color: '#66b957', ink });
    add(k, ball(0.012, [s * 0.06, 0.075, 0.058], [1, 0.7, 0.5]), { color: '#ffb0b8' });
  }
  eyes(k, 0.042, 0.114, 0.05, 0.016);
  return k;
}

function owl(): Kit {
  const k = kit();
  const brown = '#b08562';
  const dark = '#8a6448';
  const ink = '#4e3422';
  // (its face, eyes, beak and ear tufts turn together: the owl looks about from its perch)
  const head: Partial<PartOpts> = { head: true };
  add(k, ball(0.075, [0, 0.092, 0], [1, 1.22, 0.95]), { color: brown, ink });
  add(k, ball(0.06, [0, 0.078, 0.034], [0.9, 1.05, 0.6]), { color: '#f1ddb9' });
  for (const s of [-1, 1]) {
    add(k, ball(0.036, [s * 0.029, 0.148, 0.05], [1, 1, 0.5]), { color: '#f8ecd6', ...head });
    add(k, ball(0.046, [s * 0.072, 0.088, -0.006], [0.36, 1, 0.82]), { color: dark, ink });
    add(k, cone(0.016, 0.042, [s * 0.045, 0.2, -0.004], [0, 0, -s * 0.38]), { color: dark, ink, ...head });
    add(k, ball(0.013, [s * 0.024, 0.01, 0.05], [1.2, 0.6, 1.2]), { color: '#f2a83b' });
    // eyelids: hidden (scaled to nothing) until a blink closes them over the eye
    add(k, ball(0.021, [s * 0.029, 0.152, 0.073], [1, 1, 0.75]), { color: '#a27a59', anim: A.blink, pivot: [s * 0.029, 0.152, 0.073], speed: 1 / 3.8, phase: 0.3, ...head });
  }
  eyes(k, 0.029, 0.152, 0.068, 0.0185, head);
  add(k, cone(0.012, 0.026, [0, 0.128, 0.083], [Math.PI * 0.78, 0, 0]), { color: '#f2a83b', ...head });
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
  // a daisy to sit on (it stays put while the ladybug crawls about on it)
  add(k, rod(0.007, 0.006, 0.12, [0, 0, 0]), { color: '#5aa043', fixed: true });
  const leaf = ball(0.026, [0, 0, 0], [1, 0.22, 2]);
  leaf.rotateY(0.8);
  leaf.translate(0.022, 0.035, 0.0);
  add(k, leaf, { color: '#6fbf54', ink: '#2f6a2c', inkScale: 0.6, fixed: true });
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
  add(k, mergeGeometries(petals)!, { color: '#fff7ea', ink: '#a8956c', inkScale: 0.5, fixed: true });
  const center = ball(0.02, [0, 0, 0], [1, 0.45, 1]);
  center.rotateX(tilt);
  center.translate(0, 0.126, 0);
  add(k, center, { color: '#ffd23f', fixed: true });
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

/** How far each visitor gets about from its spot, and how much room its body takes (the companion keeps clear). */
export const VISITOR_ROAM: Record<VisitorId, number> = { frog: 0.25, owl: 0, hedgehog: 0.1, songbird: 0.09, bunny: 0.2, ladybug: 0.035, snail: 0.08 };
const VISITOR_BODY: Record<VisitorId, number> = { frog: 0.12, owl: 0.1, hedgehog: 0.13, songbird: 0.08, bunny: 0.12, ladybug: 0.1, snail: 0.1 };

/** Where today's visitors sit and the room they take, for the companion's walk map (pure). */
export function visitorPlaces(ids: readonly VisitorId[]): VisitorPlace[] {
  return ids.map((id) => {
    const s = VISITOR_SPOTS[id];
    const perch = id === 'owl' || id === 'songbird' ? 'bench' : id === 'frog' ? 'pond' : undefined;
    return { id, x: s.x, z: s.z, r: VISITOR_ROAM[id] + VISITOR_BODY[id], ...(perch ? { perch } : {}) } as VisitorPlace;
  });
}

/**
 * Per-visitor placement (after the part motion): each moving vertex belongs to visitor `aVis.x` (−1: fixed scenery),
 * which the CPU moves (uVMove: offset + yaw about its spot), squashes (uVBase.w: height scale about its spot) and,
 * for head parts (`aVis.y`), turns the head (uVHead: pivot + yaw).
 */
const PLACE_PARS = /* glsl */ `
attribute vec2 aVis;
uniform vec4 uVMove[3];
uniform vec4 uVBase[3];
uniform vec4 uVHead[3];
vec3 tcYaw(vec3 v, float a) {
  float c = cos(a), s = sin(a);
  return vec3(c * v.x + s * v.z, v.y, -s * v.x + c * v.z);
}
vec3 tcPlace(vec3 p) {
  if (aVis.x < -0.5) return p;
  int i = int(aVis.x + 0.5);
  vec4 hd = uVHead[i];
  if (aVis.y > 0.5) p = hd.xyz + tcYaw(p - hd.xyz, hd.w);
  vec4 b = uVBase[i];
  vec4 m = uVMove[i];
  vec3 q = p - b.xyz;
  q.y *= b.w;
  q.xz *= inversesqrt(max(b.w, 0.3));
  return b.xyz + tcYaw(q, m.w) + m.xyz;
}
vec3 tcPlaceNormal(vec3 n) {
  if (aVis.x < -0.5) return n;
  int i = int(aVis.x + 0.5);
  if (aVis.y > 0.5) n = tcYaw(n, uVHead[i].w);
  return tcYaw(n, uVMove[i].w);
}
`;

interface PlaceUniforms {
  uVMove: { value: THREE.Vector4[] };
  uVBase: { value: THREE.Vector4[] };
  uVHead: { value: THREE.Vector4[] };
}

/** Vertex motion for a visitors material; `normals` also turns the shading normals with twitching/swaying parts. */
function animate(
  mat: THREE.Material,
  uniforms: { uTime: { value: number }; uMotion: { value: number } } & PlaceUniforms,
  key: string,
  normals = false,
) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uMotion = uniforms.uMotion;
    shader.uniforms.uVMove = uniforms.uVMove;
    shader.uniforms.uVBase = uniforms.uVBase;
    shader.uniforms.uVHead = uniforms.uVHead;
    let vs = VERTEX_PARS + PLACE_PARS + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = tcPlace(tcVisitor(transformed));');
    if (normals) vs = vs.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = tcPlaceNormal(tcRotate(objectNormal, aAxis, tcTurn()));');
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
  /** Each visitor gets about a little (CPU → uniforms); the owl looks at the companion when it comes by. */
  update: (dt: number, companionX: number, companionZ: number) => void;
  /** The companion waved hello: this visitor hops back (and turns to it). */
  react: (id: VisitorId) => void;
  /** Where a shown visitor is right now (world x/z), for QA. */
  where: (id: VisitorId) => { x: number; z: number } | null;
  /** Ids currently on the island. */
  readonly shown: readonly VisitorId[];
}

const TAU = Math.PI * 2;
const wrap = (a: number) => a - Math.round(a / TAU) * TAU;
const smooth = (u: number) => u * u * (3 - 2 * u);

/** One visitor's little life on the CPU (offsets are world units from its spot; yaw is relative to its spot's). */
interface Mover {
  id: VisitorId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  stretch: number;
  head: number;
  headTo: number;
  wait: number;
  /** A move in flight: from → to over `dur` in `hops` arcs of `height` (0 hops: a shuffle / glide). */
  moving: boolean;
  t: number;
  dur: number;
  hops: number;
  height: number;
  fromX: number;
  fromZ: number;
  toX: number;
  toZ: number;
  yaw0: number;
  yaw1: number;
  pad: number;
  /** Reaction hop to a hello (s since it started, −1 none). */
  react: number;
  phase: number;
}

const newMover = (id: VisitorId): Mover => ({
  id,
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  stretch: 1,
  head: 0,
  headTo: 0,
  wait: 1.5,
  moving: false,
  t: 0,
  dur: 1,
  hops: 0,
  height: 0,
  fromX: 0,
  fromZ: 0,
  toX: 0,
  toZ: 0,
  yaw0: 0,
  yaw1: 0,
  pad: 0,
  react: -1,
  phase: 0,
});

/** Reaction hop heights (a hello from the companion). */
const REACT_HOP: Record<VisitorId, number> = { frog: 0.1, owl: 0.025, hedgehog: 0.04, songbird: 0.06, bunny: 0.08, ladybug: 0.02, snail: 0.015 };

export function buildVisitors(): VisitorLayer {
  const vec4s = () => [new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0)];
  const uniforms = {
    uTime: WORLD_TIME,
    uMotion: { value: 1 },
    uVMove: { value: vec4s() },
    uVBase: { value: vec4s().map((v) => v.setW(1)) },
    uVHead: { value: vec4s() },
  };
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
  let movers: Mover[] = [];
  let last: readonly VisitorId[] | null = null;
  let reduced = false;
  const rng = mulberry32(20261130);
  const range = (a: number, b: number) => a + (b - a) * rng();

  /** Number each moving vertex with its visitor's slot (the cached per-visitor geometry carries 0 / −1). */
  const slotted = (geos: THREE.BufferGeometry[]): THREE.BufferGeometry => {
    const merged = mergeGeometries(geos)!;
    const vis = merged.getAttribute('aVis') as THREE.BufferAttribute;
    let at = 0;
    geos.forEach((g, slot) => {
      const n = g.getAttribute('position').count;
      for (let i = at; i < at + n; i += 1) if (vis.getX(i) > -0.5) vis.setX(i, slot);
      at += n;
    });
    merged.computeBoundingSphere();
    if (merged.boundingSphere) merged.boundingSphere.radius += 0.35; // they roam a little
    return merged;
  };

  /** Set a hop / shuffle from where it is to (x, z) (offsets), turning to face the way it goes. */
  const startMove = (m: Mover, x: number, z: number, dur: number, hops: number, height: number) => {
    const spot = VISITOR_SPOTS[m.id];
    m.moving = true;
    m.t = 0;
    m.dur = dur;
    m.hops = hops;
    m.height = height;
    m.fromX = m.x;
    m.fromZ = m.z;
    m.toX = x;
    m.toZ = z;
    m.yaw0 = m.yaw;
    const d = Math.hypot(x - m.x, z - m.z);
    m.yaw1 = d > 0.01 ? m.yaw + wrap(Math.atan2(x - m.x, z - m.z) - spot.yaw - m.yaw) : m.yaw + range(-0.5, 0.5);
  };

  /** Pick its next little outing (each kind in its own way). */
  const plan = (m: Mover) => {
    const roam = VISITOR_ROAM[m.id];
    const pick = (r: number) => {
      const a = rng() * TAU;
      const d = Math.sqrt(rng()) * r;
      return [Math.sin(a) * d, Math.cos(a) * d] as const;
    };
    switch (m.id) {
      case 'bunny': {
        const [x, z] = pick(roam);
        const hops = 2 + Math.floor(rng() * 2);
        startMove(m, x, z, hops * 0.3, hops, 0.045);
        m.wait = range(2.5, 6);
        break;
      }
      case 'frog': {
        if (rng() < 0.55) {
          let next = Math.floor(rng() * FROG_PADS.length);
          if (next === m.pad) next = (next + 1) % FROG_PADS.length;
          m.pad = next;
          const [x, z] = FROG_PADS[next]!;
          startMove(m, x, z, 0.45, 1, 0.09);
        } else {
          startMove(m, m.x, m.z, 0.38, 1, 0.05);
        }
        m.wait = range(4, 9);
        break;
      }
      case 'hedgehog': {
        const [x, z] = pick(roam);
        startMove(m, x, z, Math.max(1.2, Math.hypot(x - m.x, z - m.z) / 0.05), 0, 0);
        m.wait = range(12, 24);
        break;
      }
      case 'songbird': {
        const u = range(-roam, roam);
        if (rng() < 0.25) startMove(m, m.x, m.z, 0.7, 1, 0.07);
        else startMove(m, Math.cos(BENCH.rot) * u, -Math.sin(BENCH.rot) * u, 0.26, 1, 0.035);
        m.wait = range(2.5, 6);
        break;
      }
      case 'owl':
        m.headTo = range(-0.8, 0.8);
        m.wait = range(3, 7);
        break;
      default:
        m.wait = range(3, 6);
    }
  };

  const updateMover = (m: Mover, dt: number, cx: number, cz: number) => {
    const spot = VISITOR_SPOTS[m.id];
    m.y = 0;
    m.stretch = 1;
    // the snail creeps and the ladybug crawls all the time (with pauses); the others go on little outings
    if (m.id === 'snail') {
      const go = Math.max(0, Math.sin(m.phase * 0.35 + 0.6));
      m.phase += dt * (0.1 + 0.25 * go);
      const a = m.phase * 0.7;
      const r = VISITOR_ROAM.snail;
      const nx = Math.sin(a) * r;
      const nz = (Math.cos(a) - 1) * r * 0.6;
      if (Math.hypot(nx - m.x, nz - m.z) > 1e-5) m.yaw = wrap(Math.atan2(nx - m.x, nz - m.z) - spot.yaw);
      m.x = nx;
      m.z = nz;
    } else if (m.id === 'ladybug') {
      m.phase += dt * 0.5 * (0.4 + 0.6 * Math.max(0, Math.sin(m.phase * 0.3)));
      // on the daisy's face (tilted 0.5 toward +z in its own frame), a slow loop around the centre
      const r = VISITOR_ROAM.ladybug;
      const ux = Math.cos(spot.yaw);
      const uz = -Math.sin(spot.yaw);
      const vy = -Math.sin(0.5);
      const vh = Math.cos(0.5);
      const c = Math.cos(m.phase);
      const s2 = Math.sin(m.phase);
      m.x = r * (c * ux + s2 * vh * Math.sin(spot.yaw));
      m.z = r * (c * uz + s2 * vh * Math.cos(spot.yaw));
      m.y = r * s2 * vy;
    } else if (m.moving) {
      m.t += dt;
      const u = Math.min(1, m.t / m.dur);
      if (m.hops > 0) {
        const f = (u * m.hops) % 1;
        const k = m.hops > 1 ? u : smooth(u);
        m.x = m.fromX + (m.toX - m.fromX) * k;
        m.z = m.fromZ + (m.toZ - m.fromZ) * k;
        m.y += m.height * 4 * f * (1 - f) * (u < 1 ? 1 : 0);
        m.stretch = 1 + 0.12 * Math.sin(Math.PI * f) - 0.1 * Math.max(0, 1 - f * 8) - 0.1 * Math.max(0, f * 8 - 7);
        m.yaw = m.yaw0 + (m.yaw1 - m.yaw0) * smooth(Math.min(1, u * 3));
      } else {
        // a sleepy shuffle: tiny steps, a little waddle
        const k = smooth(u);
        m.x = m.fromX + (m.toX - m.fromX) * k;
        m.z = m.fromZ + (m.toZ - m.fromZ) * k;
        m.y += 0.006 * Math.abs(Math.sin(m.t * 16)) * (u < 1 ? 1 : 0);
        m.yaw = m.yaw0 + (m.yaw1 - m.yaw0) * smooth(Math.min(1, u * 2.5)) + 0.12 * Math.sin(m.t * 12) * (1 - u);
      }
      if (u >= 1) m.moving = false;
    } else {
      m.wait -= dt;
      if (m.wait <= 0) plan(m);
    }
    // the owl looks about from its perch, and at the companion whenever it comes near
    if (m.id === 'owl') {
      const dx = cx - (spot.x + m.x);
      const dz = cz - (spot.z + m.z);
      if (Math.hypot(dx, dz) < 1.8) m.headTo = Math.max(-1.2, Math.min(1.2, wrap(Math.atan2(dx, dz) - spot.yaw)));
      m.head += (m.headTo - m.head) * Math.min(1, dt * 6);
    }
    // a hello from the companion: a happy hop, turned toward it
    if (m.react >= 0) {
      m.react += dt;
      const u = Math.min(1, m.react / 0.42);
      m.y += REACT_HOP[m.id] * 4 * u * (1 - u);
      m.stretch *= 1 + 0.1 * Math.sin(Math.PI * u);
      if (m.id !== 'owl' && m.id !== 'ladybug' && m.id !== 'snail') {
        const want = wrap(Math.atan2(cx - (spot.x + m.x), cz - (spot.z + m.z)) - spot.yaw);
        m.yaw += wrap(want - m.yaw) * Math.min(1, dt * 8);
      }
      if (u >= 1) m.react = -1;
    }
  };

  const writeUniforms = () => {
    for (let i = 0; i < 3; i += 1) {
      const m = movers[i];
      const move = uniforms.uVMove.value[i]!;
      const base = uniforms.uVBase.value[i]!;
      const head = uniforms.uVHead.value[i]!;
      if (!m) {
        move.set(0, 0, 0, 0);
        base.w = 1;
        head.w = 0;
        continue;
      }
      const spot = VISITOR_SPOTS[m.id];
      const y = spot.y ?? groundHeight(spot.x, spot.z);
      const still = reduced;
      base.set(spot.x, y, spot.z, still ? 1 : m.stretch);
      move.set(still ? 0 : m.x, still ? 0 : m.y, still ? 0 : m.z, still ? 0 : m.yaw);
      head.set(spot.x, y, spot.z, still ? 0 : m.head);
    }
  };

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
      movers = next.map((id) => newMover(id));
      mesh.geometry.dispose();
      ink.geometry.dispose();
      const parts = next.map((id) => placed(id));
      mesh.geometry = parts.length ? slotted(parts.map((p) => p.body)) : new THREE.BufferGeometry();
      ink.geometry = parts.length ? slotted(parts.map((p) => p.ink)) : new THREE.BufferGeometry();
      mesh.visible = parts.length > 0;
      writeUniforms();
    },
    setReducedMotion: (r) => {
      if (r === reduced) return;
      reduced = r;
      uniforms.uMotion.value = r ? 0 : 1;
      writeUniforms();
    },
    update: (dt, cx, cz) => {
      if (!movers.length) return;
      if (!reduced) for (const m of movers) updateMover(m, Math.min(dt, 0.1), cx, cz);
      writeUniforms();
    },
    react: (id) => {
      const m = movers.find((x) => x.id === id);
      if (m && !reduced) m.react = 0;
    },
    where: (id) => {
      const m = movers.find((x) => x.id === id);
      if (!m) return null;
      const spot = VISITOR_SPOTS[id];
      return { x: spot.x + (reduced ? 0 : m.x), z: spot.z + (reduced ? 0 : m.z) };
    },
  };
}
