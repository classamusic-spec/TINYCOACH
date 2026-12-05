/**
 * Care props (care batch): the striped toy ball the play clip throws, and the snack a feed tosses to the companion.
 *
 * - **Kit look:** each prop is ONE merged, vertex-coloured mesh with its ink baked in as an inside-out hull in the same
 *   geometry (flipped winding, ink colour), so a prop is a single draw (+ its shadow) and costs nothing while hidden.
 *   Soft PBR like the world kit; rounded parts; the toy ball matches the dock's Play icon (a beach ball: six gores,
 *   cream between colours, a coral valve cap), tilted −20° in screen space and spinning about its pole as it flies.
 * - **The snack** comes from the eat clip's events (PetRig ACTIONS `eat` / `nibble`): 'snack' tosses it from the dock's
 *   side in an arc to the companion's mouth ('catch'), each 'munch' takes a bite (it shrinks, a few crumbs), 'gulp'
 *   finishes it, 'yum' gives a favorite its little heart burst. Calm (reduced motion or low stimulation: the cue's
 *   `calm`): it fades in by the mouth, then fades out after the nibble; no crumbs or hearts.
 * - The snack's shape and colours come from the snack's look (rules/snacks.ts); its geometry is built when a different
 *   snack is fed (a few ms) and the old one disposed. No per-frame allocation.
 * - (b6 care) **The watering can** is a kit prop too now (one merged, inked draw; it was five plain meshes with no ink),
 *   and plays here: it rises in beside the head, tips, pours on the crown and leaves.
 * - (b6 care) **Phones:** the phone camera frames Mallow at about 0.55–0.65 of its desktop size, so each prop grows by
 *   `carePropScale` (Mallow's height on screen against a desktop's, at most 1.5×), measured once as each prop starts
 *   (390×844 about 1.39×, 390×664 1.5×, a desktop 1×).
 *   The can, the toy and the snack's flight are placed by the camera (beside and above the head as the camera sees it,
 *   a little toward the lens), so they never stand behind the crown on the phone's turned, steeper view, and they keep
 *   clear of the form: the can and the toy stay above its full height (crown included), the snack is held further out
 *   as it grows.
 * Diagnostics: `info()` (WorldCanvas `__THREE_GAME_DIAGNOSTICS__.care`).
 */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PetRig } from '@/game/pet/PetRig';
import { snackById, type SnackId, type SnackLook } from '@/game/rules/snacks';
import type { VfxSystem } from '@/game/vfx/VfxSystem';
import type { SoundEventKey } from '@/sound/soundEvents';
import { snackCue } from './careCue';

/** Sounds for the eat clip's events (WorldCanvas maps rig events to sounds). */
export const CARE_RIG_SOUNDS: Readonly<Record<string, SoundEventKey>> = {
  munch: 'pet_munch',
  'munch-2': 'pet_munch',
  'munch-3': 'pet_munch',
  nibble: 'pet_munch',
  gulp: 'pet_gulp',
  yum: 'pet_giggle_soft',
};

export const INK = new THREE.Color('#3b2b33');
const INK_W = 0.0065;
/** Seconds the snack flies (the eat clip's 'catch' lands at 0.19 × 3.2 s). */
const FLIGHT = 0.6;
/** Seconds the toy plays (the play clip's length). */
const TOY_TIME = 2.4;
/** The toy ball's tilt on screen, as the dock icon has it (SVG's −20°: the top leans left, counter-clockwise). */
const TOY_TILT_DEG = -20;
/** The same turn about the camera's forward axis (three.js: positive is counter-clockwise on screen). */
const TOY_TILT = THREE.MathUtils.degToRad(-TOY_TILT_DEG);
/** The snack's size against its geometry (≈0.25 across in the world: a quarter of the companion's head). */
const SNACK_SIZE = 1.55;
/** Seconds a bite takes (the snack goes up to the mouth and back down to the hands). */
const BITE = 0.3;
/** Seconds the watering can's moment lasts (the water clip's 'water' event starts it). */
const CAN_TIME = 2.0;
/** The can's size against its geometry (the old can's 1.15). */
const CAN_SIZE = 1.15;
/** Frames after the world first draws before the props' programs compile ahead (about a second). */
const WARM_AFTER = 60;

/* ------------------------------------------------------------------ phones (b6 care) */

/**
 * Mallow's height on screen on a 1280×800 desktop Home (CSS px, the analytic pet box, Blossom at rest; measured
 * 231, taken a little under so a desktop never grows a prop by a few pixels of framing): the size the props were
 * drawn for.
 */
export const CARE_REF_PET_PX = 225;
/** The most a prop grows on a small view (so it stays in proportion with Mallow). */
export const CARE_PROP_MAX = 1.5;

/**
 * How much the care props grow for the size Mallow is shown at (`petPx`, its height on screen in CSS px): 1 at a
 * desktop's size or larger; smaller views win back three quarters of the size they lost (in log terms), at most 1.5×.
 * Measured on Home: 390×844 frames Mallow at 145 px → 1.39; 390×664 at 127 px → 1.5; 1280×800 at 231 px → 1.
 * No size (0, NaN, no view yet) → 1.
 */
export function carePropScale(petPx: number): number {
  if (!(petPx > 0) || !Number.isFinite(petPx)) return 1;
  return THREE.MathUtils.clamp(Math.pow(CARE_REF_PET_PX / petPx, 0.75), 1, CARE_PROP_MAX);
}

/** The snack grows a little less (it is held by the mouth: a bigger one would cover the face). */
export const snackScale = (k: number) => 1 + (Math.max(1, k) - 1) * 0.8;

/* ------------------------------------------------------------------ geometry kit */

type Painter = THREE.ColorRepresentation | ((p: THREE.Vector3, n: THREE.Vector3) => THREE.Color);
const tmpP = new THREE.Vector3();
const tmpN = new THREE.Vector3();
const tmpC = new THREE.Color();
const tmpQ = new THREE.Vector3();
const Z_AXIS = new THREE.Vector3(0, 0, 1);

/** Non-indexed position + normal + colour. */
export function bake(geo: THREE.BufferGeometry, paint: Painter): THREE.BufferGeometry {
  let g = geo;
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  if (g.index) g = g.toNonIndexed();
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  const pos = g.getAttribute('position');
  const nor = g.getAttribute('normal');
  const col = new Float32Array(pos.count * 3);
  const fixed = typeof paint === 'function' ? null : new THREE.Color(paint);
  for (let i = 0; i < pos.count; i += 1) {
    const c = fixed ?? (paint as (p: THREE.Vector3, n: THREE.Vector3) => THREE.Color)(tmpP.fromBufferAttribute(pos, i), tmpN.fromBufferAttribute(nor, i));
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (g !== geo) geo.dispose();
  return g;
}

/** The ink: the parts' surface pushed out along smooth normals, wound inside out, in ink. */
export function inkHull(body: THREE.BufferGeometry, width: number): THREE.BufferGeometry {
  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', body.getAttribute('position').clone());
  const welded = mergeVertices(shell, 1e-4);
  shell.dispose();
  welded.computeVertexNormals();
  const p = welded.getAttribute('position');
  const n = welded.getAttribute('normal');
  for (let i = 0; i < p.count; i += 1) p.setXYZ(i, p.getX(i) + n.getX(i) * width, p.getY(i) + n.getY(i) * width, p.getZ(i) + n.getZ(i) * width);
  const flat = welded.toNonIndexed();
  welded.dispose();
  const fp = flat.getAttribute('position');
  const fn = flat.getAttribute('normal');
  // flip each triangle's winding (and its normals), so the far side of the shell shows around the silhouette
  for (let i = 0; i < fp.count; i += 3) {
    for (const attr of [fp, fn]) {
      const x = attr.getX(i + 1);
      const y = attr.getY(i + 1);
      const z = attr.getZ(i + 1);
      attr.setXYZ(i + 1, attr.getX(i + 2), attr.getY(i + 2), attr.getZ(i + 2));
      attr.setXYZ(i + 2, x, y, z);
    }
  }
  for (let i = 0; i < fn.count; i += 1) fn.setXYZ(i, -fn.getX(i), -fn.getY(i), -fn.getZ(i));
  const col = new Float32Array(fp.count * 3);
  for (let i = 0; i < fp.count; i += 1) col.set([INK.r, INK.g, INK.b], i * 3);
  flat.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return flat;
}

/** Merge baked parts and their ink: the body first, then the hull (`bodyCount` vertices draw the body alone). */
export function assemble(parts: THREE.BufferGeometry[], ink = INK_W): { geometry: THREE.BufferGeometry; bodyCount: number } {
  const body = mergeGeometries(parts, false)!;
  for (const g of parts) g.dispose();
  const hull = inkHull(body, ink);
  const geometry = mergeGeometries([body, hull], false)!;
  const bodyCount = body.getAttribute('position').count;
  body.dispose();
  hull.dispose();
  geometry.computeBoundingSphere();
  return { geometry, bodyCount };
}

const col = (c: string) => new THREE.Color(c);
const easeOut = (k: number) => 1 - (1 - k) * (1 - k);
/** A soft vertical gradient (dark below, light above) over [y0, y1]. */
export const vgrad = (light: string, dark: string, y0: number, y1: number) => {
  const l = col(light);
  const d = col(dark);
  return (p: THREE.Vector3) => tmpC.copy(d).lerp(l, THREE.MathUtils.smoothstep(p.y, y0, y1));
};
/** Seeded little speckles: a dot colour where a fixed hash of the position says so. */
const speckle = (base: (p: THREE.Vector3, n: THREE.Vector3) => THREE.Color, dot: string, rate: number, scale = 90) => {
  const d = col(dot);
  return (p: THREE.Vector3, n: THREE.Vector3) => {
    const h = Math.abs(Math.sin(Math.floor(p.x * scale) * 12.9898 + Math.floor(p.y * scale) * 78.233 + Math.floor(p.z * scale) * 37.719) * 43758.5453) % 1;
    return h < rate ? tmpC.copy(d) : base(p, n);
  };
};
const lathe = (pts: [number, number][], segs = 24) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), segs);
const ball = (r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, detail = 3) => new THREE.IcosahedronGeometry(r, detail).scale(sx, sy, sz).translate(x, y, z);

/** A leaf blade: an almond outline, thin, rounded edges, lying in the xy plane (tip toward +y). */
export function blade(len: number, wid: number, thick: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(wid, len * 0.42, 0, len);
  s.quadraticCurveTo(-wid, len * 0.42, 0, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelThickness: thick * 0.5, bevelSize: thick * 0.45, bevelSegments: 2, curveSegments: 10 });
  g.translate(0, 0, -thick / 2);
  return g;
}

/**
 * The props' material: the world kit's soft PBR on vertex colours, with a little of the colour added back as light
 * (a vinyl toy's own glow), so a small prop held by the toon-shaded companion keeps its candy colours in any light.
 */
export function propMaterial(o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vColor.rgb * 0.24;',
    );
  };
  m.customProgramCacheKey = () => 'care-prop';
  return m;
}

/* ------------------------------------------------------------------ the toy ball */

/** The beach ball: six gores (coral, sunny, sky, each between cream), coral valve caps at both poles; pole along +y. */
export function buildToyBall(r = 0.13): { geometry: THREE.BufferGeometry; bodyCount: number } {
  const gores = ['#ff7d68', '#fff6e8', '#ffd23f', '#fff6e8', '#6fc6ee', '#fff6e8'];
  const cap = 0.2;
  const parts: THREE.BufferGeometry[] = [];
  gores.forEach((c, i) => {
    const g = new THREE.SphereGeometry(r, 6, 14, (i * Math.PI * 2) / 6, (Math.PI * 2) / 6, cap, Math.PI - 2 * cap);
    parts.push(bake(g, c));
  });
  parts.push(bake(new THREE.SphereGeometry(r, 18, 3, 0, Math.PI * 2, 0, cap), '#ff7d68'));
  parts.push(bake(new THREE.SphereGeometry(r, 18, 3, 0, Math.PI * 2, Math.PI - cap, cap), '#ff7d68'));
  // the valve: a little cream button on the top cap
  parts.push(bake(new THREE.CylinderGeometry(r * 0.12, r * 0.14, r * 0.12, 12).translate(0, r * 1.0, 0), '#fff6e8'));
  return assemble(parts, 0.0085);
}

/* ------------------------------------------------------------------ the watering can (b6 care) */

/**
 * The watering can, in the props' kit (one merged mesh, its ink baked in): a rounded mint barrel with a sunny band, a
 * leaf on its front (+z, toward the camera), a tapering spout up and out to +x with a cream rose, and a hoop handle
 * over the top. About 0.62 across at size 1 (the spout included), the barrel 0.34; `nozzle` is the rose's face.
 */
export function buildWateringCan(): { geometry: THREE.BufferGeometry; bodyCount: number; nozzle: THREE.Vector3 } {
  const parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, p: Painter) => parts.push(bake(g, p));
  // the barrel: a soft rounded bottom, a little belly, a shoulder and a rolled rim
  add(
    lathe([[0.0005, -0.13], [0.12, -0.13], [0.155, -0.118], [0.17, -0.08], [0.172, 0.04], [0.16, 0.1], [0.13, 0.128], [0.118, 0.134], [0.124, 0.142], [0.11, 0.148], [0.0005, 0.135]], 20),
    vgrad('#a6eadc', '#5fb3a6', -0.13, 0.13),
  );
  // a sunny band round the belly
  add(new THREE.TorusGeometry(0.173, 0.014, 4, 24).rotateX(Math.PI / 2).translate(0, -0.05, 0), '#ffd23f');
  // a leaf on the front (toward the camera), lying on the barrel
  add(blade(0.11, 0.05, 0.012).rotateZ(-0.5).translate(-0.01, -0.035, 0.168), (p) => (p.x + 0.01 - (p.y + 0.035) * 0.546 > 0 ? tmpC.set('#6cc25a') : tmpC.set('#4f9f45')));
  // the spout: a tapering tube from low on the side, up and out
  const spout = new THREE.CylinderGeometry(0.022, 0.038, 0.34, 10).rotateZ(-1.0).translate(0.25, 0.03, 0);
  add(spout, vgrad('#9fe3d6', '#5fb3a6', -0.08, 0.14));
  // the rose: a flared cap at the spout's end, its face cream with a few holes painted
  const rose = lathe([[0.0005, -0.012], [0.03, -0.012], [0.058, 0.024], [0.054, 0.03], [0.0005, 0.03]], 14);
  add(rose.rotateZ(-1.0).translate(0.392, 0.13, 0), (p) => {
    const q = tmpQ.set(p.x - 0.392, p.y - 0.13, p.z).applyAxisAngle(Z_AXIS, 1.0);
    if (q.y > 0.026) return Math.sin(q.x * 160) * Math.sin(q.z * 160) > 0.55 ? tmpC.set('#4f9d92') : tmpC.set('#fff6e8');
    return tmpC.set('#ff9e7a');
  });
  // the handle: a hoop over the top, back to front
  add(new THREE.TorusGeometry(0.105, 0.021, 6, 14, Math.PI).translate(-0.035, 0.12, 0), vgrad('#9fe3d6', '#5fb3a6', 0.1, 0.23));
  const { geometry, bodyCount } = assemble(parts, 0.009);
  // the rose's face, along the spout (−1.0 rad from up): where the water comes out
  const nozzle = new THREE.Vector3(0.392, 0.13, 0).add(new THREE.Vector3(0, 0.032, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), -1.0));
  return { geometry, bodyCount, nozzle };
}

/* ------------------------------------------------------------------ the snacks */

/**
 * One snack's parts, about 0.16 across, centred on the origin, presented to the camera (+z toward the viewer, a
 * little from above). `look` is rules/snacks.ts's.
 */
function snackParts(look: SnackLook): THREE.BufferGeometry[] {
  const { main, shade, accent, variant } = look;
  const parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, p: Painter) => parts.push(bake(g, p));
  switch (look.shape) {
    case 'drop': {
      // a teardrop lathe (round bottom, soft point on top)
      const tear = (h: number, r: number) =>
        lathe(
          Array.from({ length: 14 }, (_, i) => {
            const t = i / 13;
            const y = -r + t * (h + r);
            const a = Math.acos(Math.max(-1, Math.min(1, y / r)));
            const up = Math.min(1, Math.max(0, y / h));
            const round = y <= 0 ? Math.sin(a) * r : r * Math.pow(1 - up, 1.35) * (1 - 0.15 * up);
            return [Math.max(0.0005, round), y] as [number, number];
          }),
          20,
        );
      if (variant === 'three') {
        add(tear(0.07, 0.042).translate(-0.022, -0.012, 0), vgrad(accent, shade, -0.06, 0.06));
        add(tear(0.04, 0.026).translate(0.045, 0.03, -0.01), vgrad(accent, shade, -0.0, 0.08));
        add(tear(0.035, 0.022).translate(0.04, -0.042, 0.01), vgrad(accent, shade, -0.07, 0.0));
      } else {
        add(tear(0.09, 0.055).translate(0, -0.02, 0), vgrad(accent, shade, -0.07, 0.07));
      }
      break;
    }
    case 'cookie': {
      // a thick round cookie standing up to face you, glaze or flecks on its face
      const r = 0.078;
      const t = 0.026;
      const prof: [number, number][] = [[0.0005, -t / 2], [r - 0.012, -t / 2], [r - 0.002, -t / 2 + 0.006], [r, 0], [r - 0.002, t / 2 - 0.006], [r - 0.012, t / 2], [0.0005, t / 2]];
      const disc = lathe(prof, 28).rotateX(Math.PI / 2);
      const face = col(variant === 'sun' ? accent : main);
      const dough = col(main);
      const edge = col(shade);
      const paint =
        variant === 'sun'
          ? (p: THREE.Vector3) => (p.z > t / 2 - 0.002 && Math.hypot(p.x, p.y) < 0.036 ? tmpC.copy(face) : p.z > -t / 2 + 0.004 && p.z < t / 2 - 0.004 ? tmpC.copy(edge) : tmpC.copy(dough))
          : speckle((p) => (p.z > -t / 2 + 0.004 && p.z < t / 2 - 0.004 ? tmpC.copy(edge) : tmpC.copy(dough)), accent, 0.16, 70);
      add(disc, paint);
      if (variant === 'sun') {
        for (let i = 0; i < 8; i += 1) {
          const a = (i * Math.PI) / 4;
          add(ball(0.008, Math.cos(a) * 0.05, Math.sin(a) * 0.05, t / 2 + 0.002, 1, 1, 0.5, 1), accent);
        }
      }
      break;
    }
    case 'berry': {
      if (variant === 'strawberry') {
        const body = lathe(
          [[0.0005, -0.085], [0.018, -0.078], [0.04, -0.052], [0.058, -0.016], [0.064, 0.018], [0.054, 0.042], [0.03, 0.054], [0.0005, 0.056]],
          22,
        );
        add(body, speckle(vgrad(main, shade, -0.08, 0.05), '#fff3c4', 0.07, 60));
      } else {
        add(ball(0.066, 0, -0.01, 0, 1, 0.94, 1), vgrad(main, shade, -0.07, 0.06));
      }
      if (variant === 'crown') {
        // a blueberry's little star crown
        for (let i = 0; i < 5; i += 1) {
          const a = (i * Math.PI * 2) / 5;
          add(new THREE.ConeGeometry(0.009, 0.022, 6).rotateZ(-Math.PI / 2 + 0.5).rotateY(a).translate(Math.cos(a) * 0.012, 0.052, -Math.sin(a) * 0.012), accent);
        }
      } else {
        // a little green crown (four leaves) and a stem
        for (let i = 0; i < 4; i += 1) {
          const a = (i * Math.PI) / 2 + 0.4;
          add(blade(0.045, 0.018, 0.006).rotateX(-Math.PI / 2 + 0.35).rotateY(a).translate(0, 0.05, 0), accent);
        }
        add(new THREE.CylinderGeometry(0.005, 0.007, 0.04, 8).translate(0, 0.075, 0).rotateZ(-0.25), '#6b8a3a');
      }
      parts.forEach((g) => g.rotateX(0.35));
      break;
    }
    case 'cake': {
      if (variant === 'bun') {
        add(lathe([[0.0005, -0.04], [0.07, -0.04], [0.078, -0.028], [0.074, 0.0], [0.058, 0.03], [0.032, 0.048], [0.0005, 0.053]], 26), vgrad(main, shade, -0.04, 0.05));
        const clover = [0, 2.1, 4.2].map((a) => ball(0.014, Math.cos(a) * 0.012, 0.062, Math.sin(a) * 0.012, 1, 0.5, 1, 1));
        clover.forEach((g) => add(g, '#6cc25a'));
      } else if (variant === 'muffin') {
        add(lathe([[0.0005, -0.06], [0.05, -0.06], [0.062, 0.0], [0.0005, 0.0]], 16), (p) => (Math.sin(Math.atan2(p.z, p.x) * 8) > 0 ? tmpC.set(accent) : tmpC.set(shade).lerp(col(accent), 0.5)));
        for (const [x, y, z, r] of [[0, 0.03, 0, 0.05], [0.035, 0.012, 0.02, 0.035], [-0.035, 0.012, 0.02, 0.035], [0.02, 0.014, -0.034, 0.035], [-0.02, 0.014, -0.034, 0.035]] as const) {
          add(ball(r, x, y, z, 1, 0.85, 1, 2), vgrad(main, shade, -0.01, 0.07));
        }
      } else {
        add(lathe([[0.0005, -0.045], [0.07, -0.045], [0.075, -0.04], [0.075, 0.02], [0.07, 0.026], [0.0005, 0.026]], 26), (p) => (p.y > 0.018 ? tmpC.set('#f8e4bc') : tmpC.copy(col(main)).lerp(col(shade), THREE.MathUtils.smoothstep(-p.y, -0.02, 0.045))));
        for (let i = 0; i < 9; i += 1) {
          const a = i * 2.4;
          const rr = 0.012 + (i % 3) * 0.018;
          add(ball(0.007, Math.cos(a) * rr, 0.028, Math.sin(a) * rr, 1.5, 0.6, 0.9, 1), accent);
        }
      }
      parts.forEach((g) => g.rotateX(0.5));
      break;
    }
    case 'cup': {
      if (variant === 'bowl') {
        // a closed bowl whose top is the soup (painted), a little cloud floating in it
        const soup = col(main);
        const rim = vgrad('#fffaf0', '#e6d9c2', -0.04, 0.02);
        add(lathe([[0.0005, -0.045], [0.04, -0.045], [0.07, -0.015], [0.082, 0.02], [0.075, 0.026], [0.068, 0.014], [0.0005, 0.014]], 28), (p) =>
          p.y > 0.012 && Math.hypot(p.x, p.z) < 0.067 ? tmpC.copy(soup) : rim(p),
        );
        add(ball(0.016, -0.012, 0.018, 0.0, 1.4, 0.6, 1, 1), '#ffffff');
        add(ball(0.012, 0.006, 0.02, 0.004, 1.3, 0.6, 1, 1), '#ffffff');
      } else if (variant === 'glass') {
        add(lathe([[0.0005, -0.07], [0.042, -0.07], [0.05, 0.06], [0.046, 0.06], [0.038, -0.062], [0.0005, -0.062]], 22), main);
        add(lathe([[0.0005, -0.06], [0.036, -0.06], [0.043, 0.035], [0.0005, 0.035]], 22), accent);
        add(new THREE.CylinderGeometry(0.006, 0.006, 0.12, 8).rotateZ(-0.3).translate(0.02, 0.07, 0), '#ff8fb0');
      } else {
        const mug = variant === 'cocoa';
        const prof: [number, number][] = mug
          ? [[0.0005, -0.05], [0.05, -0.05], [0.054, 0.045], [0.048, 0.045], [0.044, -0.042], [0.0005, -0.042]]
          : [[0.0005, -0.04], [0.03, -0.04], [0.058, 0.0], [0.066, 0.035], [0.06, 0.035], [0.05, 0.002], [0.026, -0.032], [0.0005, -0.032]];
        add(lathe(prof, 24), mug ? (p: THREE.Vector3) => (Math.abs(p.y + 0.005) < 0.008 || Math.abs(p.y - 0.02) < 0.006 ? tmpC.set('#ff8f8f') : tmpC.set(main)) : vgrad(main, shade, -0.04, 0.03));
        add(new THREE.CircleGeometry(mug ? 0.045 : 0.056, 24).rotateX(-Math.PI / 2).translate(0, mug ? 0.036 : 0.026, 0), accent);
        add(new THREE.TorusGeometry(mug ? 0.026 : 0.02, 0.007, 8, 16).translate(mug ? 0.058 : 0.064, mug ? 0.0 : 0.012, 0), main);
        if (mug) {
          add(new THREE.BoxGeometry(0.022, 0.016, 0.022).rotateY(0.5).translate(-0.012, 0.044, 0.008), '#fffaf0');
          add(new THREE.BoxGeometry(0.02, 0.015, 0.02).rotateY(-0.3).translate(0.014, 0.043, -0.01), '#fffaf0');
        } else {
          add(new THREE.CylinderGeometry(0.075, 0.07, 0.008, 26).translate(0, -0.044, 0), vgrad(main, shade, -0.05, -0.04));
        }
      }
      parts.forEach((g) => g.rotateX(0.42).rotateY(-0.5));
      break;
    }
    case 'leaf': {
      const petal = variant === 'petal';
      const g = blade(0.15, petal ? 0.1 : 0.075, 0.012).translate(0, -0.075, 0);
      add(g, (p) => (Math.abs(p.x) < 0.004 && p.z > 0 && !petal ? tmpC.set(shade) : tmpC.copy(col(main)).lerp(col(shade), THREE.MathUtils.smoothstep(-p.y, -0.02, 0.08) * 0.45)));
      add(new THREE.CylinderGeometry(0.004, 0.005, 0.03, 6).translate(0, -0.09, 0), shade);
      parts.forEach((p) => p.rotateZ(-0.55));
      break;
    }
    case 'puff': {
      const lumps: [number, number, number, number][] = [[0, 0.01, 0.02, 0.05], [0.042, 0.004, 0, 0.04], [-0.042, 0.004, 0, 0.04], [0.022, 0.04, 0, 0.036], [-0.022, 0.04, 0, 0.036], [0, -0.03, 0.01, 0.04], [0.032, -0.026, 0.006, 0.032], [-0.032, -0.026, 0.006, 0.032]];
      for (const [x, y, z, r] of lumps) add(ball(r, x, y, z, 1, 1, 1, 2), vgrad(accent, shade, -0.07, 0.07));
      break;
    }
    case 'pod': {
      add(new THREE.CapsuleGeometry(0.03, 0.12, 6, 14).rotateZ(Math.PI / 2).scale(1, 0.85, 1), vgrad(main, shade, -0.03, 0.03));
      for (let i = 0; i < 4; i += 1) add(ball(0.019, -0.054 + i * 0.036, 0.014, 0.012, 1, 1, 1, 2), accent);
      parts.forEach((p) => p.rotateZ(0.35).rotateX(0.3));
      break;
    }
    case 'slice': {
      // a wedge (a slice of a round fruit): skin on the round side, flesh inside, seeds near the middle
      const melon = variant === 'melon';
      const R = 0.095;
      const half = melon ? 0.62 : 0.5;
      const wedge = new THREE.Shape();
      wedge.moveTo(0, 0);
      wedge.absarc(0, 0, R, -Math.PI / 2 - half, -Math.PI / 2 + half, false);
      wedge.lineTo(0, 0);
      const t = 0.026;
      const g = new THREE.ExtrudeGeometry(wedge, { depth: t, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.004, bevelSegments: 2, curveSegments: 18 });
      g.translate(0, R * 0.62, -t / 2);
      const skin = col(main);
      const pale = col('#e8f7d0');
      const flesh = col(accent);
      add(g, (p) => {
        const d = Math.hypot(p.x, p.y - R * 0.62);
        if (d > R - (melon ? 0.014 : 0.009)) return tmpC.copy(skin);
        if (melon && d > R - 0.025) return tmpC.copy(pale);
        return tmpC.copy(flesh);
      });
      const seeds = melon ? [[-0.022, -0.004], [0.022, -0.004], [0, 0.002], [-0.011, 0.02], [0.011, 0.02]] : [[-0.009, 0.028], [0.009, 0.028]];
      for (const [x, y] of seeds) add(ball(0.0055, x, y, t / 2 + 0.004, 0.7, 1.2, 0.5, 1), melon ? '#3a2a24' : '#6b4226');
      parts.forEach((p) => p.rotateZ(0.18).rotateX(-0.15));
      break;
    }
    case 'stick': {
      add(lathe([[0.0005, -0.085], [0.01, -0.075], [0.02, -0.02], [0.024, 0.05], [0.0005, 0.06]], 14), (p) => (Math.sin(p.y * 160) > 0.82 ? tmpC.set(shade) : tmpC.set(main)));
      for (const a of [-0.4, 0, 0.4]) add(blade(0.05, 0.016, 0.006).rotateZ(a).translate(0, 0.055, 0), accent);
      parts.forEach((p) => p.rotateZ(-0.7));
      break;
    }
    case 'jelly': {
      const prof: [number, number][] = [[0.0005, -0.045], [0.062, -0.045], [0.066, -0.035], [0.058, 0.0], [0.05, 0.025], [0.034, 0.045], [0.0005, 0.05]];
      const g = lathe(prof, 32);
      const p = g.getAttribute('position');
      for (let i = 0; i < p.count; i += 1) {
        const a = Math.atan2(p.getZ(i), p.getX(i));
        const k = 1 + 0.06 * Math.cos(a * 6) * THREE.MathUtils.smoothstep(p.getY(i), -0.045, 0.02);
        p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
      }
      g.computeVertexNormals();
      add(g, vgrad(accent, shade, -0.045, 0.05));
      add(new THREE.CylinderGeometry(0.085, 0.08, 0.008, 28).translate(0, -0.05, 0), '#fff4e4');
      parts.forEach((q) => q.rotateX(0.45));
      break;
    }
    case 'acorn': {
      add(ball(0.05, 0, -0.022, 0, 1, 1.2, 1, 3), speckle(vgrad(main, shade, -0.07, 0.02), '#fff1d6', 0.05, 70));
      add(lathe([[0.0005, 0.0], [0.058, 0.0], [0.06, 0.012], [0.048, 0.034], [0.0005, 0.04]], 22).translate(0, 0.008, 0), (p) => (Math.sin(p.x * 140 + p.y * 140) > 0.6 || Math.sin(p.x * 140 - p.y * 140) > 0.6 ? tmpC.set('#a9744a') : tmpC.set(accent)));
      add(new THREE.CylinderGeometry(0.005, 0.007, 0.03, 8).translate(0, 0.058, 0).rotateZ(-0.3), '#6b4226');
      parts.forEach((q) => q.rotateZ(0.2).rotateX(0.25));
      break;
    }
    default:
      add(ball(0.06), main);
  }
  return parts;
}

/** One snack's geometry: its parts and its ink, merged (the body first; `bodyCount` vertices draw it alone). */
export function buildSnackGeometry(look: SnackLook): { geometry: THREE.BufferGeometry; bodyCount: number } {
  return assemble(snackParts(look));
}

/** Crumbs for a bite: flakes for food, droplets for drinks and dew. */
const DRINKY = new Set(['drop', 'cup', 'jelly']);

/* ------------------------------------------------------------------ the props */

type SnackState = 'off' | 'fly' | 'held' | 'fade';

/** (b6 care) The camera's own axes on the lawn: right and toward the lens (both level), for placing props by the view. */
function viewAxes(cam: THREE.Camera, right: THREE.Vector3, toward: THREE.Vector3): void {
  right.setFromMatrixColumn(cam.matrixWorld, 0).setY(0);
  if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
  right.normalize();
  toward.setFromMatrixColumn(cam.matrixWorld, 2).setY(0);
  if (toward.lengthSq() < 1e-6) toward.set(0, 0, 1);
  toward.normalize();
}

export class CareProps {
  readonly group = new THREE.Group();
  private toyTilt = new THREE.Group();
  private toy: THREE.Mesh;
  private toyAnim = -1;
  private toySpin = 0;
  /** (b6 care) The view's prop scale, measured as the toy is thrown (carePropScale). */
  private toyK = 1;
  private toyR: number;
  /** (b6 care) The watering can (a kit prop: one inked draw) and its moment. */
  private can: THREE.Mesh;
  private canNozzle: THREE.Vector3;
  private canAnim = -1;
  private canK = 1;
  /** (b6 care) Which side of the head the can pours from this time (−1 left, 1 right; mirrored), latched at pour(). */
  private canDir = -1;
  /**
   * (b6 care) Pour from the right of the head: set by the director on wide screens, where Mallow's speech bubble sits up
   * and to the left of its head (ThoughtBubble.tsx, 640 px and wider) and the care's line arrives mid-pour; phones say
   * their lines in the lane under the HUD, so the can keeps the left there.
   */
  canRight = false;
  private snack: THREE.Mesh;
  private snackMat: THREE.MeshStandardMaterial;
  private snackId: SnackId | null = null;
  private snackLook: SnackLook | null = null;
  private bodyCount = 0;
  private state: SnackState = 'off';
  private t = 0;
  private bites = 0;
  /** Seconds since the last bite started (-1: none), and since it was caught. */
  private biteT = -1;
  private caughtT = -1;
  private fadeOutAt = -1;
  private favorite = false;
  private found = false;
  private calm = false;
  /** (b6 care) The view's prop scale for this snack (snackScale of carePropScale), measured as it is tossed. */
  private snackK = 1;
  private lastEvent = '';
  private from = new THREE.Vector3();
  private v1 = new THREE.Vector3();
  private v2 = new THREE.Vector3();
  private v3 = new THREE.Vector3();
  private right = new THREE.Vector3();
  private toward = new THREE.Vector3();
  private q = new THREE.Quaternion();
  private qTilt = new THREE.Quaternion();
  private axis = new THREE.Vector3();
  private yAxis = new THREE.Vector3(0, 1, 0);
  /**
   * (b6 care) Mallow's height on screen right now (CSS px; the director's pet box), read once as each prop starts:
   * a small view (a phone) grows the props (carePropScale). Unset (tests, no view): 1.
   */
  measure: (() => number) | null = null;
  private warmFrames = 0;
  /** The toy and the can drawn once with no colour, depth or shadow (pending, shown this frame): buffers go up ahead. */
  private warmDraw = false;
  private warmShown = false;

  constructor(private camera: THREE.Camera) {
    const toy = buildToyBall();
    this.toyR = 0.13;
    this.toy = new THREE.Mesh(toy.geometry, propMaterial({ roughness: 0.38 }));
    this.toy.name = 'care-toy-ball';
    this.toy.castShadow = true;
    this.toyTilt.add(this.toy);
    this.toyTilt.visible = false;
    const can = buildWateringCan();
    this.can = new THREE.Mesh(can.geometry, propMaterial({ roughness: 0.34 }));
    this.can.name = 'care-watering-can';
    this.canNozzle = can.nozzle;
    this.can.visible = false;
    this.snackMat = propMaterial({ roughness: 0.45, transparent: true, depthWrite: true });
    this.snack = new THREE.Mesh(new THREE.BufferGeometry(), this.snackMat);
    this.snack.name = 'care-snack';
    this.snack.castShadow = true;
    this.snack.visible = false;
    this.group.add(this.toyTilt, this.can, this.snack);
  }

  /**
   * (b6 care) Compile the props' programs ahead, once, about a second after the world first draws, so the first water,
   * play, snack or tuck-in never waits on a shader (the kit can's material is the props' own, where the old can's
   * standard materials were already compiled by the world: a 38 ms frame at 4× CPU on the first water). Stand-ins (a
   * prop's geometry with each material and its shadow setting; `extra`: the quilt's) are compiled against the real
   * scene's lights and fog, as the face fade's twins are; nothing is drawn with them.
   */
  warm(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, extra: THREE.Material[] = []): void {
    if (this.warmFrames > WARM_AFTER) return;
    this.warmFrames += 1;
    if (this.warmFrames <= WARM_AFTER) return;
    const stand = new THREE.Group();
    const mats: [THREE.Material, boolean][] = [[this.toy.material as THREE.Material, true], [this.can.material as THREE.Material, false], [this.snackMat, true], ...extra.map((m) => [m, false] as [THREE.Material, boolean])];
    for (const [m, cast] of mats) {
      const s = new THREE.Mesh(this.toy.geometry, m);
      s.castShadow = cast;
      stand.add(s);
    }
    try {
      void renderer.compileAsync(stand, camera, scene).catch(() => undefined);
    } catch {
      // (no compile ahead: a prop compiles on first use instead)
    }
    this.warmDraw = true;
  }

  /** (b6 care) The warm-up's one invisible frame: the toy's and the can's buffers reach the GPU before their first use. */
  private warmFrame(): void {
    if (this.warmShown) {
      this.warmShown = false;
      for (const m of [this.toy.material, this.can.material] as THREE.Material[]) {
        m.colorWrite = true;
        m.depthWrite = true;
      }
      this.toy.castShadow = true;
      if (this.toyAnim < 0) this.toyTilt.visible = false;
      if (this.canAnim < 0) this.can.visible = false;
    }
    if (!this.warmDraw || this.toyAnim >= 0 || this.canAnim >= 0) return;
    this.warmDraw = false;
    this.warmShown = true;
    for (const m of [this.toy.material, this.can.material] as THREE.Material[]) {
      m.colorWrite = false;
      m.depthWrite = false;
    }
    this.toy.castShadow = false;
    this.toyTilt.visible = true;
    this.can.visible = true;
  }

  /** (b6 care) The props' scale for the view right now (1 without a measure). */
  private viewScale(): number {
    return carePropScale(this.measure ? this.measure() : 0);
  }

  /** The play clip's 'ball' event: the toy flies (2.4 s). */
  throwToy(): void {
    this.toyAnim = 0;
    this.toySpin = 0;
    this.toyK = this.viewScale();
  }

  /** (b6 care) The water clip's 'water' event: the can rises in beside the head, pours on the crown and leaves (2 s). */
  pour(): void {
    this.canAnim = 0;
    this.canK = this.viewScale();
    this.canDir = this.canRight ? 1 : -1;
  }

  /** Rig events from the eat clip (and 'ball' from play, 'water' from water). True when this module handled it. */
  rigEvent(name: string, pet: PetRig, vfx: VfxSystem): boolean {
    switch (name) {
      case 'ball':
        this.throwToy();
        break;
      case 'water':
        this.pour();
        break;
      case 'snack':
        this.toss();
        break;
      case 'catch':
        if (this.state === 'fly') this.catchIt();
        break;
      case 'munch':
      case 'munch-2':
      case 'munch-3':
        this.bite(pet, vfx);
        break;
      case 'nibble':
        this.fadeOutAt = this.t + 0.45;
        break;
      case 'gulp':
        this.hideSnack();
        break;
      case 'yum':
        this.yum(pet, vfx);
        break;
      // (no 'catch' sound or particles: the squash says it)
      default:
        return false;
    }
    this.lastEvent = name;
    return true;
  }

  private toss() {
    const cue = snackCue;
    const id = cue.snack ?? 'berry';
    if (id !== this.snackId) {
      const look = snackById(id)?.look;
      if (!look) return;
      const built = buildSnackGeometry(look);
      this.snack.geometry.dispose();
      this.snack.geometry = built.geometry;
      this.bodyCount = built.bodyCount;
      this.snackId = id;
      this.snackLook = look;
    }
    this.favorite = cue.favorite;
    this.found = cue.found;
    this.calm = cue.calm;
    this.snackK = snackScale(this.viewScale());
    this.state = this.calm ? 'fade' : 'fly';
    this.t = 0;
    this.bites = 0;
    this.biteT = -1;
    this.caughtT = -1;
    this.fadeOutAt = this.calm ? 1.6 : -1;
    this.snack.visible = true;
    this.snack.scale.setScalar(0.001);
    this.snackMat.opacity = this.calm ? 0 : 1;
    // calm: no ink while it fades (the hull would show through the half-clear snack)
    this.snack.geometry.setDrawRange(0, this.calm ? this.bodyCount : Infinity);
  }

  private catchIt() {
    this.state = 'held';
    this.caughtT = 0;
  }

  private hideSnack() {
    this.state = 'off';
    this.snack.visible = false;
  }

  private bite(pet: PetRig, vfx: VfxSystem) {
    this.bites += 1;
    this.biteT = 0;
    if (this.state === 'fly') this.catchIt();
    if (this.calm || !this.snackLook) return;
    const at = this.mouth(pet, this.v3, 0.02);
    const look = this.snackLook;
    vfx.burst(DRINKY.has(look.shape) ? 'drop' : 'petal', at, { count: 3, color: [look.main, look.shade, look.accent], speed: 0.55, up: 0.25, gravity: -3.2, size: 0.045 * this.snackK, life: 0.75, spread: 0.6, radius: 0.04 });
  }

  private yum(pet: PetRig, vfx: VfxSystem) {
    if (this.calm) return;
    // just above the head (the crown's top on tall forms)
    const head = pet.root.localToWorld(this.v3.set(0, pet.height * 0.85, 0));
    if (this.favorite) {
      vfx.burst('heart', head, { count: this.found ? 8 : 4, color: ['#ff8fb0', '#ffb3c7', '#ff6f96'], speed: 1, up: 1.3, gravity: 0.6, size: this.found ? 0.17 : 0.14, life: 2.2, spread: 0.7 });
    } else {
      vfx.burst('sparkle', head, { count: 5, color: ['#fff6c8', '#ffffff', '#d8f5a8'], speed: 0.8, up: 0.8, gravity: 0.2, size: 0.08, life: 0.9, spread: 0.6 });
    }
  }

  /** The companion's mouth (world), a little in front of it (`forward`), and lower (`down`, its hands). Local units. */
  private mouth(pet: PetRig, out: THREE.Vector3, forward: number, down = 0): THREE.Vector3 {
    const y = pet.faceY - 0.06 - down;
    const r = pet.body ? pet.body.radiusAt(Math.max(0, y)) : 0.4;
    return pet.bodyGroup.localToWorld(out.set(0, y, r + forward));
  }

  update(dt: number, pet: PetRig, scale: number, reduced: boolean, vfx?: VfxSystem | null): void {
    this.warmFrame();
    this.updateToy(dt, pet, scale, reduced);
    this.updateCan(dt, pet, scale, vfx ?? null);
    if (this.state === 'off') return;
    this.t += dt;
    const t = this.t;
    // sized to the companion's head (a later form's wider head holds a bigger snack), at the form's scale; (b6 care)
    // a small view's snack is bigger, and held further out and lower, so it never sinks into the face
    const headR = pet.body ? pet.body.radiusAt(Math.max(0, pet.faceY)) : 0.48;
    const sk = this.snackK;
    const s = SNACK_SIZE * scale * Math.min(1.5, Math.max(0.9, headR / 0.48)) * sk;
    const cam = this.camera;
    // it faces you (a small playful tilt), spinning while it flies
    this.qTilt.setFromAxisAngle(this.axis.set(0, 0, 1), -0.25);
    this.snack.quaternion.copy(cam.quaternion).multiply(this.qTilt);
    // the mouth (a little in front of it) and the hands (lower, further out): it's caught at the mouth, held in the
    // hands, lifted to the mouth for each bite
    const mouth = this.mouth(pet, this.v1, 0.07 * sk);
    const hands = this.mouth(pet, this.v2, 0.13 * sk, 0.12 * sk);
    const held = this.v1;
    if (this.state === 'held' || this.state === 'fade') {
      const settle = this.caughtT >= 0 ? easeOut(Math.min(1, this.caughtT / 0.22)) : 1;
      const lift = this.biteT >= 0 ? Math.sin(Math.PI * Math.min(1, this.biteT / BITE)) * 0.85 : 0;
      held.lerp(hands, this.state === 'fade' ? 0.5 : settle * (1 - lift));
      if (this.caughtT >= 0) this.caughtT += dt;
      if (this.biteT >= 0) this.biteT = this.biteT + dt > BITE ? -1 : this.biteT + dt;
    }
    if (this.state === 'fly') {
      const k = Math.min(1, t / FLIGHT);
      if (t <= dt * 1.5) {
        // from the dock's side: up and to the right of the companion, a little toward you
        this.from.copy(mouth).add(this.v3.setFromMatrixColumn(cam.matrixWorld, 0).multiplyScalar(1.0 * scale)).addScaledVector(this.v2.setFromMatrixColumn(cam.matrixWorld, 1), 0.55 * scale);
      }
      const e = k < 1 ? 1 - Math.pow(1 - k, 2.2) : 1;
      // a quadratic arc: up over, then down into its hands
      const cx = (this.from.x + held.x) / 2;
      const cz = (this.from.z + held.z) / 2;
      const cy = Math.max(this.from.y, held.y) + 0.45 * scale;
      const m = 1 - e;
      this.snack.position.set(m * m * this.from.x + 2 * m * e * cx + e * e * held.x, m * m * this.from.y + 2 * m * e * cy + e * e * held.y, m * m * this.from.z + 2 * m * e * cz + e * e * held.z);
      this.q.setFromAxisAngle(this.axis.set(0.3, 0.2, 1).normalize(), (1 - e) * Math.PI * 3);
      this.snack.quaternion.multiply(this.q);
      const pop = Math.min(1, t / 0.14);
      this.snack.scale.setScalar(s * (pop < 1 ? pop * (1.15 - 0.15 * pop) : 1));
      if (k >= 1) this.catchIt();
    } else if (this.state === 'held') {
      this.snack.position.copy(held);
      // each bite leaves less (1 → 0.74 → 0.5 → 0.28), with a little squish as it's taken
      const left = [1, 0.74, 0.5, 0.28][Math.min(3, this.bites)]!;
      const squish = this.biteT >= 0 ? 1 - 0.12 * Math.sin(Math.PI * Math.min(1, this.biteT / BITE)) : 1;
      this.snack.scale.set(s * left * (2 - squish), s * left * squish, s * left);
      this.q.setFromAxisAngle(this.axis.set(0, 0, 1), 0.06 * Math.sin(t * 9));
      this.snack.quaternion.multiply(this.q);
    } else if (this.state === 'fade') {
      // calm: it appears by the mouth, stays for the nod, then fades away
      this.snack.position.copy(held);
      this.snack.scale.setScalar(s);
      const inA = Math.min(1, t / 0.35);
      const out = this.fadeOutAt >= 0 ? Math.min(1, Math.max(0, (t - this.fadeOutAt) / 0.4)) : 0;
      const a = inA * (1 - out);
      this.snackMat.opacity = a;
      this.snack.geometry.setDrawRange(0, a > 0.98 ? Infinity : this.bodyCount);
      if (out >= 1) this.hideSnack();
    }
    // the meal cut short (another reaction took over the clip, or the 4 s it can take have passed): no snack is left
    // floating in front of the companion
    const clip = pet.clip;
    if (t > 4 || (t > 0.1 && clip !== 'eat' && clip !== 'nibble' && this.state !== 'fade')) this.hideSnack();
  }

  private updateToy(dt: number, pet: PetRig, scale: number, reduced: boolean) {
    if (this.toyAnim < 0) return;
    this.toyAnim += dt;
    const k = this.toyAnim / TOY_TIME;
    const P = pet.root.position;
    const h = pet.height * scale;
    const g = this.toyTilt;
    g.visible = k < 1;
    // (b6 care) by the camera: side to side as you see it, a little toward you, and always above the form's full height
    // (crown included), so the bigger phone ball never meets the crown, the Blossom's ears or the halo
    const kk = this.toyK;
    const r = this.toyR * kk;
    viewAxes(this.camera, this.right, this.toward);
    const swing = 0.62 * Math.sqrt(kk);
    const near = 0.38 + r;
    const top = P.y + h + r + 0.02;
    let vx: number;
    let side: number;
    let up: number;
    let fwd = near;
    if (k < 0.85) {
      // keepy-uppy over its head, side to side
      const phase = k * Math.PI * 4;
      side = swing * Math.cos(phase);
      up = top + 0.42 * Math.sqrt(kk) * Math.abs(Math.sin(phase));
      g.scale.setScalar(kk);
      vx = -Math.sin(phase);
    } else {
      // then a big throw off to the side, shrinking into the distance
      const f = (k - 0.85) / 0.15;
      side = swing + f * 0.9;
      up = P.y + Math.max(0.13 * kk, (top - P.y) * (1 - f * f));
      fwd = near + f * 0.4;
      g.scale.setScalar(kk * (1 - f * 0.6));
      vx = 1;
    }
    g.position.copy(P).addScaledVector(this.right, side).addScaledVector(this.toward, fwd);
    g.position.y = up;
    // tilted −20° on screen; it rolls about its own pole the way it's travelling (gentler with reduced motion)
    this.qTilt.setFromAxisAngle(this.axis.set(0, 0, 1), TOY_TILT);
    g.quaternion.copy(this.camera.quaternion).multiply(this.qTilt);
    this.toySpin += dt * (reduced ? 3 : 9) * (0.6 + 0.4 * Math.abs(vx)) * (vx >= 0 ? 1 : -1);
    this.toy.rotation.set(0.35, this.toySpin, 0);
    if (k >= 1) {
      this.toyAnim = -1;
      g.visible = false;
      g.scale.setScalar(1);
    }
  }

  /**
   * (b6 care) The watering can: it rises in up and to the left of the head as the camera sees it (a little toward the
   * lens, so it is never behind the crown), tips its rose over the crown, pours (drops from the rose), tips back and
   * rises away. Its lowest point stays above the form's full height at the deepest tip, so it never meets the crown.
   */
  private updateCan(dt: number, pet: PetRig, scale: number, vfx: VfxSystem | null) {
    if (this.canAnim < 0) return;
    this.canAnim += dt;
    const k = this.canAnim / CAN_TIME;
    const g = this.can;
    g.visible = k < 1;
    const appear = Math.min(1, k / 0.15);
    const leave = k > 0.85 ? (k - 0.85) / 0.15 : 0;
    const P = pet.root.position;
    const h = pet.height * scale;
    // (a little smaller for the small early forms, so it stays in proportion: never bigger than it was on a desktop)
    const S = CAN_SIZE * this.canK * THREE.MathUtils.clamp(h / 1.7, 0.8, 1);
    const tip = THREE.MathUtils.smoothstep(k, 0.15, 0.3) * (1 - leave);
    viewAxes(this.camera, this.right, this.toward);
    // the pose at the deepest tip (−0.75 rad) puts the rose just above the crown's middle; the can turns about there
    const nz = this.canNozzle;
    const c = Math.cos(-0.75);
    const sn = Math.sin(-0.75);
    const roseX = (nz.x * c - nz.y * sn) * S;
    const roseY = (nz.x * sn + nz.y * c) * S;
    // (on the right it is the left pose mirrored across the head: its turn, its tip and its x flipped)
    const dir = this.canDir;
    const side = dir * (0.04 + roseX);
    const lift = h + 0.1 * S + 0.06 - roseY;
    g.position.copy(P).addScaledVector(this.right, side - dir * 0.06 * Math.sin(k * 6)).addScaledVector(this.toward, 0.22 * Math.sqrt(this.canK));
    g.position.y = P.y + lift + (1 - appear) * 0.4 + leave * 0.5;
    // it faces the camera (a three-quarter turn shows its front leaf), tipped about its own forward axis
    const yaw = Math.atan2(this.toward.x, this.toward.z);
    g.quaternion.setFromAxisAngle(this.yAxis, yaw - dir * 0.3).multiply(this.q.setFromAxisAngle(this.axis.set(0, 0, 1), dir * (0.15 + 0.6 * tip)));
    const sz = S * appear * (1 - leave * 0.5);
    g.scale.set(-dir * sz, sz, sz);
    if (vfx && k > 0.22 && k < 0.84 && Math.random() < dt * 60) {
      g.updateMatrixWorld();
      const nozzle = g.localToWorld(this.v3.copy(nz));
      vfx.burst('drop', nozzle, { count: 2, color: ['#9fe0ff', '#c9f0ff', '#ffffff'], speed: 0.6, up: -0.4, size: 0.07 * Math.sqrt(this.canK), life: 0.8, spread: 0.4, gravity: -5 });
    }
    if (k >= 1) {
      this.canAnim = -1;
      g.visible = false;
    }
  }

  /** QA / diagnostics. */
  /** b10 (Mallow's house): a care prop is out (the ball, the can or a snack): no visit to the cottage starts meanwhile. */
  get showing(): boolean {
    return this.toyTilt.visible || this.can.visible || this.snack.visible;
  }

  info() {
    return {
      toy: { visible: this.toyTilt.visible, kind: 'beach-ball', tiltDeg: TOY_TILT_DEG, spin: +this.toySpin.toFixed(2), scale: +this.toyK.toFixed(3) },
      can: { visible: this.can.visible, scale: +this.canK.toFixed(3), side: this.canDir > 0 ? 'right' : 'left' },
      snack: { visible: this.snack.visible, id: this.snackId, state: this.state, bites: this.bites, calm: this.calm, favorite: this.favorite, opacity: +this.snackMat.opacity.toFixed(2), scale: +this.snackK.toFixed(3) },
      lastEvent: this.lastEvent,
    };
  }
}

/* ------------------------------------------------------------------ Sunshine (b4 light) */

/** Seconds the Sunshine care moment lasts (the pet's 'sun' clip turns it toward the light meanwhile). */
export const SUNSHINE_TIME = 2.8;
const SUN_FADE_IN = 0.4;
const SUN_FADE_OUT = 0.9;
/** The beam: an open, slightly leaning cone of light behind the companion, and a warm pool of light on the grass. */
const BEAM_H = 4.6;
const BEAM_TOP = 0.46;
const BEAM_BOTTOM = 0.8;
const BEAM_LEAN = 0.2;
const POOL_R = 0.9;

/**
 * Sunshine (b4 light, audit 2026-12-02: "nearly invisible by day"). The old beam was a pale additive cylinder, and
 * adding light to a bright day sky barely changes it. Now one merged mesh (one draw while it shows, none otherwise):
 * - a leaning cone of light whose near wall is never drawn (it would veil the face), so the light falls behind and
 *   around the companion; its slow rays are a golden tint (premultiplied alpha: it warms a bright sky toward gold,
 *   which reads by day) plus an additive glow (which reads by night);
 * - a warm pool of light on the grass around its feet, with a soft bright ring;
 * - golden motes rising in it (VFX sparkles), and `glow` (0..1), which the director uses to warm the companion's own
 *   light while it basks.
 * Reduced motion or low stimulation (`calm`): the rays hold still, fewer motes, a little softer. No per-frame allocation.
 */
export class Sunshine {
  readonly mesh: THREE.Mesh;
  /** 0..1 how much it shines right now (the director warms the companion's light with it). */
  glow = 0;
  private t = -1;
  private readonly uniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uDay: { value: 1 },
    uCalm: { value: 0 },
  };
  private readonly mote = new THREE.Vector3();

  constructor() {
    const beam = new THREE.CylinderGeometry(BEAM_TOP, BEAM_BOTTOM, BEAM_H, 40, 1, true);
    beam.translate(0, BEAM_H / 2, 0);
    beam.rotateZ(BEAM_LEAN);
    const pool = new THREE.CircleGeometry(POOL_R, 48);
    pool.rotateX(-Math.PI / 2);
    pool.translate(0, 0.018, 0);
    const part = (g: THREE.BufferGeometry, v: number) => {
      g.setAttribute('aPart', new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(v), 1));
      return g;
    };
    const geo = mergeGeometries([part(beam, 0), part(pool, 1)])!;
    beam.dispose();
    pool.dispose();
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      // premultiplied: rgb is the tint × alpha plus the additive glow (src ONE, dst ONE − src alpha)
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `
        attribute float aPart;
        varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vPart;
        void main(){
          vUv = uv; vPart = aPart;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal);
          vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform float uOpacity; uniform float uDay; uniform float uCalm;
        varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vPart;
        void main(){
          vec3 gold = vec3(1.0, 0.72, 0.2);
          vec3 glow = vec3(1.0, 0.85, 0.52);
          float a; float add;
          if (vPart < 0.5) {
            // only the far wall: the near one would veil the companion's face
            if (gl_FrontFacing) discard;
            float along = smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.5, vUv.y);
            float facing = pow(abs(dot(normalize(vN), normalize(vV))), 1.4);
            float t = uTime * (1.0 - uCalm);
            float rays = 0.5 + 0.5 * sin(vUv.x * 31.4159 + t * 0.8) * sin(vUv.x * 12.566 - t * 0.45);
            float shape = along * facing * mix(rays, 0.75, 0.25);
            a = shape * (0.62 * uDay + 0.1);
            add = shape * (0.32 + 0.4 * (1.0 - uDay));
          } else {
            float r = length(vUv - 0.5) * 2.0;
            float pool = smoothstep(1.0, 0.2, r);
            float ring = smoothstep(0.62, 0.8, r) * smoothstep(1.0, 0.82, r);
            a = (pool * 0.34 + ring * 0.16) * (0.55 + 0.45 * uDay);
            add = pool * 0.3 + ring * 0.12;
          }
          a *= uOpacity;
          add *= uOpacity;
          gl_FragColor = vec4(gold * a + glow * add, a);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = 'sunshine';
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    // after the companion and the world, before the sky particles
    this.mesh.renderOrder = 2;
  }

  /** The care action: the beam fades in, holds while the companion basks, and fades out. */
  play(): void {
    this.t = 0;
    this.mesh.visible = true;
  }

  get active(): boolean {
    return this.t >= 0;
  }

  /**
   * Per frame: follow the companion (`at`, its feet; `size` ≈ its body width in world units), fade by the moment's
   * envelope, rays and motes. `night` 0..1 shifts it from a golden tint (day) to a glow (night).
   */
  update(dt: number, at: THREE.Vector3, size: number, night: number, calm: boolean, time: number, vfx: VfxSystem | null): void {
    if (this.t < 0) {
      this.glow = 0;
      return;
    }
    this.t += dt;
    const k = this.t;
    const env = Math.min(1, k / SUN_FADE_IN) * Math.min(1, Math.max(0, (SUNSHINE_TIME - k) / SUN_FADE_OUT));
    const e = env * env * (3 - 2 * env);
    this.glow = e;
    const u = this.uniforms;
    u.uOpacity.value = e * (calm ? 0.8 : 1);
    u.uDay.value = 1 - THREE.MathUtils.clamp(night, 0, 1);
    u.uCalm.value = calm ? 1 : 0;
    u.uTime.value = time;
    this.mesh.position.set(at.x, at.y, at.z - 0.12);
    this.mesh.scale.setScalar(Math.max(0.7, size));
    // golden motes rising through the light (a third as many when calm; VfxSystem keeps them still under reduced motion)
    if (vfx && e > 0.2 && Math.random() < dt * (calm ? 4 : 12)) {
      const s = Math.max(0.7, size);
      this.mote.set(at.x + (Math.random() - 0.5) * 0.9 * s, at.y + 0.25 + Math.random() * 1.5 * s, at.z + (Math.random() - 0.5) * 0.6 * s);
      vfx.burst('sparkle', this.mote, { count: 1, color: ['#ffd23f', '#ffbf2e', '#fff1a8'], speed: 0.3, up: 1, gravity: 0.2, size: 0.1, life: 1.3 });
    }
    if (k >= SUNSHINE_TIME) {
      this.t = -1;
      this.glow = 0;
      this.mesh.visible = false;
      u.uOpacity.value = 0;
    }
  }

  /** QA / diagnostics. */
  info() {
    return { active: this.active, t: +Math.max(0, this.t).toFixed(2), glow: +this.glow.toFixed(3), visible: this.mesh.visible };
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
