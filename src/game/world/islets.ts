/**
 * Islets (3D) — a little islet drifts close to the home island at 60, 90, 155, 190, 225 and 255 days you show up, at
 * any form (b4 arc; rules: game/rules/islets.ts, saved in stores/islandStore.ts). Each floats just past the island's
 * edge with its own landmark, joined to the rim by a rope-and-plank bridge, in the kit's vinyl-toy look (ART_BIBLE
 * "World": vertex colour, faceted rock strata like the island's cliff, puffy shapes; world kit, b4: the toon ramp and
 * painterly noise, no ink shells so each islet stays one light draw):
 *   Lantern rock (a tiny striped lighthouse) · Tea islet (a teapot cottage) · Wind-chime arch · Cloud orchard (puffy
 *   fruit trees, the meadow's own canopy helper) · Bell meadow (nodding bell flowers and a brass bell) · Star well.
 *
 * Draw cost: every islet, bridge and landmark is ONE merged mesh and ONE draw call (no shadow pass: they float outside
 * the sun's shadow box, and baked vertex shading grounds them). Lamps, windows and the well's stars glow at night through
 * a per-vertex channel; chimes and bells sway in the vertex shader; the newest islet rises (or, under reduced motion,
 * fades in through a dither) and its bridge is laid plank by plank, all in the vertex/fragment shader from per-slot
 * uniforms, so nothing allocates per frame.
 *
 * Where they float (`ISLET_SLOTS`): slot k holds the k-th islet that arrived, just past the rim at about the island's
 * own height (r ≈ 5, tops 0.15–0.3 above the lawn's edge), so each bridge is short and nearly level. They ring the back
 * and sides only (never between the camera and the companion), the first ones where a wide Home view sees them (left of
 * the big tree, between its trunk and the bench). A phone's Home view is the companion's clearing only (the HUD, the
 * trees and the care buttons fill the rest), so while the reveal card shows, Home's camera turns to look at the new
 * islet (islandsLayer.ts `frame`), and the Garden shows them all. Measured in renders; see the islands NOTES.
 *
 * Each bridge leaves the rim on the islet's side, stepping along the rim (an angled bridge) where a prop or a place's
 * own piece stands at the edge (the cottage, a bush, the fence, a giant bloom, a pine, a gem cluster).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { IsletId } from '@/game/rules/islets';
import { WIND, WORLD_TIME } from './foliage';
import { groundHeight } from './island';
import { ISLAND_R } from './layout';
import { noise3, seededRandom } from './noise';
import { INK, inkOf, inkShell, kitShade } from './kit';
import { glslColor, SEASON_UNIFORMS } from './palette';
import { ball, bloomHead, bakePart, emptyGeometry, Parts, pebble, post, puff, tag, tube, vgrad } from './islandsKit';
import type { VfxSystem } from '@/game/vfx/VfxSystem';

export const MAX_ISLETS = 6;

/** Where a slot's islet floats: centre (x, z), the height of its grassy top, its radius. */
export interface IsletSlot {
  x: number;
  z: number;
  top: number;
  r: number;
}

const slotAt = (deg: number, r: number, top: number, radius: number): IsletSlot => {
  const a = (deg * Math.PI) / 180;
  return { x: +(Math.cos(a) * r).toFixed(3), z: +(Math.sin(a) * r).toFixed(3), top, r: radius };
};

/**
 * Where each arrival floats, by azimuth around the island (0° = +x, −90° = straight back): behind the bench (wide Home
 * views see it between the big tree's trunk and the companion; the Garden behind the companion), the back-left, behind
 * the blossom tree, the far left, further back on the left, and the left past the pond — a little archipelago on the
 * Garden view's open side (the right rim is the cottage's, the fence's and a bush's). Never in front of the island,
 * where an islet would stand between the camera and the companion.
 */
export const ISLET_SLOTS: readonly IsletSlot[] = [
  slotAt(-104, 5.2, 0.3, 0.74),
  slotAt(-146, 5.05, 0.22, 0.72),
  slotAt(-76, 5.35, 0.32, 0.72),
  slotAt(-170, 5.1, 0.16, 0.7),
  slotAt(-126, 5.45, 0.34, 0.7),
  slotAt(156, 5.2, 0.14, 0.7),
];

/** What stands at the island's rim in every place (a bridge steps along the rim around it): x, z, reach. */
const RIM_PROPS: readonly (readonly [number, number, number])[] = [
  [2.05, -1.95, 1.05], // the cottage and its pad (the greenhouse stands there too)
  [-2.7, 0.6, 0.6],
  [2.75, 1.25, 0.68],
  [-1.125, -2.9, 0.4],
  [2.95, -0.5, 0.55], // bushes
  [-1.05, -2.15, 0.42], // bench
  // (b6) the back rim behind the bench's right end, where a bush stood until it moved back off the bench: the first
  // islet's bridge keeps landing right of it, clear of the mitten and the whistle on the rim
  [-0.9, -2.6, 0.48],
];
/** The picket fence's arc on the right rim (radians). */
const FENCE_ARC: readonly [number, number] = [-0.2, 0.74];

/* ------------------------------------------------------------------ palette (kit colours: ART_BIBLE + island) */

const GRASS_A = new THREE.Color('#83c65c');
const GRASS_B = new THREE.Color('#a5d96c');
const GRASS_DARK = new THREE.Color('#5fa64a');
const TURF_TOP = new THREE.Color('#6eb252');
const TURF_UNDER = new THREE.Color('#4b8a3e');
const STRATA = ['#8d5d3c', '#a8744a', '#7a4f34', '#c08e5e', '#94603f', '#6c4630'].map((c) => new THREE.Color(c));
const MOSS = new THREE.Color('#5a8f3e');
const WOOD = '#a8794e';
const WOOD_DARK = '#7a5235';
const ROPE = '#dcc79c';
const STONE = '#dcd1c0';

/* ------------------------------------------------------------------ the islet itself */

/** The grassy top (a soft dome with a rolled rim), the turf lip and the faceted rock body hanging below. */
function isletBase(p: Parts, R: number, seed: number): { lip: THREE.BufferGeometry; rock: THREE.BufferGeometry } {
  // grassy top: a polar grid, domed, rolled down at the rim
  // (world b4 r2: 3 rings × 16 — the islets float past the rim, a few dozen pixels on a phone; phone triangle budget)
  const rings = 3;
  const segs = 16;
  const pos: number[] = [];
  const idx: number[] = [];
  const h = (x: number, z: number) => {
    const r = Math.hypot(x, z) / R;
    return 0.05 * (1 - r * r) - 0.06 * THREE.MathUtils.smoothstep(r, 0.78, 1) + (noise3(x * 3, 0, z * 3, seed) - 0.5) * 0.025;
  };
  pos.push(0, h(0, 0), 0);
  for (let i = 1; i <= rings; i += 1) {
    const r = (i / rings) * R;
    for (let j = 0; j < segs; j += 1) {
      const a = (j / segs) * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      pos.push(x, h(x, z), z);
    }
  }
  for (let j = 0; j < segs; j += 1) idx.push(0, 1 + ((j + 1) % segs), 1 + j);
  for (let i = 1; i < rings; i += 1) {
    const a0 = 1 + (i - 1) * segs;
    const b0 = 1 + i * segs;
    for (let j = 0; j < segs; j += 1) {
      const j1 = (j + 1) % segs;
      idx.push(a0 + j, a0 + j1, b0 + j1, a0 + j, b0 + j1, b0 + j);
    }
  }
  const top = new THREE.BufferGeometry();
  top.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  top.setIndex(idx);
  top.computeVertexNormals();
  const tmp = new THREE.Color();
  p.add(top, (v) => {
    const n = noise3(v.x * 2.2, 0, v.z * 2.2, seed + 3);
    tmp.copy(GRASS_A).lerp(GRASS_B, n);
    const r = Math.hypot(v.x, v.z) / R;
    return tmp.lerp(GRASS_DARK, THREE.MathUtils.smoothstep(r, 0.7, 1) * 0.55);
  });
  // turf lip (like the island's): a soft rolled edge, lighter on top
  const lip = new THREE.TorusGeometry(R - 0.03, 0.075, 3, segs);
  lip.rotateX(Math.PI / 2);
  lip.scale(1, 0.75, 1);
  lip.translate(0, -0.055, 0);
  p.add(lip, (v) => tmp.copy(TURF_UNDER).lerp(TURF_TOP, THREE.MathUtils.smoothstep(v.y, -0.1, -0.02)));
  const lipBaked = p.list[p.list.length - 1]!;
  // rock body: the island's cliff in miniature (faceted strata, moss at the top, darker toward the tip)
  const prof = [
    [1.03, -0.07],
    [1.0, -0.17],
    [0.93, -0.33],
    [0.8, -0.53],
    [0.62, -0.78],
    [0.43, -1.04],
    [0.24, -1.28],
    [0.08, -1.44],
    [0, -1.5],
  ].map(([r, y]) => new THREE.Vector2(r! * R, y! * (0.7 + R * 0.4)));
  // (b4 r2: a lathe faces outward when its profile climbs — bottom to top; listed top-down, the body was wound inside
  // out, so the far inner wall was what showed and an ink shell would have covered it)
  prof.reverse();
  let rock: THREE.BufferGeometry = new THREE.LatheGeometry(prof, 9);
  rock = rock.toNonIndexed();
  const rp = rock.getAttribute('position');
  for (let i = 0; i < rp.count; i += 1) {
    const x = rp.getX(i);
    const y = rp.getY(i);
    const z = rp.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 1e-3) continue;
    const below = THREE.MathUtils.smoothstep(-y, 0.12, 0.4);
    const k = (r + (noise3(x * 2.4, y * 2.6, z * 2.4, seed) - 0.5) * 0.22 * below) / r;
    rp.setXYZ(i, x * k, y + (noise3(x * 3.5, y, z * 3.5, seed + 9) - 0.5) * 0.06 * below, z * k);
  }
  p.add(
    rock,
    (v) => {
      const band = Math.floor((-v.y + noise3(v.x, v.y, v.z, seed + 5) * 0.25) * 5.2);
      tmp.copy(STRATA[((band % STRATA.length) + STRATA.length) % STRATA.length]!);
      if (v.y > -0.3) tmp.lerp(MOSS, THREE.MathUtils.smoothstep(v.y, -0.3, -0.12) * 0.85);
      return tmp.multiplyScalar(THREE.MathUtils.lerp(0.66, 1, THREE.MathUtils.smoothstep(v.y, -1.3, -0.25)));
    },
    { flat: true, jitter: 0.06, seed },
  );
  const rockBaked = p.list[p.list.length - 1]!;
  // a root and a vine hanging from under the lip
  const rand = seededRandom(seed);
  for (let i = 0; i < 2; i += 1) {
    const a = rand() * Math.PI * 2;
    const r0 = R * 0.9;
    const len = 0.35 + rand() * 0.35;
    const pts = [0, 0.33, 0.66, 1].map((t) => new THREE.Vector3(Math.cos(a + t * 0.2) * (r0 + 0.05 * Math.sin(t * Math.PI)), -0.16 - t * len, Math.sin(a + t * 0.2) * (r0 + 0.05 * Math.sin(t * Math.PI))));
    p.add(tube(pts, i === 0 ? 0.018 : 0.012, 6, 3), i === 0 ? '#6b4a30' : '#4f8f3c', { sway: i === 0 ? 0 : 0.3 });
  }
  return { lip: lipBaked, rock: rockBaked };
}

/** Small round tufts and a few tiny blooms on the islet's top, away from the landmark and the bridge's landing. */
function isletDressing(p: Parts, R: number, seed: number, avoid: readonly [number, number, number][]): void {
  const rand = seededRandom(seed + 17);
  const free = (x: number, z: number) => avoid.every(([ax, az, ar]) => Math.hypot(x - ax, z - az) > ar);
  const flowers = ['#ffb3c7', '#fff4e0', '#ffe27a', '#c9b3f2', '#9fd8f5'];
  let tufts = 0;
  let blooms = 0;
  for (let i = 0; i < 40 && (tufts < 3 || blooms < 3); i += 1) {
    const a = rand() * Math.PI * 2;
    const r = (0.35 + rand() * 0.5) * R;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (!free(x, z)) continue;
    if (tufts < 3) {
      // (b4 r2: a faceted tuft — 20 triangles, not 80; the vertex gradient carries its roundness at this size)
      p.add(ball(0.07 + rand() * 0.03, [x, 0.03, z], [1.2, 0.7, 1], 0), vgrad('#b9e486', '#6fb552', 0.0, 0.09));
      tufts += 1;
    } else {
      const stem = post(0.006, 0.005, 0.1, [x, 0.0, z], 3);
      p.add(stem, '#5aa043', { sway: 0.4 });
      const head = bloomHead(0.032, 5, [x, 0.1, z]);
      p.add(head.petals, flowers[blooms % flowers.length]!, { sway: 0.5 });
      p.add(head.eye, '#ffcf3a', { sway: 0.5 });
      blooms += 1;
    }
  }
}

/* ------------------------------------------------------------------ landmarks (local: origin on the top, +z faces the island) */

function lanternRock(p: Parts, seed: number): readonly [number, number, number][] {
  const L: [number, number] = [0.04, -0.2];
  // the "rock": a few faceted boulders round the lighthouse's foot
  for (const [x, z, r, s] of [
    [-0.28, -0.02, 0.13, 1],
    [0.3, -0.1, 0.11, 2],
    [-0.12, -0.42, 0.12, 3],
    [0.24, 0.16, 0.08, 4],
  ] as const) {
    p.add(pebble(r, [x, r * 0.25, z], seed + s, [1.1, 0.75, 1], s === 4 ? 0 : 1), '#b3a593', { flat: true, jitter: 0.08, seed: seed + s });
  }
  p.add(post(0.2, 0.19, 0.06, [L[0], 0, L[1]], 10), STONE, { flat: true, jitter: 0.05, seed });
  // the tower: white with two coral bands (stacked rings, so the stripes stay crisp), gently tapered
  const towerR = (y: number) => 0.162 - ((y - 0.06) / 0.6) * 0.05;
  const rings: [number, number, string][] = [
    [0.06, 0.2, '#fbf6ec'],
    [0.2, 0.31, '#ef7d72'],
    [0.31, 0.45, '#fbf6ec'],
    [0.45, 0.555, '#ef7d72'],
    [0.555, 0.66, '#fbf6ec'],
  ];
  for (const [y0, y1, c] of rings) {
    p.add(new THREE.CylinderGeometry(towerR(y1), towerR(y0), y1 - y0, 12, 1, true).translate(L[0], (y0 + y1) / 2, L[1]), c);
  }
  // door and a little window, facing the island
  p.add(new THREE.BoxGeometry(0.075, 0.12, 0.03).translate(L[0], 0.12, L[1] + 0.152), WOOD_DARK);
  p.add(new THREE.CylinderGeometry(0.0375, 0.0375, 0.03, 12, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).translate(L[0], 0.18, L[1] + 0.152), WOOD_DARK);
  p.add(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 12).rotateX(Math.PI / 2).translate(L[0], 0.4, L[1] + 0.13), '#ffe9a8', { glow: 0.7 });
  // gallery, railing, the lamp room and its roof
  p.add(new THREE.CylinderGeometry(0.165, 0.16, 0.026, 12).translate(L[0], 0.665, L[1]), '#3f6f78');
  p.add(new THREE.TorusGeometry(0.155, 0.008, 3, 14).rotateX(Math.PI / 2).translate(L[0], 0.715, L[1]), '#3f6f78');
  p.add(new THREE.CylinderGeometry(0.086, 0.086, 0.11, 10).translate(L[0], 0.733, L[1]), '#fff1b8', { glow: 1 });
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    p.add(post(0.008, 0.008, 0.11, [L[0] + Math.cos(a) * 0.088, 0.678, L[1] + Math.sin(a) * 0.088], 3), '#3f6f78');
  }
  p.add(new THREE.ConeGeometry(0.125, 0.12, 10).translate(L[0], 0.85, L[1]), '#e8665e');
  p.add(ball(0.026, [L[0], 0.92, L[1]], [1, 1, 1], 0), '#ffd25a', { glow: 0.3 });
  return [[L[0], L[1], 0.32]];
}

function teaIslet(p: Parts, seed: number): readonly [number, number, number][] {
  const T: [number, number] = [0, -0.16];
  const cream = '#fbf2df';
  const teal = '#6fbdb6';
  const body = new THREE.SphereGeometry(0.27, 16, 10).scale(1, 0.8, 1).translate(T[0], 0.2, T[1]);
  p.add(body, cream);
  // a painted teal belt round its middle (its own ring, so the edge stays crisp)
  p.add(new THREE.CylinderGeometry(0.274, 0.274, 0.06, 16, 1, true).translate(T[0], 0.2, T[1]), teal);
  // polka dots on the upper half
  const rand = seededRandom(seed);
  for (let i = 0; i < 6; i += 1) {
    const a = -1.2 + i * 0.55 + rand() * 0.2;
    const y = 0.28 + (i % 2) * 0.05;
    const rr = Math.sqrt(Math.max(0, 1 - ((y - 0.2) / 0.216) ** 2)) * 0.27;
    p.add(ball(0.022, [T[0] + Math.sin(a) * rr, y, T[1] + Math.cos(a) * rr], [1, 1, 0.4], 0), teal);
  }
  // lid, lid rim and knob
  p.add(new THREE.SphereGeometry(0.205, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1).translate(T[0], 0.37, T[1]), '#5bb0aa');
  p.add(new THREE.TorusGeometry(0.205, 0.018, 4, 16).rotateX(Math.PI / 2).translate(T[0], 0.372, T[1]), cream);
  p.add(ball(0.045, [T[0], 0.49, T[1]], [1, 0.9, 1], 1), '#f2c94c');
  // spout (with a curl of steam) and handle
  const spout = [new THREE.Vector3(0.21, 0.16, 0), new THREE.Vector3(0.31, 0.2, 0.02), new THREE.Vector3(0.38, 0.3, 0.03), new THREE.Vector3(0.42, 0.37, 0.03)].map((v) => v.add(new THREE.Vector3(T[0], 0, T[1])));
  p.add(tube(spout, 0.034, 8, 6), cream);
  p.add(new THREE.TorusGeometry(0.034, 0.012, 4, 10).rotateX(Math.PI / 2 - 0.5).translate(T[0] + 0.425, 0.378, T[1] + 0.03), teal);
  p.add(ball(0.034, [T[0] + 0.46, 0.45, T[1] + 0.03], [1, 1, 1], 1), '#ffffff', { sway: 0.6, glow: 0.05 });
  p.add(ball(0.026, [T[0] + 0.49, 0.52, T[1] + 0.02], [1, 1, 1], 0), '#ffffff', { sway: 0.9, glow: 0.05 });
  p.add(new THREE.TorusGeometry(0.1, 0.022, 5, 10, Math.PI).rotateZ(Math.PI / 2).translate(T[0] - 0.27, 0.22, T[1]), cream);
  // a round door and a round window, facing the island; two stepping stones
  p.add(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 12).rotateX(Math.PI / 2).scale(1, 1.25, 1).translate(T[0] - 0.02, 0.12, T[1] + 0.252), '#9a6a45');
  p.add(ball(0.009, [T[0] + 0.015, 0.11, T[1] + 0.27], [1, 1, 1], 0), '#f2c94c');
  p.add(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 10).rotateX(Math.PI / 2).translate(T[0] + 0.14, 0.27, T[1] + 0.2), '#ffe7a8', { glow: 1 });
  p.add(new THREE.TorusGeometry(0.05, 0.01, 3, 12).translate(T[0] + 0.14, 0.27, T[1] + 0.21), teal);
  p.add(pebble(0.05, [0.0, 0.0, 0.22], seed + 1, [1.4, 0.35, 1], 0), STONE, { flat: true, jitter: 0.05 });
  p.add(pebble(0.045, [0.06, 0.0, 0.36], seed + 2, [1.4, 0.35, 1], 0), STONE, { flat: true, jitter: 0.05 });
  return [[T[0], T[1], 0.34], [0.42, T[1], 0.12]];
}

function chimeArch(p: Parts, seed: number): readonly [number, number, number][] {
  const z0 = -0.2;
  const R0 = 0.28;
  p.add(post(0.045, 0.04, 0.12, [-R0, 0, z0], 8), STONE, { flat: true, jitter: 0.05, seed });
  p.add(post(0.045, 0.04, 0.12, [R0, 0, z0], 8), STONE, { flat: true, jitter: 0.05, seed: seed + 1 });
  // the arch itself (lilac, lighter at the crown) with a few leaves climbing it
  p.add(new THREE.TorusGeometry(R0, 0.034, 6, 20, Math.PI).translate(0, 0.12, z0), vgrad('#d9ccff', '#9f86e0', 0.15, 0.4));
  for (let i = 0; i < 6; i += 1) {
    const a = 0.25 + (i / 5) * (Math.PI - 0.5);
    const lx = Math.cos(a) * (R0 + 0.02);
    const ly = 0.12 + Math.sin(a) * (R0 + 0.02);
    const leaf = new THREE.IcosahedronGeometry(0.03, 0).scale(1.3, 0.55, 0.8).rotateZ(a).translate(lx, ly, z0 + 0.03);
    p.add(leaf, i % 2 ? '#7bc96b' : '#5fae4e', { sway: 0.25 });
  }
  // five chimes on strings, a little bell in the middle
  const cols = ['#cfe3f2', '#f6d97a', '#e9b8d8', '#bfe9d8', '#d6c8f5'];
  const lens = [0.12, 0.16, 0.2, 0.16, 0.13];
  [-0.15, -0.075, 0, 0.075, 0.15].forEach((x, i) => {
    const hook = 0.12 + Math.sqrt(Math.max(0, (R0 - 0.035) ** 2 - x * x));
    const len = lens[i]!;
    p.add(post(0.0035, 0.0035, 0.05, [x, hook - 0.05, z0], 3), '#8a7a66', { sway: 0.5 });
    if (i === 2) {
      p.add(new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(0.028, -0.006), new THREE.Vector2(0.036, -0.03), new THREE.Vector2(0.046, -0.055)], 8).translate(x, hook - 0.05, z0), '#f2c94c', { sway: 0.9 });
      p.add(ball(0.012, [x, hook - 0.11, z0], [1, 1, 1], 0), '#c9962a', { sway: 1 });
    } else {
      p.add(new THREE.CylinderGeometry(0.013, 0.013, len, 6).translate(x, hook - 0.05 - len / 2, z0), cols[i]!, { sway: 1 });
    }
  });
  // two blooms at the arch's feet
  for (const s of [-1, 1]) {
    const head = bloomHead(0.034, 5, [s * (R0 + 0.1), 0.08, z0 + 0.06]);
    p.add(post(0.006, 0.005, 0.08, [s * (R0 + 0.1), 0, z0 + 0.06], 4), '#5aa043', { sway: 0.3 });
    p.add(head.petals, s < 0 ? '#ffb3c7' : '#9fd8f5', { sway: 0.4 });
    p.add(head.eye, '#ffcf3a', { sway: 0.4 });
  }
  return [[0, z0, 0.42]];
}

function cloudOrchard(p: Parts, seed: number): readonly [number, number, number][] {
  const trees: [number, number, number, string, string][] = [
    [-0.3, -0.16, 1.0, '#ffffff', '#cfe0ee'],
    [0.3, -0.28, 0.92, '#fff6fb', '#ecc8dc'],
    [0.04, 0.12, 0.8, '#fbfffb', '#cfe8d6'],
  ];
  const fruit = ['#ffb48a', '#ff9fb6', '#c9b3f2', '#ffd36e'];
  const rand = seededRandom(seed);
  trees.forEach(([x, z, s, light, dark], i) => {
    p.add(new THREE.CylinderGeometry(0.026 * s, 0.045 * s, 0.46 * s, 6, 2).translate(x, 0.23 * s, z), '#8a5a36');
    // a cloud-pale puffy crown (the meadow canopy's recipe, lighter for a far islet)
    const crown = puff(seed + i * 7, 0.2 * s, 4, light, dark, 1);
    crown.translate(x, 0.5 * s, z);
    p.add(crown, null, { sway: 0.12 });
    for (let k = 0; k < 4; k += 1) {
      const a = rand() * Math.PI * 2;
      const fy = 0.44 * s + rand() * 0.1 * s;
      p.add(ball(0.03 * s, [x + Math.cos(a) * 0.17 * s, fy, z + Math.sin(a) * 0.15 * s], [1, 1, 1], 0), fruit[(i + k) % fruit.length]!, { sway: 0.12 });
    }
  });
  // a couple of fallen fruits in the grass
  p.add(ball(0.026, [-0.1, 0.02, 0.32], [1, 0.9, 1], 0), fruit[0]!);
  p.add(ball(0.024, [0.42, 0.02, 0.05], [1, 0.9, 1], 0), fruit[1]!);
  return trees.map(([x, z, s]) => [x, z, 0.24 * s] as [number, number, number]);
}

/** A bell (opening down): top at the origin, rim `r` wide at `-h`. */
const bell = (r: number, h: number) =>
  new THREE.LatheGeometry(
    [new THREE.Vector2(0, 0), new THREE.Vector2(r * 0.55, -h * 0.08), new THREE.Vector2(r * 0.72, -h * 0.45), new THREE.Vector2(r * 0.8, -h * 0.82), new THREE.Vector2(r, -h)],
    7,
  );

function bellMeadow(p: Parts, seed: number): readonly [number, number, number][] {
  const rand = seededRandom(seed);
  const colors = ['#cdb8ff', '#a6e1fb', '#fff8ec', '#ffc4d6'];
  const spots: [number, number][] = [
    [-0.36, -0.1],
    [-0.2, -0.3],
    [0.0, -0.4],
    [0.2, -0.32],
    [-0.08, -0.12],
    [0.12, -0.08],
    [0.36, -0.02],
    [-0.3, 0.14],
    [0.24, 0.18],
  ];
  spots.forEach(([x, z], i) => {
    const h = 0.16 + rand() * 0.1;
    const lean = (rand() - 0.5) * 0.06;
    const stem = [new THREE.Vector3(x, 0, z), new THREE.Vector3(x + lean, h * 0.6, z), new THREE.Vector3(x + lean * 2 + 0.03, h, z + 0.01)];
    p.add(tube(stem, 0.0075, 4, 3), '#6aa84f', { sway: 0.4 });
    p.add(new THREE.IcosahedronGeometry(0.03, 0).scale(1.5, 0.35, 0.8).rotateY(rand() * 3).translate(x, 0.015, z), '#7bc96b');
    const b = bell(0.05, 0.075).rotateX(0.55).rotateY(rand() * 0.6 - 0.3).translate(x + lean * 2 + 0.035, h + 0.004, z + 0.012);
    p.add(b, colors[i % colors.length]!, { sway: 1, glow: 0.18 });
  });
  // a little wooden post with a brass bell
  const bx = 0.32;
  const bz = -0.3;
  p.add(post(0.024, 0.02, 0.42, [bx, 0, bz], 8), WOOD);
  p.add(new THREE.BoxGeometry(0.13, 0.02, 0.02).translate(bx - 0.055, 0.41, bz), WOOD);
  p.add(post(0.003, 0.003, 0.04, [bx - 0.1, 0.37, bz], 3), '#8a7a66', { sway: 0.5 });
  p.add(bell(0.048, 0.06).translate(bx - 0.1, 0.372, bz), '#f2c94c', { sway: 0.7, glow: 0.1 });
  p.add(ball(0.012, [bx - 0.1, 0.302, bz], [1, 1, 1], 0), '#c9962a', { sway: 0.8 });
  return [[0, -0.1, 0.5]];
}

function starWell(p: Parts, seed: number): readonly [number, number, number][] {
  const W: [number, number] = [0, -0.14];
  // the round stone wall (a lathe ring), with a few bumpy stones on its face
  const wall = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.15, 0.0),
      new THREE.Vector2(0.235, 0.0),
      new THREE.Vector2(0.25, 0.06),
      new THREE.Vector2(0.24, 0.14),
      new THREE.Vector2(0.222, 0.165),
      new THREE.Vector2(0.16, 0.165),
      new THREE.Vector2(0.148, 0.13),
      new THREE.Vector2(0.15, 0.0),
    ],
    12,
  ).translate(W[0], 0, W[1]);
  p.add(wall, STONE, { flat: true, jitter: 0.1, seed });
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    p.add(pebble(0.04, [W[0] + Math.cos(a) * 0.245, 0.07 + (i % 2) * 0.04, W[1] + Math.sin(a) * 0.245], seed + i, [1.1, 0.8, 0.6], 0), i % 2 ? '#cbbfac' : '#e3d9c9', { flat: true, jitter: 0.06 });
  }
  // deep water full of little stars (they glow at night)
  p.add(new THREE.CircleGeometry(0.152, 18).rotateX(-Math.PI / 2).translate(W[0], 0.105, W[1]), '#2b3a7a', { glow: 0.3 });
  const star = (r: number) => {
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i += 1) {
      const a = Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 === 0 ? r : r * 0.45;
      if (i === 0) s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: r * 0.3, bevelEnabled: false }).center();
  };
  const rand = seededRandom(seed + 4);
  for (let i = 0; i < 6; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = 0.03 + rand() * 0.08;
    p.add(star(0.02 + rand() * 0.01).rotateX(-Math.PI / 2).rotateY(rand() * 3).translate(W[0] + Math.cos(a) * r, 0.112, W[1] + Math.sin(a) * r), '#fff1a8', { glow: 1 });
  }
  // two posts, a crossbar with a rope and a little bucket, and a pitched roof with a gold star
  for (const s of [-1, 1]) p.add(post(0.02, 0.018, 0.4, [W[0] + s * 0.2, 0.1, W[1]], 6), WOOD);
  p.add(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6).rotateZ(Math.PI / 2).translate(W[0], 0.42, W[1]), WOOD_DARK);
  p.add(post(0.003, 0.003, 0.12, [W[0], 0.3, W[1]], 3), ROPE, { sway: 0.4 });
  p.add(post(0.034, 0.03, 0.045, [W[0], 0.26, W[1]], 10), '#b07f52', { sway: 0.4 });
  for (const s of [-1, 1]) {
    p.add(new THREE.BoxGeometry(0.17, 0.016, 0.2).rotateZ(-s * 0.62).translate(W[0] + s * 0.07, 0.54, W[1]), '#6f8fd8', { flat: true, jitter: 0.04 });
  }
  p.add(star(0.04).translate(W[0], 0.65, W[1]), '#ffd25a', { glow: 0.6 });
  return [[W[0], W[1], 0.34]];
}

const LANDMARKS: Record<IsletId, (p: Parts, seed: number) => readonly [number, number, number][]> = {
  'lantern-rock': lanternRock,
  'tea-islet': teaIslet,
  'chime-arch': chimeArch,
  'cloud-orchard': cloudOrchard,
  'bell-meadow': bellMeadow,
  'star-well': starWell,
};

/* ------------------------------------------------------------------ the bridge */

export interface BridgeEnds {
  /** On the island's rim. */
  a: THREE.Vector3;
  /** On the islet's edge. */
  b: THREE.Vector3;
}

/**
 * Where a slot's bridge runs: from the island's rim on the islet's side onto the islet's near edge. The rim end steps
 * along the rim (up to ±36°) around props and this place's own pieces standing at the edge.
 */
export function bridgeEnds(slot: IsletSlot, pieces: readonly { x: number; z: number; r: number }[] = [], out: BridgeEnds = { a: new THREE.Vector3(), b: new THREE.Vector3() }): BridgeEnds {
  const a0 = Math.atan2(slot.z, slot.x);
  const ra = ISLAND_R - 0.22;
  const clear = (a: number) => {
    const x = Math.cos(a) * ra;
    const z = Math.sin(a) * ra;
    if (a > FENCE_ARC[0] && a < FENCE_ARC[1]) return false;
    for (const [px, pz, pr] of RIM_PROPS) if (Math.hypot(x - px, z - pz) < pr + 0.2) return false;
    for (const p of pieces) if (Math.hypot(x - p.x, z - p.z) < p.r + 0.22) return false;
    return true;
  };
  let a = a0;
  for (let step = 0; step <= 12; step += 1) {
    const da = (step * 3 * Math.PI) / 180;
    if (clear(a0 + da)) {
      a = a0 + da;
      break;
    }
    if (clear(a0 - da)) {
      a = a0 - da;
      break;
    }
  }
  out.a.set(Math.cos(a) * ra, 0, Math.sin(a) * ra);
  out.a.y = groundHeight(out.a.x, out.a.z) + 0.005;
  // the islet's edge facing the rim end
  const dx = out.a.x - slot.x;
  const dz = out.a.z - slot.z;
  const d = Math.hypot(dx, dz) || 1;
  const rb = slot.r - 0.14;
  out.b.set(slot.x + (dx / d) * rb, slot.top + 0.035, slot.z + (dz / d) * rb);
  return out;
}

/** A rope-and-plank bridge from a to b: sagging planks, two rope handrails, hangers and a post pair at each end. */
function bridge(p: Parts, ends: BridgeEnds, seed: number): void {
  const { a, b } = ends;
  const len = a.distanceTo(b);
  const dir = new THREE.Vector3().subVectors(b, a);
  const flat = new THREE.Vector3(dir.x, 0, dir.z).normalize();
  const side = new THREE.Vector3(-flat.z, 0, flat.x);
  const sag = 0.05 + len * 0.035;
  const at = (t: number, lift = 0, s = 0, extraSag = 0) =>
    new THREE.Vector3().lerpVectors(a, b, t).addScaledVector(side, s).setY(THREE.MathUtils.lerp(a.y, b.y, t) - (sag + extraSag) * 4 * t * (1 - t) + lift);
  const rand = seededRandom(seed);
  const n = Math.max(4, Math.round(len / 0.105));
  const yaw = Math.atan2(flat.x, flat.z);
  const woods = ['#c49464', '#b98a5c', '#cf9f6c', '#a8794e'];
  const planks: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i += 1) {
    const t = (i + 0.5) / n;
    const c = at(t);
    const ahead = at(Math.min(1, t + 0.02));
    const behind = at(Math.max(0, t - 0.02));
    const pitch = Math.atan2(ahead.y - behind.y, ahead.clone().setY(0).distanceTo(behind.clone().setY(0)));
    const plank = new THREE.BoxGeometry(0.3, 0.022, 0.078);
    plank.rotateY((rand() - 0.5) * 0.12);
    plank.rotateZ((rand() - 0.5) * 0.08);
    plank.rotateX(-pitch);
    plank.rotateY(yaw);
    plank.translate(c.x, c.y, c.z);
    planks.push(tag(bakePart(plank, woods[i % woods.length]!, { flat: true, jitter: 0.05, seed: seed + i }), 'aBridge', t));
  }
  p.list.push(...planks);
  // handrail ropes (sag a little more than the deck), with a hanger at every other plank
  for (const s of [-1, 1]) {
    const pts = Array.from({ length: 9 }, (_, k) => at(k / 8, 0.17, s * 0.165, 0.025));
    const rope = bakePart(tube(pts, 0.011, 8, 3), ROPE, { sway: 0.05 });
    // (each rope vertex knows how far along it is: it is laid with the planks)
    const pos = rope.getAttribute('position');
    const tt = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i += 1) {
      const v = new THREE.Vector3(pos.getX(i), 0, pos.getZ(i));
      tt[i] = THREE.MathUtils.clamp(v.sub(new THREE.Vector3(a.x, 0, a.z)).dot(flat) / Math.max(0.01, Math.hypot(b.x - a.x, b.z - a.z)), 0, 1);
    }
    rope.setAttribute('aBridge', new THREE.BufferAttribute(tt, 1));
    p.list.push(rope);
    for (let i = 2; i < n - 1; i += 4) {
      const t = i / n;
      const top = at(t, 0.17, s * 0.165, 0.025);
      const foot = at(t, 0.01, s * 0.14);
      const hanger = new THREE.CylinderGeometry(0.0045, 0.0045, top.distanceTo(foot), 3).translate(0, top.distanceTo(foot) / 2, 0);
      hanger.lookAt(new THREE.Vector3().subVectors(top, foot));
      hanger.rotateX(Math.PI / 2);
      hanger.translate(foot.x, foot.y, foot.z);
      p.list.push(tag(bakePart(hanger, ROPE), 'aBridge', t));
    }
  }
  // posts at both ends, with a rope knot on top
  for (const [end, t] of [
    [a, 0],
    [b, 1],
  ] as const) {
    for (const s of [-1, 1]) {
      const base = end.clone().addScaledVector(side, s * 0.175).addScaledVector(flat, t === 0 ? -0.03 : 0.03);
      const gy = t === 0 ? groundHeight(base.x, base.z) : end.y - 0.035;
      p.list.push(tag(bakePart(post(0.026, 0.022, 0.24, [base.x, gy - 0.02, base.z], 5), WOOD_DARK), 'aBridge', t));
      p.list.push(tag(bakePart(ball(0.03, [base.x, gy + 0.22, base.z], [1, 0.8, 1], 0), ROPE), 'aBridge', t));
    }
  }
}

/* ------------------------------------------------------------------ one islet, placed */

/**
 * One islet in world space: its base, dressing and landmark (facing the island), plus its bridge. Every vertex carries
 * `aIslet` (the slot) and `aBridge` (−1 on the islet, 0…1 along the bridge from the rim).
 */
export function buildIslet(id: IsletId, slot: IsletSlot, slotIndex: number, pieces: readonly { x: number; z: number; r: number }[] = [], seed = 1): THREE.BufferGeometry {
  const parts = new Parts();
  const s = seed * 97 + slotIndex * 13 + 5;
  const ends = bridgeEnds(slot, pieces);
  // the landmark faces the island's front lawn (and so the Home camera); the bridge lands on the edge facing the rim
  const yaw = Math.atan2(-slot.x, 3 - slot.z);
  const landing = new THREE.Vector3(ends.b.x - slot.x, 0, ends.b.z - slot.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), -yaw);
  const base = isletBase(parts, slot.r, s);
  // world (b4 r2): sticker ink on the islet's silhouette — the turf lip and the rock body — like the island's own cliff
  // and the distant islets (about 220 triangles an islet; the landmarks stay clean at this size)
  const keep = ['aGlow', 'aSway'] as const;
  const shells = [
    inkShell(base.lip, inkOf('#4b8a3e', 0.9), { width: INK.prop, keep }),
    inkShell(base.rock, inkOf('#7a4f34', 0.9), { width: INK.prop, keep }),
  ];
  const avoid = LANDMARKS[id](parts, s);
  isletDressing(parts, slot.r, s, [...avoid, [landing.x, landing.z, 0.3]]);
  const surf = tag(parts.merge(), 'aKitInk', 0);
  const local = mergeGeometries([surf, ...shells], false) ?? surf;
  if (local !== surf) surf.dispose();
  for (const sh of shells) sh.dispose();
  local.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(slot.x, slot.top, slot.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(1, 1, 1)));
  tag(local, 'aBridge', -1);
  const span = new Parts();
  bridge(span, ends, s);
  const deck = tag(span.merge(), 'aKitInk', 0);
  const out = mergeGeometries([local, deck], false) ?? emptyGeometry(['aBridge', 'aKitInk']);
  local.dispose();
  deck.dispose();
  tag(out, 'aIslet', slotIndex);
  return out;
}

/* ------------------------------------------------------------------ material */

export interface IsletUniforms {
  uRise: { value: number[] };
  uShow: { value: number[] };
  uBuild: { value: number[] };
  uBob: { value: number };
  uGlowK: { value: number };
}

/** The islets' one material: kit PBR + rise/bob/sway (vertex), bridge laying and dither fade (fragment), glow, frost. */
export function isletMaterial(): { material: THREE.MeshStandardMaterial; uniforms: IsletUniforms } {
  const uniforms: IsletUniforms = {
    uRise: { value: new Array(MAX_ISLETS).fill(1) },
    uShow: { value: new Array(MAX_ISLETS).fill(1) },
    uBuild: { value: new Array(MAX_ISLETS).fill(1) },
    uBob: { value: 0.035 },
    uGlowK: { value: 0.3 },
  };
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { uTime: WORLD_TIME, uWind: WIND, uFrost: SEASON_UNIFORMS.uFrost });
    shader.vertexShader =
      `attribute float aIslet;\nattribute float aBridge;\nattribute float aGlow;\nattribute float aSway;\n` +
      `uniform float uRise[${MAX_ISLETS}];\nuniform float uShow[${MAX_ISLETS}];\nuniform float uBuild[${MAX_ISLETS}];\n` +
      `uniform float uTime;\nuniform float uWind;\nuniform float uBob;\n` +
      `varying float vTcShow;\nvarying float vTcCut;\nvarying float vTcGlow;\nvarying float vTcUp;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        int tcS = int(aIslet + 0.5);
        // the islet rises from below (eased); its bridge's rim end stays put, the rest follows the islet
        float tcW = aBridge < 0.0 ? 1.0 : aBridge;
        float tcD = 1.0 - uRise[tcS];
        float tcPhase = aIslet * 1.7;
        transformed.y += (-2.6 * tcD * tcD + uBob * sin(uTime * 0.55 + tcPhase)) * tcW;
        transformed.x += sin(uTime * 2.1 + position.x * 3.0 + position.z) * 0.016 * aSway * uWind;
        transformed.z += cos(uTime * 1.7 + position.z * 3.0) * 0.01 * aSway * uWind;
        vTcShow = uShow[tcS];
        vTcCut = aBridge < 0.0 ? 0.0 : step(uBuild[tcS] + 0.0001, aBridge);
        vTcGlow = aGlow;
        vTcUp = normalize(mat3(modelMatrix) * objectNormal).y;`,
      );
    shader.fragmentShader =
      `uniform float uGlowK;\nuniform float uFrost;\nvarying float vTcShow;\nvarying float vTcCut;\nvarying float vTcGlow;\nvarying float vTcUp;\n` +
      `float tcBayer(vec2 p) { ivec2 q = ivec2(mod(p, 4.0)); int i = q.x + q.y * 4;\n` +
      `  float m[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);\n` +
      `  return (m[i] + 0.5) / 16.0; }\n` +
      shader.fragmentShader
        .replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>
          if (vTcCut > 0.5) discard;
          if (vTcShow < 0.999 && tcBayer(gl_FragCoord.xy) >= vTcShow) discard;`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          // winter: snow settles on whatever faces up (not on lamps and windows)
          diffuseColor.rgb = mix(diffuseColor.rgb, ${glslColor('#f4f8ff')}, uFrost * smoothstep(0.55, 0.92, vTcUp) * (1.0 - vTcGlow) * 0.8);`,
        )
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * vTcGlow * uGlowK;`);
    // world kit (batch 4): the kit's toon ramp and painterly noise; (b4 r2) ink shells on the lip and the rock body
    kitShade(shader);
  };
  material.customProgramCacheKey = () => 'islets-v1|kit|ink';
  material.userData.kitFade = true; // world (b4 r2): an islet fades between the camera and the companion's face
  return { material, uniforms };
}

/* ------------------------------------------------------------------ the layer */

/** Per-slot animation (seconds into its reveal; < 0 settled). */
interface SlotAnim {
  t: number;
  calm: boolean;
}

const RISE_S = 1.9;
const BUILD_FROM = 1.35;
const BUILD_S = 1.4;
const CALM_FADE_S = 1.0;
const SWAP_FADE_S = 0.45;

export interface IsletInfo {
  slot: number;
  id: IsletId;
  x: number;
  y: number;
  z: number;
  /** 0 (hidden) … 1 (risen, bridge laid). */
  shown: number;
}

type Footprint = { x: number; z: number; r: number };

/**
 * The islets around the home island. `set()` takes this person's arrived islets (in arrival order) and the place's own
 * pieces (their bridges step around them); on first sight they are simply there, later arrivals rise in and lay their
 * bridge (fade in under reduced motion). `update()` animates.
 */
export class IsletLayer {
  readonly mesh: THREE.Mesh;
  private uniforms: IsletUniforms;
  private ids: readonly IsletId[] = [];
  private pieces: readonly Footprint[] = [];
  private built = '';
  private seen = false;
  private anims: SlotAnim[] = Array.from({ length: MAX_ISLETS }, () => ({ t: -1, calm: false }));
  private swapT = -1;
  private readonly sparkleAt = new THREE.Vector3();
  /** Bumped on every rebuild (the walk map follows). */
  version = 0;
  /** QA: try other slot positions live (`isletSlots=` hook), null = ISLET_SLOTS. */
  private override: IsletSlot[] | null = null;

  constructor(private vfx?: VfxSystem) {
    const { material, uniforms } = isletMaterial();
    this.uniforms = uniforms;
    this.mesh = new THREE.Mesh(emptyGeometry(['aBridge', 'aIslet', 'aKitInk']), material);
    this.mesh.name = 'islets';
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = true;
    this.mesh.userData.dynamic = true;
    this.mesh.visible = false;
  }

  get count(): number {
    return this.ids.length;
  }

  slots(): readonly IsletSlot[] {
    return this.override ?? ISLET_SLOTS;
  }

  /** QA: place the slots elsewhere (null restores the table) and rebuild. */
  setSlots(slots: IsletSlot[] | null): void {
    this.override = slots;
    if (this.ids.length) this.rebuild();
  }

  /**
   * This person's islets (arrival order), in a place whose `pieces` stand at the rim. New arrivals rise in (fade in
   * with reduced motion); a different place (or another garden loaded) only re-lays the bridges and fades back in.
   */
  set(ids: readonly IsletId[], env: string, pieces: readonly Footprint[], reduced: boolean): void {
    const n = Math.min(MAX_ISLETS, ids.length);
    const key = `${env}|${ids.slice(0, n).join(',')}`;
    if (key === this.built) return;
    const before = this.ids.length;
    const sameStart = this.ids.every((id, i) => ids[i] === id);
    const placeOnly = this.seen && this.built.split('|')[1] === ids.slice(0, n).join(',');
    this.ids = ids.slice(0, n);
    this.pieces = pieces;
    this.built = key;
    this.rebuild();
    if (!this.seen) {
      // first sight: they are simply there
      this.seen = true;
      for (let i = 0; i < MAX_ISLETS; i += 1) this.settle(i);
      return;
    }
    if (placeOnly || !sameStart) {
      // a new place (the bridges step around its pieces) or another garden: a quick fade back in, no rising
      this.swapT = 0;
      for (let i = 0; i < MAX_ISLETS; i += 1) this.settle(i);
      for (let i = 0; i < n; i += 1) this.uniforms.uShow.value[i] = 0;
      return;
    }
    for (let i = before; i < n; i += 1) this.reveal(i, reduced);
  }

  /** Play slot `i`'s arrival (QA replays it too): it rises and lays its bridge, or fades in under reduced motion. */
  reveal(i: number, reduced: boolean): void {
    if (i < 0 || i >= MAX_ISLETS) return;
    const a = this.anims[i]!;
    a.t = 0;
    a.calm = reduced;
    const u = this.uniforms;
    u.uRise.value[i] = reduced ? 1 : 0;
    u.uShow.value[i] = 0;
    u.uBuild.value[i] = reduced ? 1 : 0;
  }

  private settle(i: number): void {
    this.anims[i]!.t = -1;
    this.uniforms.uRise.value[i] = 1;
    this.uniforms.uShow.value[i] = 1;
    this.uniforms.uBuild.value[i] = 1;
  }

  private rebuild(): void {
    const slots = this.slots();
    const geos = this.ids.map((id, i) => buildIslet(id, slots[i]!, i, this.pieces));
    const merged = geos.length ? (mergeGeometries(geos, false) ?? emptyGeometry(['aBridge', 'aIslet', 'aKitInk'])) : emptyGeometry(['aBridge', 'aIslet', 'aKitInk']);
    for (const g of geos) g.dispose();
    merged.computeBoundingSphere();
    // (vertices drop up to 2.6 below their place while an islet rises)
    if (merged.boundingSphere) merged.boundingSphere.radius += 2.8;
    this.mesh.geometry.dispose();
    this.mesh.geometry = merged;
    this.mesh.visible = this.ids.length > 0;
    this.version += 1;
  }

  /** Night 0..1 (lamps light up), reduced motion (no bob or sway), the frame's dt. */
  update(dt: number, night: number, reduced: boolean): void {
    const u = this.uniforms;
    u.uBob.value = reduced ? 0 : 0.035;
    // lamps and windows: a faint glow by day, warm at night (like the island's lanterns)
    u.uGlowK.value = 0.25 + THREE.MathUtils.smoothstep(night, 0.15, 0.7) * 1.9;
    if (this.swapT >= 0) {
      this.swapT += dt;
      const k = Math.min(1, this.swapT / SWAP_FADE_S);
      for (let i = 0; i < this.ids.length; i += 1) if (this.anims[i]!.t < 0) u.uShow.value[i] = k;
      if (k >= 1) this.swapT = -1;
    }
    const slots = this.slots();
    for (let i = 0; i < this.ids.length; i += 1) {
      const a = this.anims[i]!;
      if (a.t < 0) continue;
      const prev = a.t;
      a.t += dt;
      if (a.calm) {
        // reduced motion: a plain fade, islet and bridge together
        u.uShow.value[i] = Math.min(1, a.t / CALM_FADE_S);
        if (a.t >= CALM_FADE_S) this.settle(i);
        continue;
      }
      const r = Math.min(1, a.t / RISE_S);
      // ease out with a soft settle (it floats up and bobs into place)
      const c1 = 1.25;
      u.uRise.value[i] = Math.min(1.04, 1 + (c1 + 1) * Math.pow(r - 1, 3) + c1 * Math.pow(r - 1, 2));
      u.uShow.value[i] = Math.min(1, a.t / 0.5);
      u.uBuild.value[i] = THREE.MathUtils.clamp((a.t - BUILD_FROM) / BUILD_S, 0, 1);
      const slot = slots[i]!;
      if (this.vfx && prev < RISE_S * 0.8 && a.t >= RISE_S * 0.8) {
        this.vfx.burst('sparkle', this.sparkleAt.set(slot.x, slot.top + 0.6, slot.z), { count: 14, color: ['#fff6c8', '#ffffff', '#c9f0ff'], speed: 1.4, size: 0.12, life: 1.2 });
      }
      if (a.t >= BUILD_FROM + BUILD_S + 0.2) this.settle(i);
    }
  }

  /** Where each shown islet floats (diagnostics, the walk map's look-out spot). */
  info(out: IsletInfo[] = []): IsletInfo[] {
    out.length = 0;
    const slots = this.slots();
    this.ids.forEach((id, i) => {
      const s = slots[i]!;
      const a = this.anims[i]!;
      out.push({ slot: i, id, x: s.x, y: s.top, z: s.z, shown: a.t < 0 ? 1 : +Math.min(1, a.t / (BUILD_FROM + BUILD_S)).toFixed(2) });
    });
    return out;
  }

  /** The newest islet's slot (for Mallow's look-out spot), or null. */
  newest(): IsletSlot | null {
    return this.ids.length ? (this.slots()[this.ids.length - 1] ?? null) : null;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
