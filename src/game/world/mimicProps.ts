/**
 * "Do it together" (batch b7): the world's side of Mallow's small version of your task. `MimicKit` plays the mimic
 * clip the session wants (game/pet/mimicClips.ts, one play after another with a calm pause between) and shows the
 * clip's small props, in its hands or on the grass beside it, only while it mimics.
 *
 * - **The props** are the care kit's (world/careProps.ts): one merged, vertex-coloured mesh each with its ink baked in
 *   as an inside-out hull, the props' own material (one opaque program, the toy ball's, compiled ahead with the care
 *   props), no shadow pass. A dewdrop cup, a berry, a twig broom, three pebbles (the flat gray one, the one with a white
 *   stripe and the bean-shaped one), two piles of leaf-letters and the one being moved, the snail, an open leaf book, a
 *   leaf page and a petal pen, a little letter, a leaf canvas with dabs of paint and a petal brush. Each is 150–700
 *   triangles; a variant shows at most two meshes (≤ 2 draws, ≤ 1.1k triangles together: tests/unit/together-world).
 *   Marks, dabs and pebbles appear one by one through a draw range (no extra draws).
 * - **Built ahead:** every prop is built after two calm seconds of the world (a few ms, once), then drawn once with no
 *   colour and no depth so its buffers are on the GPU before the first session (as the tuck-in quilt is); a session
 *   already running when the app opens builds them at once.
 * - **Held** props follow the hands: the arm tips on the forms with arms, a point in front of the body on the seed and
 *   the Sprout (the cup lifts toward the mouth with the clip). **Ground** props stand beside it on the grass, turned
 *   with it, sized for the form (beyond its widest point). Every prop grows on phones by the care props' rule (b7
 *   fix-layout: all of it, up to 1.5×, as the care props do; it was 60 % of it).
 * - They scale in (0.25 s) when a mimic starts and out when anything else plays (a touch reaction, the tiny-step
 *   moment's beat) or the session ends. Reduced motion has no clip and no props; the seed has no props.
 * Diagnostics: `info()` (WorldCanvas `__THREE_GAME_DIAGNOSTICS__.together`). No per-frame allocation.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PetRig } from '@/game/pet/PetRig';
import type { VfxSystem } from '@/game/vfx/VfxSystem';
import {
  isMimicClip,
  letterHeld,
  letterMove,
  letterT,
  lettersMoved,
  marksShown,
  MIMIC_STYLE,
  pebblesShown,
  sipLift,
  sipTip,
  sweepSwing,
  writeBurst,
  type MimicAction,
} from '@/game/pet/mimicClips';
import { mimicRest, mimicSeconds, type MimicClip, type MimicVariant, type MimicWant } from '@/game/rules/together';
import { bake, carePropScale, inkHull, propMaterial, vgrad } from './careProps';

export type MimicPropId = 'cup' | 'berry' | 'broom' | 'pebbles' | 'letters' | 'letter-held' | 'snail' | 'book' | 'page' | 'letter' | 'canvas' | 'pen' | 'brush';

/** The props each variant shows (none for the clips that need none). */
export const MIMIC_PROPS: Readonly<Record<MimicVariant, readonly MimicPropId[]>> = {
  cup: ['cup'],
  berry: ['berry'],
  stretch: [],
  glow: [],
  sway: [],
  hum: [],
  rest: [],
  broom: ['broom'],
  pebbles: ['pebbles'],
  letters: ['letters', 'letter-held'],
  snail: ['snail'],
  read: ['book'],
  write: ['page', 'pen'],
  letter: ['letter', 'pen'],
  paint: ['canvas', 'brush'],
  wash: [],
};

export const MIMIC_PROP_IDS = [...new Set(Object.values(MIMIC_PROPS).flat())] as MimicPropId[];

/** Seconds of calm world before the props are built ahead. */
export const MIMIC_AHEAD = 2;
/** Seconds the props take to scale in or out. */
export const MIMIC_PROP_IN = 0.25;
/** (b7 fix-layout) While props are out, Mallow's size on screen is measured again this often (s)… */
const PROP_MEASURE_S = 0.5;
/** …and their scale eases to it at this rate (1/s: most of the way in about a second). */
const PROP_EASE = 2.5;
/** Seconds one play of the reduced-motion pose lasts (it only changes the face). */
export const MIMIC_STILL_SECONDS = 8;
/** The props' ink (local units, before their size below), a little under the care props' at their size. */
const INK_W = 0.0045;
/** From the broom's grip down to the end of its straw (local units). */
const BROOM_LEN = 0.7;
/** From the pen's (or brush's) top to its tip (local units). */
const PEN_LEN = 0.145;
/**
 * Each prop's size against Mallow (a form is about 1 tall): about twice life, so they read beside it on a phone
 * (measured on Home at 390×844, where Mallow is about 145 px tall).
 */
export const PROP_SIZE: Readonly<Record<MimicPropId, number>> = {
  cup: 2,
  berry: 2,
  broom: 1.4,
  pebbles: 2.2,
  letters: 2.1,
  'letter-held': 2.1,
  snail: 1.8,
  book: 2.3,
  page: 2.3,
  letter: 2.3,
  canvas: 2.3,
  pen: 2.2,
  brush: 2.2,
};

/**
 * (b7 fix-layout) How far a held prop reaches above the point it is held at, at its most tipped (local units, before its
 * size): the cup's rim and dewdrop as it tips to sip, the berry's leaves. Grown on phones, it is held lower by the extra.
 */
const HELD_REACH = { cup: 0.08, berry: 0.09 } as const;

/* ------------------------------------------------------------------ geometry */

type Painter = Parameters<typeof bake>[1];
const tmpC = new THREE.Color();
const lathe = (pts: [number, number][], segs: number) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), segs);
const ball = (r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, detail = 1) => new THREE.IcosahedronGeometry(r, detail).scale(sx, sy, sz).translate(x, y, z);

/** A flat leaf (an almond outline), lying in the xz plane, its tip toward −z; thin, no bevel (about 60 triangles). */
function leaf(len: number, wid: number, thick: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(wid, len * 0.45, 0, len);
  s.quadraticCurveTo(-wid, len * 0.45, 0, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 8 });
  // the shape is in xy (tip toward +y) and extruded along +z: lay it down, tip toward −z, centred on its middle
  g.translate(0, -len / 2, -thick / 2);
  g.rotateX(-Math.PI / 2);
  return g;
}

/** A thin stroke on a page (a flat ribbon along `pts`, in xz, a hair above it). */
function stroke(pts: [number, number][], width: number, y: number): THREE.BufferGeometry {
  const pos: number[] = [];
  for (let i = 0; i < pts.length - 1; i += 1) {
    const [x0, z0] = pts[i]!;
    const [x1, z1] = pts[i + 1]!;
    const dx = x1 - x0;
    const dz = z1 - z0;
    const l = Math.hypot(dx, dz) || 1;
    const nx = (-dz / l) * width;
    const nz = (dx / l) * width;
    pos.push(x0 - nx, y, z0 - nz, x0 + nx, y, z0 + nz, x1 + nx, y, z1 + nz, x0 - nx, y, z0 - nz, x1 + nx, y, z1 + nz, x1 - nx, y, z1 - nz);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

interface Piece {
  parts: THREE.BufferGeometry[];
  /** Its own ink width (0: none, e.g. marks drawn on a page). */
  ink: number;
}

export interface PropGeometry {
  geometry: THREE.BufferGeometry;
  /** Vertices after each piece (a draw range of `steps[n − 1]` shows the first n pieces). */
  steps: number[];
  tris: number;
}

/** Merge pieces in order, each followed by its own ink, so the first n pieces can be drawn alone. */
function assemblePieces(pieces: Piece[]): PropGeometry {
  const all: THREE.BufferGeometry[] = [];
  const steps: number[] = [];
  let count = 0;
  for (const pc of pieces) {
    const body = pc.parts.length === 1 ? pc.parts[0]! : mergeGeometries(pc.parts, false)!;
    if (pc.parts.length > 1) for (const g of pc.parts) g.dispose();
    all.push(body);
    count += body.getAttribute('position').count;
    if (pc.ink > 0) {
      const hull = inkHull(body, pc.ink);
      all.push(hull);
      count += hull.getAttribute('position').count;
    }
    steps.push(count);
  }
  const geometry = mergeGeometries(all, false)!;
  for (const g of all) g.dispose();
  geometry.computeBoundingSphere();
  return { geometry, steps, tris: count / 3 };
}

const one = (parts: THREE.BufferGeometry[], ink = INK_W): Piece[] => [{ parts, ink }];

/** Every prop, at Mallow's own size (local units: a form is about 1 tall). */
export const MIMIC_BUILDERS: Readonly<Record<MimicPropId, () => PropGeometry>> = {
  /** A little wooden cup, a dewdrop bulging over its brim. Held in front; its rim tips toward the mouth to sip. */
  cup: () =>
    assemblePieces(
      one([
        bake(lathe([[0.0005, -0.036], [0.042, -0.036], [0.058, -0.024], [0.068, 0.004], [0.072, 0.032], [0.066, 0.036], [0.0005, 0.036]], 12), vgrad('#e0aa70', '#9a6236', -0.036, 0.036)),
        bake(ball(0.06, 0, 0.034, 0, 1, 0.42, 1, 1), vgrad('#f2fdff', '#86cdee', 0.02, 0.06)),
      ]),
    ),
  /** A round berry with two leaves and a stem. */
  berry: () =>
    assemblePieces(
      one([
        bake(ball(0.05, 0, 0, 0, 1, 0.94, 1, 1), vgrad('#ff8a9a', '#c63a5c', -0.05, 0.05)),
        bake(leaf(0.045, 0.02, 0.006).rotateZ(0.5).translate(0.014, 0.05, 0), '#5fae4e'),
        bake(leaf(0.04, 0.018, 0.006).rotateZ(-0.6).translate(-0.012, 0.05, 0.004), '#4f9f45'),
        bake(new THREE.CylinderGeometry(0.004, 0.005, 0.02, 4).translate(0, 0.055, 0), '#6b4a2a'),
      ]),
    ),
  /** A twig broom along −y from where the hand holds it (the handle goes on above it): green twine, a full sheaf of straw. */
  broom: () =>
    assemblePieces(
      one([
        bake(new THREE.CylinderGeometry(0.017, 0.019, 0.56, 6, 1).translate(0, -0.17, 0), vgrad('#c4925e', '#8a5a32', -0.45, 0.11)),
        bake(new THREE.TorusGeometry(0.042, 0.011, 3, 10).rotateX(Math.PI / 2).translate(0, -0.47, 0), '#4f9f45'),
        bake(lathe([[0.0005, -BROOM_LEN], [0.086, -BROOM_LEN + 0.02], [0.102, -0.62], [0.078, -0.53], [0.044, -0.48], [0.0005, -0.46]], 10), vgrad('#f7df9c', '#c99a45', -BROOM_LEN, -0.46)),
      ]),
    ),
  /** Three pebbles, stacked: the flat gray one, the one with a white stripe and the bean-shaped one (one by one). */
  pebbles: () => {
    const stripe = (p: THREE.Vector3) => (Math.abs(p.x - 0.004) < 0.009 ? tmpC.set('#f4f0e6') : tmpC.set(p.y > 0.068 ? '#9a948d' : '#827c76'));
    return assemblePieces([
      { parts: [bake(ball(0.08, 0, 0.026, 0, 1, 0.36, 0.82, 1), vgrad('#b8b4ab', '#8d8982', 0, 0.05))], ink: INK_W },
      { parts: [bake(ball(0.06, 0.004, 0.068, 0.002, 1, 0.46, 0.88, 1), stripe as Painter)], ink: INK_W },
      { parts: [bake(ball(0.045, -0.004, 0.106, 0, 1.3, 0.52, 0.76, 1).rotateY(0.5), vgrad('#d2bd9a', '#a8916c', 0.09, 0.125))], ink: INK_W },
    ]);
  },
  /**
   * Two piles of leaf-letters (three places each, left then right, in the order a window shows them: the left pile's
   * top, middle and bottom, then the right pile's bottom, middle and top).
   */
  letters: () => {
    const env = (x: number, h: number, turn: number, tint: string) => [
      bake(new THREE.BoxGeometry(0.11, 0.012, 0.074).rotateY(turn).translate(x, h, 0), tint),
      bake(ball(0.013, 0, 0, 0, 1, 0.45, 1, 0).translate(x, h + 0.008, 0), '#5fae4e'),
    ];
    const lefts = [0.03, 0.017, 0.006].map((h, i) => ({ parts: env(-0.3, h, [0.2, -0.15, 0.05][i]!, ['#fff6e2', '#fbeed3', '#fff1da'][i]!), ink: INK_W }));
    const rights = [0.006, 0.017, 0.03].map((h, i) => ({ parts: env(0.3, h, [-0.1, 0.18, -0.05][i]!, ['#fff1da', '#fbeed3', '#fff6e2'][i]!), ink: INK_W }));
    return assemblePieces([...lefts, ...rights]);
  },
  /** The leaf-letter being moved from one pile to the other. */
  'letter-held': () =>
    assemblePieces(one([bake(new THREE.BoxGeometry(0.11, 0.012, 0.074), '#fff6e2'), bake(ball(0.013, 0, 0.008, 0, 1, 0.45, 1, 0), '#5fae4e')])),
  /** The snail (as the visitor, a little bigger beside Mallow), facing −x: a long soft body, eye stalks, a spiral shell. */
  snail: () => {
    const shell = (p: THREE.Vector3) => {
      const a = Math.atan2(p.y - 0.105, p.x + 0.02);
      const r = Math.hypot(p.y - 0.105, p.x + 0.02);
      return Math.sin(a * 2 + r * 70) > 0.35 ? tmpC.set('#c98a52') : tmpC.set('#f2c27a');
    };
    return assemblePieces(
      one([
        bake(ball(0.052, 0.004, 0.024, 0, 2.5, 0.56, 0.84, 1), '#dcc9a2'),
        bake(ball(0.04, -0.11, 0.058, 0, 1.05, 1, 1, 1), '#dcc9a2'),
        bake(new THREE.CylinderGeometry(0.006, 0.0075, 0.06, 5).rotateZ(0.3).translate(-0.122, 0.112, 0.016), '#d4bf96'),
        bake(new THREE.CylinderGeometry(0.006, 0.0075, 0.06, 5).rotateZ(0.3).translate(-0.122, 0.112, -0.016), '#d4bf96'),
        bake(ball(0.012, -0.132, 0.142, 0.016, 1, 1, 1, 0), '#3b2b33'),
        bake(ball(0.012, -0.132, 0.142, -0.016, 1, 1, 1, 0), '#3b2b33'),
        bake(ball(0.082, 0.03, 0.105, 0, 1, 1, 0.84, 1), shell as Painter),
      ]),
    );
  },
  /** An open leaf book on the grass: a green cover leaf and two cream pages, a few lines on each. */
  book: () => {
    const lines = [-0.035, -0.012, 0.011, 0.034].flatMap((z) => [
      stroke([[-0.085, z], [-0.03, z + 0.004]], 0.0028, 0.012),
      stroke([[0.03, z + 0.004], [0.085, z]], 0.0028, 0.012),
    ]);
    return assemblePieces([
      {
        parts: [
          bake(leaf(0.2, 0.13, 0.006).rotateY(Math.PI / 2), '#6cbf55'),
          bake(leaf(0.15, 0.09, 0.006).rotateY(Math.PI / 2).translate(-0.058, 0.006, 0).rotateZ(0.12), '#fff8e6'),
          bake(leaf(0.15, 0.09, 0.006).rotateY(-Math.PI / 2).translate(0.058, 0.006, 0).rotateZ(-0.12), '#fff8e6'),
        ],
        ink: INK_W,
      },
      { parts: lines.map((g) => bake(g, '#9fc28a')), ink: 0 },
    ]);
  },
  /** A leaf page on the grass, and four lines of writing that appear as Mallow writes. */
  page: () =>
    assemblePieces([
      { parts: [bake(leaf(0.2, 0.12, 0.006).rotateY(Math.PI / 2), '#fff8e6'), bake(new THREE.CylinderGeometry(0.004, 0.004, 0.2, 4).rotateZ(Math.PI / 2).translate(0, 0.004, 0), '#cfe3b4')], ink: INK_W },
      ...[-0.03, -0.01, 0.01, 0.03].map((z, i) => ({
        parts: [bake(stroke([[-0.06, z], [-0.03, z + 0.006], [0, z - 0.004], [0.03 - i * 0.008, z + 0.005], [0.055 - i * 0.012, z]], 0.003, 0.009), '#4b3a44')],
        ink: 0,
      })),
    ]),
  /** A little letter: cream paper with a pink heart stamp, and four lines that appear as it is written. */
  letter: () =>
    assemblePieces([
      {
        parts: [
          bake(new THREE.BoxGeometry(0.16, 0.008, 0.11).translate(0, 0.004, 0), '#fff3ea'),
          bake(ball(0.012, 0.052, 0.012, -0.03, 1, 0.4, 1, 0), '#ff7d8c'),
          bake(ball(0.012, 0.066, 0.012, -0.03, 1, 0.4, 1, 0), '#ff7d8c'),
          bake(new THREE.ConeGeometry(0.016, 0.022, 3).rotateX(Math.PI / 2).rotateY(Math.PI).scale(1, 0.4, 1).translate(0.059, 0.012, -0.018), '#ff7d8c'),
        ],
        ink: INK_W,
      },
      ...[-0.026, -0.008, 0.01, 0.028].map((z, i) => ({
        parts: [bake(stroke([[-0.065, z], [-0.035, z + 0.005], [-0.005, z - 0.003], [0.02 - i * 0.006, z + 0.004]], 0.0028, 0.0095), '#6a4a5a')],
        ink: 0,
      })),
    ]),
  /** A leaf canvas, and six dabs of paint that appear one by one. */
  canvas: () => {
    const dabs: [number, number, string][] = [
      [-0.045, -0.02, '#ffd23f'],
      [0.01, -0.035, '#6fc6ee'],
      [0.05, 0.0, '#ff7d68'],
      [-0.02, 0.025, '#7bc043'],
      [0.03, 0.035, '#b9a4ee'],
      [-0.06, 0.02, '#ffb3c7'],
    ];
    return assemblePieces([
      { parts: [bake(leaf(0.22, 0.14, 0.006).rotateY(Math.PI / 2), '#f7fbe9')], ink: INK_W },
      ...dabs.map(([x, z, c], i) => ({ parts: [bake(new THREE.CircleGeometry(0.017 + (i % 3) * 0.003, 8).rotateX(-Math.PI / 2).translate(x, 0.0095, z), c)], ink: 0 })),
    ]);
  },
  /** A petal pen along −y from the hand: a pink petal and a dark nib. */
  pen: () =>
    assemblePieces(
      one([
        bake(leaf(0.12, 0.026, 0.008).rotateX(Math.PI / 2).translate(0, -0.06, 0), vgrad('#ffc2d2', '#f08aa8', -0.12, 0)),
        bake(new THREE.ConeGeometry(0.009, 0.028, 5).rotateX(Math.PI).translate(0, -0.13, 0), '#4b3a44'),
      ]),
    ),
  /** A petal brush along −y from the hand: a twig and a coral petal tip. */
  brush: () =>
    assemblePieces(
      one([
        bake(new THREE.CylinderGeometry(0.007, 0.008, 0.12, 5).translate(0, -0.05, 0), vgrad('#c4925e', '#8a5a32', -0.11, 0.01)),
        bake(leaf(0.05, 0.03, 0.008).rotateX(Math.PI / 2).translate(0, -0.135, 0), vgrad('#ff9a86', '#e8644e', -0.16, -0.11)),
      ]),
    ),
};

/* ------------------------------------------------------------------ placement */

/** Ground props: where they stand around Mallow (angle from its front toward the viewer's right, rad; distance beyond its widest point). */
const GROUND: Partial<Record<MimicPropId, { a: number; d: number; tilt: number; turn: number }>> = {
  pebbles: { a: 1.0, d: 0.24, tilt: 0, turn: 0.3 },
  letters: { a: 0, d: 0.2, tilt: 0.25, turn: 0 },
  snail: { a: 0.95, d: 0.36, tilt: 0, turn: 0 },
  book: { a: 0.45, d: 0.2, tilt: 0.5, turn: -0.35 },
  page: { a: 0.5, d: 0.2, tilt: 0.35, turn: -0.35 },
  letter: { a: 0.5, d: 0.2, tilt: 0.35, turn: -0.35 },
  canvas: { a: 0.5, d: 0.22, tilt: 0.45, turn: -0.35 },
};

interface PropMesh {
  mesh: THREE.Mesh;
  steps: number[];
  tris: number;
}

const DOWN = new THREE.Vector3(0, -1, 0);
const X_AXIS = new THREE.Vector3(1, 0, 0);
const NONE: readonly MimicPropId[] = [];
const easeOutBack = (k: number) => 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);

/** The world's "Do it together": plays the mimic clips and shows their props (see the module's notes). */
export class MimicKit {
  readonly group = new THREE.Group();
  readonly material: THREE.MeshStandardMaterial;
  private props: Partial<Record<MimicPropId, PropMesh>> = {};
  private built = false;
  private calmFor = 0;
  /** One frame drawn with no colour and no depth once built, so the buffers reach the GPU ahead (pending, shown). */
  private warmDraw = false;
  private warmShown = false;
  private want: MimicWant | null = null;
  /** The clip and variant last started, plays so far, and the pause left before the next. */
  private playingClip: MimicClip | 'still' | null = null;
  private playingVariant: MimicVariant | null = null;
  private plays = 0;
  private pause = 0;
  /** 0..1 how far the props are in, and the variant whose props are out. */
  private shown = 0;
  private outFor: MimicVariant | null = null;
  /**
   * The phone's prop scale, measured as each play starts: the care props' rule (careProps.ts `carePropScale`, Mallow's
   * height on screen against a desktop's, at most 1.5×). (b7 fix-layout: it took 60 % of that, and on a phone the cup,
   * the broom and the pebbles read small beside Mallow.) Held props stay as far out in front of the skin as they grow;
   * ground props stand as much further out.
   */
  private propK = 1;
  /**
   * (b7 fix-layout) The scale the props ease toward, measured again twice a second while they are out (Mallow's size on
   * screen changes as the opening shot settles, or as Home frames it above a card): a play that began under the opening
   * shot (a session already running as the app opens) had them sized for a much bigger Mallow until the next play.
   */
  private propTarget = 1;
  private measureIn = 0;
  /**
   * Mallow's height on screen right now (CSS px; the director's pet box, as for the care props), read as each play
   * starts. Unset (tests): 1.
   */
  measure: (() => number) | null = null;
  /** QA (`mimicK=<0..1>`): hold each play at this point of its timeline (null: play). */
  hold: number | null = null;
  // the form's arms and size, found again when the form is rebuilt
  private formFor: unknown = null;
  private armL: THREE.Object3D | null = null;
  private armR: THREE.Object3D | null = null;
  private tipY = 0;
  private wide = 0.5;
  private readonly hL = new THREE.Vector3();
  private readonly hR = new THREE.Vector3();
  private readonly v1 = new THREE.Vector3();
  private readonly v2 = new THREE.Vector3();
  private readonly v3 = new THREE.Vector3();
  private readonly q1 = new THREE.Quaternion();
  private readonly q2 = new THREE.Quaternion();
  private readonly e1 = new THREE.Euler();
  /** Where the effects come from: the broom's straw, the top of the stack, the snail, the page. */
  private readonly fxAt = new THREE.Vector3();

  constructor() {
    this.material = propMaterial({ roughness: 0.55 });
    this.group.name = 'mimic-props';
  }

  /** (b7 fix-layout) The care props' scale for Mallow's size on screen now (kept when there is no view to measure). */
  private remeasure(): void {
    const px = this.measure ? this.measure() : 0;
    if (px > 0 && Number.isFinite(px)) this.propTarget = carePropScale(px);
    this.measureIn = PROP_MEASURE_S;
  }

  /** Build every prop (once). */
  build(): void {
    if (this.built) return;
    this.built = true;
    for (const id of MIMIC_PROP_IDS) {
      const g = MIMIC_BUILDERS[id]();
      const mesh = new THREE.Mesh(g.geometry, this.material);
      mesh.name = `mimic-${id}`;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.visible = false;
      mesh.frustumCulled = true;
      this.group.add(mesh);
      this.props[id] = { mesh, steps: g.steps, tris: g.tris };
    }
    this.warmDraw = true;
  }

  get isBuilt(): boolean {
    return this.built;
  }

  /**
   * Per frame, before the rig's update. `want`: what the session wants (null: none); `ok`: it may act now (at home on
   * the idle base, no cinematic or tiny-step moment). Starts the next play when the pause is over, keeps the rig's own
   * idle bits and the pointer's pull on its gaze quiet meanwhile, and stops a play when the session ends.
   */
  drive(dt: number, pet: PetRig, want: MimicWant | null, ok: boolean): void {
    this.want = want;
    if (!want) {
      if (isMimicClip(pet.clip)) pet.stopMimic();
      this.playingClip = null;
      this.playingVariant = null;
      this.plays = 0;
      this.pause = 0;
      return;
    }
    if (!this.built) this.build();
    pet.setChatter(false);
    pet.setLookWeight(0.25);
    const clip = want.still ? 'still' : want.clip;
    const name: MimicAction = want.still ? 'mimic-still' : `mimic-${want.clip}`;
    const changed = this.playingClip !== clip || this.playingVariant !== want.variant;
    if (pet.clip === name && !changed) {
      this.pause = mimicRest(this.plays, want.pace);
      if (this.hold !== null) pet.seekClip(this.hold * pet.clipLength);
      return;
    }
    // another clip plays (a touch reaction, the tiny-step moment's beat): the mimic waits for it
    if (pet.busy && !isMimicClip(pet.clip)) return;
    if (!ok) {
      if (isMimicClip(pet.clip)) pet.stopMimic();
      return;
    }
    if (!changed && this.plays > 0) {
      this.pause -= dt;
      if (this.pause > 0) return;
    }
    MIMIC_STYLE.amp = want.amp;
    MIMIC_STYLE.pace = want.pace;
    MIMIC_STYLE.variant = want.variant;
    // (the leaf-letters go one way, then back the other way on the next play)
    MIMIC_STYLE.flip = !changed && this.plays % 2 === 1;
    if (!pet.playMimic(name, want.still ? MIMIC_STILL_SECONDS : mimicSeconds(want.clip, want.pace))) return;
    if (changed) this.plays = 0;
    this.plays += 1;
    this.playingClip = clip;
    this.playingVariant = want.variant;
    this.remeasure();
    if (this.shown <= 0) this.propK = this.propTarget;
  }

  /**
   * Per frame, after the rig's update (the props follow this frame's hands). `idle`: nothing else is going on (no
   * cinematic), so the props may be built ahead; `ground(x, z)`: the island's height there.
   */
  update(dt: number, pet: PetRig, o: { idle: boolean; ground: (x: number, z: number) => number }): void {
    if (this.warmShown) {
      this.warmShown = false;
      this.material.colorWrite = true;
      this.material.depthWrite = true;
      for (const p of Object.values(this.props)) p.mesh.visible = false;
    }
    if (!this.built) {
      this.calmFor = o.idle ? this.calmFor + dt : 0;
      if (this.calmFor >= MIMIC_AHEAD) this.build();
    }
    if (this.warmDraw && this.shown <= 0 && this.built) {
      // built ahead: every prop drawn once with no colour and no depth, by Mallow (in view), so none uploads later
      this.warmDraw = false;
      this.warmShown = true;
      this.material.colorWrite = false;
      this.material.depthWrite = false;
      for (const p of Object.values(this.props)) {
        p.mesh.visible = true;
        p.mesh.position.copy(pet.root.position);
        p.mesh.scale.setScalar(1);
        p.mesh.geometry.setDrawRange(0, Infinity);
      }
      return;
    }
    const want = this.want;
    const variant = want && !want.still && pet.stage > 0 ? want.variant : null;
    // shown while it mimics (and in the calm pause between plays), never while anything else plays
    const mimicking = isMimicClip(pet.clip) || (!pet.busy && this.plays > 0);
    const wanted = variant && MIMIC_PROPS[variant].length > 0 && mimicking ? variant : null;
    // (b7 fix-layout) while props are out, their scale follows Mallow's size on screen, gently (unseen: at once)
    if (this.outFor || wanted) {
      this.measureIn -= dt;
      if (this.measureIn <= 0) this.remeasure();
      this.propK = this.shown <= 0 ? this.propTarget : this.propK + (this.propTarget - this.propK) * (1 - Math.exp(-dt * PROP_EASE));
    }
    if (this.outFor !== wanted) {
      // the props out now go first (they scale out), then the wanted ones come in
      if (this.outFor && this.shown > 0) {
        this.shown = Math.max(0, this.shown - dt / MIMIC_PROP_IN);
        this.place(pet, this.outFor, o.ground);
        if (this.shown > 0) return;
      }
      for (const id of this.outFor ? MIMIC_PROPS[this.outFor] : NONE) this.props[id]!.mesh.visible = false;
      this.outFor = wanted;
      this.shown = 0;
      if (!wanted) return;
    }
    if (!this.outFor) return;
    this.shown = Math.min(1, this.shown + dt / MIMIC_PROP_IN);
    this.place(pet, this.outFor, o.ground);
  }

  /** The form's arms (their tips) and its widest point, found once per form. */
  private fitForm(pet: PetRig): void {
    if (this.formFor === pet.body) return;
    this.formFor = pet.body;
    this.armL = this.armR = null;
    pet.bodyGroup.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      if (m.name === 'armL') this.armL = m;
      if (m.name === 'armR') this.armR = m;
    });
    const arm = this.armR as THREE.Mesh | null;
    if (arm?.geometry) {
      arm.geometry.computeBoundingBox();
      const b = arm.geometry.boundingBox!;
      // a little inside the rounded end: the palm
      this.tipY = b.min.y + (b.max.x - b.min.x) * 0.3;
    }
    let maxR = 0;
    const h = pet.body.height;
    for (let y = 0; y <= h; y += h / 40) maxR = Math.max(maxR, pet.body.radiusAt(y));
    this.wide = maxR;
  }

  /**
   * Both hands, in the body's own frame: the arm tips on the forms with arms, points in front of the chest on the seed
   * and the Sprout (raised toward the mouth by `lift`; a tool, `lift` < 0, is held low and out to the side). Either way
   * a held prop stays in front of the skin, `margin` out (the stubby arms end inside the body's silhouette seen from
   * the front).
   */
  private hands(pet: PetRig, lift: number, margin: number): void {
    const bg = pet.bodyGroup;
    bg.updateWorldMatrix(true, false);
    const b = pet.body;
    if (this.armL && this.armR) {
      this.armL.updateWorldMatrix(true, false);
      this.armR.updateWorldMatrix(true, false);
      bg.worldToLocal(this.armL.localToWorld(this.hL.set(0, this.tipY, 0)));
      bg.worldToLocal(this.armR.localToWorld(this.hR.set(0, this.tipY, 0)));
    } else {
      // (a held tool sits out to the side, low, so it never crosses the face; a cup comes in to the middle)
      const y = THREE.MathUtils.lerp(b.height * (lift >= 0 ? 0.36 : 0.26), pet.faceBottom, Math.max(0, lift));
      const x = (lift >= 0 ? 0.2 : 0.62) * this.wide;
      this.hL.set(-x, y, 0);
      this.hR.set(x, y, 0);
    }
    this.inFront(pet, this.hL, margin);
    this.inFront(pet, this.hR, margin);
  }

  /** A point of the body's frame moved out in front of the skin at its height and side (`margin` out). */
  private inFront(pet: PetRig, h: THREE.Vector3, margin: number): void {
    const r = pet.body.radiusAt(THREE.MathUtils.clamp(h.y, 0, pet.body.height));
    h.z = Math.max(h.z, Math.sqrt(Math.max(0, r * r - h.x * h.x)) + margin);
  }

  /** A point on the grass beside Mallow, turned with it (`a` from its front toward the viewer's right, `d` beyond its widest point), into `out`. */
  private beside(pet: PetRig, a: number, d: number, out: THREE.Vector3, ground: (x: number, z: number) => number): THREE.Vector3 {
    const s = pet.root.scale.x;
    const h = pet.getHeading();
    const r = (this.wide + d * this.propK) * s;
    const P = pet.root.position;
    out.set(P.x + Math.sin(h + a) * r, 0, P.z + Math.cos(h + a) * r);
    out.y = ground(out.x, out.z);
    return out;
  }

  private place(pet: PetRig, variant: MimicVariant, ground: (x: number, z: number) => number): void {
    this.fitForm(pet);
    const len = pet.clipLength;
    const playing = isMimicClip(pet.clip);
    // between plays the props rest where the last play left them
    const k = playing && len > 0 ? Math.min(1, pet.clipSeconds / len) : 1;
    const S = pet.root.scale.x * this.propK;
    const pop = easeOutBack(this.shown);
    const heading = pet.getHeading();
    pet.bodyGroup.updateWorldMatrix(true, false);
    pet.bodyGroup.getWorldQuaternion(this.q1);
    for (const id of MIMIC_PROPS[variant]) {
      const p = this.props[id]!;
      const m = p.mesh;
      m.visible = true;
      m.geometry.setDrawRange(0, Infinity);
      const g = GROUND[id];
      if (g) {
        // on the grass beside it, facing the way it faces (tilted toward the viewer when it is a page)
        this.beside(pet, g.a, g.d, m.position, ground);
        this.e1.set(g.tilt, heading + g.turn, 0, 'YXZ');
        m.quaternion.setFromEuler(this.e1);
        const sz = S * PROP_SIZE[id];
        m.scale.setScalar(sz * pop);
        m.position.y += (g.tilt > 0 ? 0.035 : 0.004) * sz;
        if (id === 'pebbles') {
          m.geometry.setDrawRange(0, p.steps[pebblesShown(playing ? k : 1) - 1]!);
          this.fxAt.copy(m.position).y += 0.13 * sz;
        } else if (id === 'letters') {
          // a window over the six places: the letters still on the first pile, then the ones moved to the other; every
          // other play moves them back (mirrored), and between plays they rest where the last play left them
          const moved = playing ? lettersMoved(k) : 3;
          const start = moved === 0 ? 0 : p.steps[moved - 1]!;
          m.geometry.setDrawRange(start, p.steps[moved + 2]! - start);
          m.scale.x *= MIMIC_STYLE.flip ? -1 : 1;
        } else if (id === 'snail') {
          this.fxAt.copy(m.position).y += 0.16 * sz;
        } else if (id === 'page' || id === 'letter' || id === 'canvas') {
          const n = p.steps.length - 1;
          const shown = playing ? marksShown(k, n) : n;
          m.geometry.setDrawRange(0, p.steps[shown]!);
          this.fxAt.copy(m.position).y += 0.03 * sz;
        }
        continue;
      }
      if (id === 'cup' || id === 'berry') {
        const lift = playing ? sipLift(k) : 0;
        const size = PROP_SIZE[id];
        const margin = (id === 'cup' ? 0.075 : 0.06) * size * this.propK;
        // (b7 fix-layout: grown on phones from its top down: held a little lower by as much as it grew, so it reaches no
        // higher than on a desktop, under the eyes on every form; centred where it was, it covered the Sprout's eyes)
        const drop = (this.propK - 1) * HELD_REACH[id] * size;
        this.hands(pet, lift, margin);
        // in its hands (between them, a little above), drawn up toward the mouth as it lifts
        m.position.copy(this.hL).add(this.hR).multiplyScalar(0.5);
        m.position.y += 0.03 * size - drop;
        // (b7 fix-layout: out in front of the skin itself, as each hand is: midway between two hands at the sides of a
        // round body is inside it, and between sips the cup sank into the chest; grown on phones it stuck half out)
        this.inFront(pet, m.position, margin);
        const fy = pet.faceBottom - 0.015 - drop;
        this.v1.set(0, fy, 0);
        this.inFront(pet, this.v1, margin);
        m.position.lerp(this.v1, (this.armL ? 0.55 : 0.2) * lift);
        pet.bodyGroup.localToWorld(m.position);
        const tip = playing ? sipTip(k) : 0;
        this.q2.setFromAxisAngle(X_AXIS, id === 'cup' ? -0.85 * tip : 0.3 * tip);
        m.quaternion.copy(this.q1).multiply(this.q2);
        m.scale.setScalar(S * size * pop);
        continue;
      }
      if (id === 'broom') {
        this.hands(pet, -1, 0.04);
        const sw = playing ? sweepSwing(k) : 0;
        m.position.copy(pet.bodyGroup.localToWorld(this.hR));
        // leaning out from the hand toward the grass in front and to the side (sweeping across with each stroke), at
        // the angle that puts the end of its straw on the grass
        // (to the side, where its whole length shows; toward the camera it was foreshortened to a stub)
        this.beside(pet, 1.2 + 0.4 * sw, 0.5, this.v1, ground);
        const L = BROOM_LEN * S * PROP_SIZE.broom;
        const drop = m.position.y - this.v1.y;
        const c = THREE.MathUtils.clamp(drop / L, 0.25, 1);
        const sn = Math.sqrt(1 - c * c);
        this.v2.set(this.v1.x - m.position.x, 0, this.v1.z - m.position.z).normalize();
        this.v2.set(this.v2.x * sn, -c, this.v2.z * sn);
        m.quaternion.setFromUnitVectors(DOWN, this.v2);
        m.scale.setScalar(S * PROP_SIZE.broom * pop);
        this.fxAt.copy(m.position).addScaledVector(this.v2, L);
        continue;
      }
      if (id === 'pen' || id === 'brush') {
        const pageId: MimicPropId = variant === 'paint' ? 'canvas' : variant === 'letter' ? 'letter' : 'page';
        const page = this.props[pageId]!.mesh;
        // its tip on the page, moving with each stroke, standing up from the paper and leaning back toward Mallow's
        // hand (from the hand itself it came from behind the page and was hidden by it and by the body)
        const burst = playing ? writeBurst(k) : 0;
        const t = (pet.clipSeconds || 0) * MIMIC_STYLE.pace;
        const wide = id === 'brush' ? 2.2 : 1;
        this.v1.set(0.03 * wide * Math.sin(t * 15) * burst, 0, 0.02 * wide * Math.sin(t * 7.5) * burst).applyQuaternion(page.quaternion).multiplyScalar(S * PROP_SIZE[pageId]);
        this.v1.add(page.position);
        const P = pet.root.position;
        // (b7 fix-layout: a form with no arms — the Sprout, whose face is low — has no hand to lean it toward: it leans out,
        // away from the face; leaning in, it stood in front of the Sprout's eye, and grown on phones over it)
        this.v2.set(this.v1.x - P.x, 0, this.v1.z - P.z).normalize().multiplyScalar(this.armL ? 0.55 : -1.0);
        this.v2.y = -1;
        this.v2.normalize();
        m.quaternion.setFromUnitVectors(DOWN, this.v2);
        const sz = S * PROP_SIZE[id];
        m.position.copy(this.v1).addScaledVector(this.v2, -PEN_LEN * sz);
        m.scale.setScalar(sz * pop);
        continue;
      }
      if (id === 'letter-held') {
        // the moving letter: from the top of one pile, up and over, onto the other
        const piles = this.props.letters!.mesh;
        const mv = letterMove(playing ? k : -1);
        if (mv.i < 0 || !letterHeld(mv.m)) {
          m.visible = false;
          continue;
        }
        const t = letterT(mv.m);
        // (a low arc in front of its feet: higher, it crossed the face on the phone's view from above)
        this.v1.set((-0.3 + 0.6 * t) * (MIMIC_STYLE.flip ? -1 : 1), 0.045 + 0.05 * Math.sin(Math.PI * t), 0.06 * Math.sin(Math.PI * t)).applyQuaternion(piles.quaternion).multiplyScalar(S * PROP_SIZE.letters);
        m.position.copy(piles.position).add(this.v1);
        m.quaternion.copy(piles.quaternion);
        m.scale.setScalar(S * PROP_SIZE['letter-held'] * pop);
      }
    }
  }

  /** Clip events that make a small effect (no sounds). True when this module handled it. */
  rigEvent(name: string, pet: PetRig, vfx: VfxSystem): boolean {
    if (!name.startsWith('mimic-')) return false;
    const v = MIMIC_STYLE.variant;
    const S = pet.root.scale.x;
    const head = pet.root.localToWorld(this.v3.set(0, pet.height * 0.85, 0));
    switch (name) {
      case 'mimic-breath':
        if (v === 'glow') vfx.burst('orb', head, { count: 3, color: ['#fff6c8', '#d8f5a8', '#ffffff'], speed: 0.25, up: 0.55, gravity: 0.15, size: 0.09, life: 1.8, spread: 0.6 });
        break;
      case 'mimic-note':
        if (v === 'hum') vfx.burst('note', head.add(this.v1.set(0.18 * S, 0.05, 0)), { count: 1, color: ['#8a7ae0', '#5aa0e0', '#e07aa0'], speed: 0.3, up: 0.9, gravity: 0.2, size: 0.12, life: 1.6, spread: 0.2 });
        break;
      case 'mimic-dust':
        if (v === 'broom' && this.shown > 0.5) vfx.burst('petal', this.fxAt, { count: 3, color: ['#efe3c4', '#d8c497'], speed: 0.45, up: 0.45, gravity: -0.5, size: 0.05, life: 0.8, spread: 0.6 });
        break;
      case 'mimic-unstack':
      case 'mimic-place':
        if (v === 'pebbles' && this.shown > 0.5) vfx.burst('sparkle', this.fxAt, { count: name === 'mimic-place' ? 3 : 2, color: ['#fff6c8', '#ffffff'], speed: 0.5, size: 0.06, life: 0.6, spread: 0.4 });
        if (v === 'snail' && name === 'mimic-place' && this.shown > 0.5) vfx.burst('heart', this.fxAt, { count: 1, color: ['#ff8fb0', '#ffb3c7'], speed: 0.3, up: 0.7, gravity: 0.3, size: 0.09, life: 1.3, spread: 0.2 });
        break;
      case 'mimic-scribble':
        if (v === 'paint' && this.shown > 0.5) vfx.burst('sparkle', this.fxAt, { count: 2, color: ['#ffd23f', '#6fc6ee', '#ff7d68'], speed: 0.4, size: 0.05, life: 0.6, spread: 0.5 });
        if (v === 'letter' && this.shown > 0.5) vfx.burst('heart', this.fxAt, { count: 1, color: ['#ff8fb0'], speed: 0.25, up: 0.6, gravity: 0.3, size: 0.07, life: 1.1, spread: 0.2 });
        break;
      case 'mimic-page':
        if (v === 'read' && this.shown > 0.5) vfx.burst('leaf', this.fxAt, { count: 1, color: ['#fff8e6'], speed: 0.3, up: 0.5, gravity: -0.3, size: 0.06, life: 0.8, spread: 0.2 });
        break;
      case 'mimic-dew':
        vfx.burst('drop', head.add(this.v1.set(0, 0.25 * S, 0)), { count: 4, color: ['#c9f0ff', '#9fe0ff', '#ffffff'], speed: 0.35, up: 0.1, gravity: -3, size: 0.06, life: 0.8, spread: 0.45 });
        break;
      case 'mimic-shake':
        vfx.burst('drop', head, { count: 7, color: ['#9fe0ff', '#c9f0ff'], speed: 1.6, up: 0.2, size: 0.06, life: 0.7, spread: 1.2 });
        break;
      default:
        break;
    }
    return true;
  }

  /** QA / diagnostics: what it wants and plays, and the props out now (their triangles and draws). */
  info() {
    const out: { id: MimicPropId; tris: number }[] = [];
    let tris = 0;
    for (const id of this.outFor ? MIMIC_PROPS[this.outFor] : NONE) {
      const p = this.props[id];
      if (!p?.mesh.visible) continue;
      const dr = p.mesh.geometry.drawRange;
      const n = Math.floor(Math.min(dr.count, p.mesh.geometry.getAttribute('position').count - dr.start) / 3);
      out.push({ id, tris: n });
      tris += n;
    }
    return {
      want: this.want ? { clip: this.want.clip, variant: this.want.variant, still: this.want.still, amp: this.want.amp, pace: this.want.pace } : null,
      plays: this.plays,
      shown: +this.shown.toFixed(2),
      props: out,
      tris,
      draws: out.length,
      built: this.built,
      // (b7 fix-layout) the props' scale now (carePropScale for Mallow's size on screen: phones grow them)
      scale: +this.propK.toFixed(3),
    };
  }

  dispose(): void {
    for (const p of Object.values(this.props)) p.mesh.geometry.dispose();
    this.material.dispose();
  }
}
