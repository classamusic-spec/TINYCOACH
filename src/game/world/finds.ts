/**
 * Finds on the island (3D, explore, flavor pass): every find a trip brought home stands at its own spot
 * (world/findSpots.ts) as a tiny vinyl-toy model in the island kit's look — a blue marble in the toadstool ring, a
 * button by the bench, a rubber duck bobbing on the pond, a fossil outside the old fence. Seeds sprout where they lie
 * (rules/finds.ts `sproutStage`): a seed pod into poppies, a sunflower seed into a sunflower, a maple key into a
 * little maple.
 *
 * Draw cost: every placed find is ONE merged mesh (one draw + one shadow draw), rebuilt only when the set of shown finds
 * (or a seed's stage, or the place) changes. A find that arrives while you watch grows in (fades in under reduced
 * motion); on first sight everything is simply there. The duck bobs and the sprouts sway in the vertex shader (still
 * under reduced motion). No per-frame allocations.
 *
 * "Show me where" (shared contract 4): this module registers the `'find'` resolver — a find's spot in the place shown.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FIND_IDS, isSeedFind, SPROUT_STAGES, type FindId } from '@/game/rules/finds';
import { registerFocusResolver } from '@/game/scene/islandFocus';
import { WIND, WORLD_TIME } from './foliage';
import { FIND_FOCUS_R, findSpotIn } from './findSpots';
import { groundHeight } from './island';
import { ball, bloomHead, emptyGeometry, Parts, pebble, post, puff, tube } from './islandsKit';
import { seededRandom } from './noise';
import { kitShade, shadowPass } from './kit';
import { glslColor, SEASON_UNIFORMS } from './palette';

/** What the layer shows: a find, and for a seed how far it has grown (0 = the seed itself). */
export interface FindView {
  id: FindId;
  stage?: number;
}

/** The water's surface (props.ts buildPond: the water mesh sits at y = −0.035). */
const WATER_Y = -0.033;
/** Every model is drawn at this scale, so a find reads on a phone without crowding its landmark. */
const SCALE = 1.8;

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/* ------------------------------------------------------------------ the models (local: origin on the ground) */

type Model = (p: Parts, rand: () => number, stage: number) => void;

/** A flat shape (extruded, with a soft bevel) lying on the ground, `h` thick. */
function slab(shape: THREE.Shape, h: number, bevel = 0.003): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 6 });
  return g.rotateX(-Math.PI / 2).translate(0, bevel, 0);
}

function heartShape(s: number): THREE.Shape {
  const h = new THREE.Shape();
  h.moveTo(0, -0.9 * s);
  h.bezierCurveTo(0.2 * s, -0.55 * s, 1.0 * s, -0.25 * s, 0.85 * s, 0.35 * s);
  h.bezierCurveTo(0.7 * s, 0.85 * s, 0.1 * s, 0.85 * s, 0, 0.4 * s);
  h.bezierCurveTo(-0.1 * s, 0.85 * s, -0.7 * s, 0.85 * s, -0.85 * s, 0.35 * s);
  h.bezierCurveTo(-1.0 * s, -0.25 * s, -0.2 * s, -0.55 * s, 0, -0.9 * s);
  return h;
}

function starShape(points: number, outer: number, inner: number): THREE.Shape {
  const s = new THREE.Shape();
  for (let i = 0; i <= points * 2; i += 1) {
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 ? inner : outer;
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return s;
}

/** A lathe from [radius, y] pairs (bottom → top). */
const lathe = (pts: readonly (readonly [number, number])[], segs = 12) =>
  new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segs);

const bands = (a: string, b: string, k: number, axis: 'x' | 'y' | 'z' = 'y') => {
  const ca = new THREE.Color(a);
  const cb = new THREE.Color(b);
  const out = new THREE.Color();
  return (p: THREE.Vector3) => out.copy(Math.sin(p[axis] * k) > 0 ? ca : cb);
};

const speckle = (base: string, dot: string, k: number, seed: number) => {
  const cb = new THREE.Color(base);
  const cd = new THREE.Color(dot);
  const out = new THREE.Color();
  return (p: THREE.Vector3) => out.copy(Math.sin(p.x * k + seed) * Math.sin(p.z * k * 1.3 - seed) * Math.sin(p.y * k * 0.7 + seed * 2) > 0.35 ? cd : cb);
};

/** A small green sprout (two round leaves on a stalk), `h` tall. */
function sprout(p: Parts, h: number): void {
  p.add(tube([V(0, 0, 0), V(0.002, h * 0.6, 0), V(0, h, 0)], 0.0025, 4, 3), '#5c9e45', { sway: 1 });
  for (const s of [-1, 1]) p.add(ball(0.011, [s * 0.011, h, 0], [1.3, 0.35, 0.8], 0), '#7cc35a', { sway: 1 });
}

const MODELS: Record<FindId, Model> = {
  'blue-marble': (p) => {
    p.add(ball(0.02, [0, 0.02, 0], [1, 1, 1], 2), (q) => new THREE.Color(Math.sin(q.x * 160 + q.y * 120) > 0.55 ? '#e8f4ff' : q.y > 0.028 ? '#5aa0ff' : '#2f6fd8'));
  },
  'acorn-cap': (p) => {
    p.add(lathe([[0.004, 0], [0.019, 0.004], [0.024, 0.011], [0.022, 0.016], [0.016, 0.016], [0.004, 0.009]], 12), speckle('#9a6a3c', '#7a4f2a', 420, 1), { jitter: 0.08 });
    p.add(post(0.003, 0.002, 0.008, [0, 0.0, 0], 5).rotateZ(Math.PI), '#6a4426');
  },
  'speckled-feather': (p) => {
    p.add(ball(0.036, [0, 0.004, 0], [0.3, 0.08, 1], 1), speckle('#f3e6cf', '#8c6a4a', 300, 3));
    p.add(tube([V(0, 0.006, -0.04), V(0, 0.008, 0), V(0.002, 0.006, 0.036)], 0.0016, 6, 3), '#c9b08a');
  },
  'tiny-key': (p) => {
    // (centred on its own middle, so it fits at the mailbox post's foot)
    p.add(new THREE.TorusGeometry(0.009, 0.003, 6, 14).rotateX(Math.PI / 2).translate(-0.015, 0.003, 0), '#e8c25a');
    p.add(new THREE.BoxGeometry(0.028, 0.005, 0.006).translate(0.008, 0.003, 0), '#e8c25a');
    p.add(new THREE.BoxGeometry(0.004, 0.005, 0.009).translate(0.019, 0.003, 0.005), '#d9b04a');
    p.add(new THREE.BoxGeometry(0.004, 0.005, 0.007).translate(0.012, 0.003, 0.004), '#d9b04a');
  },
  'sea-glass': (p) => {
    p.add(pebble(0.02, [0, 0.006, 0], 11, [1.2, 0.45, 0.9]), (q) => new THREE.Color(q.y > 0.008 ? '#b9f0e4' : '#7fd6c4'), { flat: true });
  },
  'poppy-pod': (p, rand, stage) => {
    if (stage <= 0) {
      p.add(ball(0.014, [0, 0.012, 0], [1, 1.1, 1], 1), '#9fb36a');
      p.add(new THREE.CylinderGeometry(0.012, 0.009, 0.006, 8).translate(0, 0.027, 0), '#7a8a4a');
      return;
    }
    // poppies: a leafy rosette, then buds, then three red poppies nodding on their stems
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2 + rand();
      p.add(ball(0.022, [0.02, 0.006, 0], [1.4, 0.3, 0.6], 0).rotateY(-a), '#6fae4f', { sway: 0.3 });
    }
    if (stage === 1) return;
    const heads = stage >= 3 ? 3 : 2;
    for (let i = 0; i < heads; i += 1) {
      const a = (i / heads) * Math.PI * 2 + 0.4;
      const h = 0.09 + i * 0.025 + (stage >= 3 ? 0.04 : 0);
      const x = Math.cos(a) * 0.035;
      const z = Math.sin(a) * 0.035;
      p.add(tube([V(0, 0, 0), V(x * 0.5, h * 0.5, z * 0.5), V(x, h, z)], 0.0022, 5, 3), '#5c9e45', { sway: 1 });
      if (stage >= 3) {
        const head = bloomHead(0.03, 5, [x, h + 0.004, z]);
        p.add(head.petals, '#e8473a', { sway: 1 });
        p.add(head.eye, '#2a2420', { sway: 1 });
      } else {
        p.add(ball(0.009, [x, h + 0.006, z], [1, 1.3, 1], 0), '#7a9a4a', { sway: 1 });
      }
    }
  },
  thimble: (p) => {
    p.add(lathe([[0.014, 0], [0.0145, 0.004], [0.0135, 0.018], [0.01, 0.024], [0.004, 0.026], [0, 0.0265]], 12), speckle('#d4d8e2', '#a9aebb', 700, 2));
  },
  button: (p) => {
    p.add(new THREE.CylinderGeometry(0.017, 0.017, 0.005, 16).translate(0, 0.003, 0), (q) => new THREE.Color(Math.hypot(q.x - 0.005, q.z - 0.005) < 0.003 || Math.hypot(q.x + 0.005, q.z - 0.005) < 0.003 || Math.hypot(q.x - 0.005, q.z + 0.005) < 0.003 || Math.hypot(q.x + 0.005, q.z + 0.005) < 0.003 ? '#7a1f1a' : '#d9453b'));
    p.add(new THREE.TorusGeometry(0.0145, 0.0018, 4, 18).rotateX(Math.PI / 2).translate(0, 0.0058, 0), '#e86a5f');
  },
  'snail-shell': (p) => {
    for (let i = 0; i < 6; i += 1) {
      const t = i / 5;
      const a = t * Math.PI * 2.4;
      const r = 0.016 * (1 - t * 0.75);
      p.add(ball(r, [Math.cos(a) * 0.009 * (1 - t), 0.015 + t * 0.012, Math.sin(a) * 0.009 * (1 - t)], [1, 1, 1], i < 3 ? 1 : 0), i % 2 ? '#e8cfa0' : '#c99a62');
    }
  },
  lavender: (p) => {
    const tip = V(0.032, 0.012, -0.008);
    p.add(tube([V(-0.034, 0.003, 0.008), V(0, 0.006, 0), tip], 0.0022, 6, 3), '#8fae8a');
    for (let k = 0; k < 5; k += 1) p.add(ball(0.006, [tip.x - k * 0.009, tip.y + 0.003, tip.z + (k % 2 ? 0.004 : -0.003)], [1.2, 1, 1], 0), k % 2 ? '#a585e0' : '#8e6fd2');
  },
  pinecone: (p) => {
    const g = lathe([[0.002, -0.026], [0.012, -0.02], [0.018, -0.008], [0.019, 0.004], [0.015, 0.016], [0.007, 0.024], [0, 0.027]], 9);
    g.rotateZ(Math.PI / 2 - 0.15).translate(0, 0.018, 0);
    p.add(g, bands('#8a5a34', '#5e3a20', 520, 'x'), { flat: true });
  },
  'hag-stone': (p) => {
    p.add(new THREE.TorusGeometry(0.013, 0.008, 6, 12).rotateX(Math.PI / 2).scale(1.15, 0.7, 1).translate(0, 0.006, 0), '#a9a39a', { flat: true, jitter: 0.1 });
  },
  'maple-key': (p, rand, stage) => {
    if (stage <= 0) {
      for (const s of [-1, 1]) {
        p.add(ball(0.006, [s * 0.006, 0.006, 0], [1, 0.9, 1], 0), '#a8794e');
        p.add(ball(0.02, [s * 0.022, 0.004, 0.006], [1, 0.12, 0.42], 0).rotateY(s * 0.3), '#d9b77a');
      }
      return;
    }
    if (stage === 1) {
      sprout(p, 0.05);
      return;
    }
    // a little maple: a slim trunk and a round crown, greener at 2, bigger and touched with red at 3
    const h = stage >= 3 ? 0.2 : 0.12;
    p.add(post(0.008, 0.005, h, [0, 0, 0], 6), '#8a6a4a');
    const crown = puff(70 + Math.floor(rand() * 9), stage >= 3 ? 0.06 : 0.045, 4, stage >= 3 ? '#f2a04a' : '#9fd66a', stage >= 3 ? '#c4502a' : '#4f9a45', 1);
    crown.translate(0, h + (stage >= 3 ? 0.035 : 0.022), 0);
    p.add(crown, null, { sway: 0.4 });
  },
  eggshell: (p) => {
    p.add(lathe([[0.003, 0], [0.012, 0.002], [0.017, 0.008], [0.018, 0.014], [0.0165, 0.016], [0.0158, 0.0095], [0.011, 0.0035], [0.003, 0.002]], 12), (q) => new THREE.Color(q.y > 0.013 ? '#d4eefc' : '#a8d8f0'));
  },
  'pencil-stub': (p) => {
    const g = new THREE.CylinderGeometry(0.0055, 0.0055, 0.03, 6).rotateZ(Math.PI / 2).translate(-0.004, 0.0055, 0);
    p.add(g, '#f2c94a', { flat: true });
    p.add(new THREE.ConeGeometry(0.0055, 0.012, 6).rotateZ(-Math.PI / 2).translate(0.017, 0.0055, 0), (q) => new THREE.Color(q.x > 0.02 ? '#3a3a3a' : '#e8cfa0'), { flat: true });
    p.add(new THREE.CylinderGeometry(0.0058, 0.0058, 0.005, 6).rotateZ(Math.PI / 2).translate(-0.021, 0.0055, 0), '#f08aa0');
  },
  crayon: (p) => {
    p.add(new THREE.CylinderGeometry(0.0065, 0.0065, 0.032, 10).rotateZ(Math.PI / 2).translate(-0.005, 0.0065, 0), (q) => new THREE.Color(Math.abs(q.x + 0.005) < 0.008 ? '#f8e7c8' : '#f2804a'));
    p.add(new THREE.ConeGeometry(0.0065, 0.01, 10).rotateZ(-Math.PI / 2).translate(0.016, 0.0065, 0), '#e8663a');
  },
  'rubber-duck': (p) => {
    p.add(ball(0.024, [0, 0.012, 0], [1.25, 0.8, 1], 1), '#ffd23f');
    p.add(ball(0.015, [0.016, 0.034, 0], [1, 1, 1], 1), '#ffd23f');
    p.add(new THREE.ConeGeometry(0.006, 0.012, 6).rotateZ(-Math.PI / 2).scale(1, 0.6, 1).translate(0.033, 0.032, 0), '#f2802a');
    for (const s of [-1, 1]) p.add(ball(0.0028, [0.026, 0.039, s * 0.008], [1, 1, 1], 0), '#1d1d1d');
    p.add(ball(0.01, [-0.028, 0.02, 0], [1, 0.8, 0.8], 0), '#ffc61a');
  },
  'lace-leaf': (p) => {
    const leaf = new THREE.Shape();
    leaf.moveTo(0, -0.035);
    leaf.quadraticCurveTo(0.025, -0.01, 0, 0.035);
    leaf.quadraticCurveTo(-0.025, -0.01, 0, -0.035);
    p.add(slab(leaf, 0.0015, 0.001), (q) => new THREE.Color(Math.abs(q.x) < 0.0015 || Math.sin(q.z * 420 + q.x * 260) > 0.75 ? '#8a6a44' : '#e6cf9c'));
  },
  'paper-star': (p) => {
    p.add(slab(starShape(5, 0.022, 0.01), 0.006, 0.002), '#fff3b8');
  },
  'fan-shell': (p) => {
    const g = new THREE.SphereGeometry(0.024, 12, 6, Math.PI, Math.PI, 0, Math.PI / 2).scale(1, 0.4, 1).translate(0, 0, 0.006);
    p.add(g, (q) => new THREE.Color(Math.sin(Math.atan2(q.x, -q.z + 0.006) * 14) > 0 ? '#f6c8b0' : '#e8a08a'));
    p.add(new THREE.BoxGeometry(0.012, 0.004, 0.006).translate(0, 0.002, 0.008), '#e8a08a');
  },
  'heart-pebble': (p) => {
    p.add(slab(heartShape(0.022), 0.008, 0.004), '#d98a8f');
  },
  conker: (p) => {
    p.add(ball(0.018, [0, 0.016, 0], [1, 0.9, 1], 2), (q) => new THREE.Color(q.y > 0.026 && q.x > -0.004 ? '#e8d4b0' : '#7a3e1e'));
  },
  teaspoon: (p) => {
    p.add(ball(0.011, [0.012, 0.004, 0], [1.3, 0.35, 1], 1), '#d4d8e2');
    p.add(new THREE.BoxGeometry(0.028, 0.003, 0.005).translate(-0.01, 0.004, 0), '#c9ccd6');
  },
  spool: (p) => {
    p.add(new THREE.CylinderGeometry(0.011, 0.011, 0.022, 12).rotateZ(Math.PI / 2).translate(0, 0.014, 0), '#9fe0c0');
    for (const s of [-1, 1]) p.add(new THREE.CylinderGeometry(0.014, 0.014, 0.004, 12).rotateZ(Math.PI / 2).translate(s * 0.013, 0.014, 0), '#d8b07a');
  },
  ticket: (p) => {
    p.add(new THREE.BoxGeometry(0.046, 0.002, 0.022, 4, 1, 1).translate(0, 0.002, 0), (q) => new THREE.Color(Math.abs(q.x - 0.012) < 0.002 ? '#b8a080' : q.z > 0.006 ? '#e8473a' : '#fff1d8'));
  },
  'toy-block': (p) => {
    p.add(new THREE.BoxGeometry(0.028, 0.028, 0.028).translate(0, 0.014, 0), (_q, n) => new THREE.Color(Math.abs(n.y) > 0.5 ? '#f6e6c0' : Math.abs(n.x) > 0.5 ? '#5a8fd8' : '#e8564a'), { flat: true });
    p.add(slab(starShape(5, 0.009, 0.004), 0.002, 0.001).translate(0, 0.028, 0), '#ffd23f');
  },
  'spinning-top': (p) => {
    const g = lathe([[0.0005, 0], [0.006, 0.004], [0.017, 0.012], [0.018, 0.016], [0.01, 0.021], [0.003, 0.023], [0.003, 0.031], [0, 0.032]], 12);
    g.rotateZ(0.5).translate(0.004, 0.003, 0);
    p.add(g, bands('#e8473a', '#fff3e0', 900));
  },
  'moss-ball': (p) => {
    const g = puff(91, 0.022, 3, '#8ed06a', '#4f8f3c', 1);
    g.translate(0, 0.02, 0);
    p.add(g, null, { jitter: 0.06 });
  },
  fossil: (p) => {
    p.add(pebble(0.024, [0, 0.006, 0], 21, [1.1, 0.4, 1]), '#d8c9a8', { flat: true });
    const pts = Array.from({ length: 12 }, (_, k) => {
      const a = k * 0.62;
      const r = 0.002 + k * 0.0012;
      return V(Math.cos(a) * r, 0.0115, Math.sin(a) * r);
    });
    p.add(tube(pts, 0.0016, 18, 3), '#a8946a');
  },
  moonstone: (p) => {
    p.add(ball(0.016, [0, 0.009, 0], [1.25, 0.6, 1], 2), (q) => new THREE.Color(q.y > 0.012 ? '#f4f6ff' : '#cfd8f4'), { glow: 0.7 });
  },
  'bottle-cap': (p) => {
    p.add(new THREE.CylinderGeometry(0.014, 0.016, 0.006, 14).translate(0, 0.003, 0), (q) => new THREE.Color(q.y > 0.005 ? '#e8473a' : '#c9ccd6'), { flat: true });
  },
  'sunflower-seed': (p, _rand, stage) => {
    if (stage <= 0) {
      p.add(ball(0.012, [0, 0.005, 0], [0.55, 0.4, 1], 1), bands('#2a2a2a', '#f0ece0', 900, 'x'));
      return;
    }
    if (stage === 1) {
      sprout(p, 0.05);
      return;
    }
    const h = stage >= 3 ? 0.3 : 0.15;
    p.add(tube([V(0, 0, 0), V(0.004, h * 0.5, 0), V(0, h, 0.004)], 0.004, 6, 4), '#5c9e45', { sway: 0.6 });
    for (const [y, s] of [[0.35, 1], [0.6, -1]] as const) p.add(ball(0.016, [s * 0.014, h * y, 0], [1.4, 0.3, 0.8], 0), '#6fae4f', { sway: 0.6 });
    if (stage >= 3) {
      // its face turned toward the Home camera
      const head = bloomHead(0.05, 12, [0, 0, 0]);
      const face = new THREE.Matrix4().makeRotationX(Math.PI / 2 - 0.25).setPosition(0, h + 0.01, 0.01);
      p.add(head.petals.applyMatrix4(face), '#ffcf2a', { sway: 0.6 });
      p.add(head.eye.scale(1.4, 1, 1.4).applyMatrix4(face), '#6a3e1e', { sway: 0.6 });
    } else {
      p.add(ball(0.014, [0, h + 0.006, 0], [1, 0.8, 1], 0), '#8ab05a', { sway: 0.6 });
    }
  },
  'paperclip-heart': (p) => {
    const pts = Array.from({ length: 20 }, (_, k) => {
      const t = (k / 20) * Math.PI * 2;
      const x = 16 * Math.sin(t) ** 3;
      const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      return V(x * 0.0011, 0.003, -y * 0.0011);
    });
    p.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 28, 0.0013, 3, true), '#c9ccd6');
  },
  'message-bottle': (p) => {
    const g = lathe([[0, 0], [0.011, 0.001], [0.012, 0.004], [0.012, 0.026], [0.009, 0.032], [0.005, 0.036], [0.005, 0.043], [0, 0.044]], 10);
    g.rotateZ(Math.PI / 2).translate(0.022, 0.012, 0);
    p.add(g, (q) => new THREE.Color(q.y > 0.017 ? '#c8f0d8' : '#8fd0a8'));
    p.add(post(0.0045, 0.0045, 0.007, [0, 0, 0], 6).rotateZ(Math.PI / 2).translate(-0.02, 0.012, 0), '#b98a5a');
    p.add(new THREE.CylinderGeometry(0.004, 0.004, 0.018, 6).rotateZ(Math.PI / 2).translate(0.0, 0.01, 0), '#fff4dc');
  },
  whistle: (p) => {
    p.add(new THREE.CylinderGeometry(0.008, 0.008, 0.03, 10).rotateZ(Math.PI / 2).translate(0, 0.008, 0), '#d8b07a');
    p.add(new THREE.BoxGeometry(0.012, 0.008, 0.01).translate(0.019, 0.007, 0), '#c49a64');
    p.add(new THREE.BoxGeometry(0.006, 0.002, 0.006).translate(-0.004, 0.0158, 0), '#5a3a20');
  },
  'star-anise': (p) => {
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      p.add(ball(0.009, [0.011, 0.004, 0], [1.4, 0.55, 0.65], 0).rotateY(-a), '#8a4a26', { flat: true });
    }
    p.add(ball(0.005, [0, 0.006, 0], [1, 0.7, 1], 0), '#6a3418');
  },
  // arc batch: the seasons' finds (four a season; light models in the same merged mesh)
  'daisy-chain': (p) => {
    p.add(new THREE.TorusGeometry(0.021, 0.0016, 3, 10).rotateX(Math.PI / 2).translate(0, 0.003, 0), '#6fae4f');
    // (each daisy a petal disc and an eye: a ring of seven reads as a chain at this size, and stays light)
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      const x = Math.cos(a) * 0.021;
      const z = Math.sin(a) * 0.021;
      p.add(new THREE.CylinderGeometry(0.0085, 0.0085, 0.0016, 5).translate(x, 0.005, z), '#fffaf0');
      p.add(ball(0.0034, [x, 0.0062, z], [1, 0.6, 1], 0), '#ffd23f');
    }
  },
  'tulip-bulb': (p) => {
    p.add(lathe([[0.001, 0], [0.011, 0.004], [0.015, 0.012], [0.011, 0.022], [0.004, 0.03], [0.0015, 0.035]], 9), bands('#d9b488', '#c49a6c', 700, 'x'));
    p.add(ball(0.0035, [0, 0.036, 0], [0.8, 1.6, 0.8], 0), '#8ccc5e');
  },
  'seed-packet': (p) => {
    p.add(new THREE.BoxGeometry(0.03, 0.004, 0.022).rotateY(0.2).translate(0, 0.003, 0), (q) => new THREE.Color(q.y < 0.004 ? '#e8dcc0' : Math.hypot(q.x + 0.004, q.z) < 0.006 ? '#f28ab0' : q.x > 0.006 ? '#7cc35a' : '#fbf1da'));
  },
  'willow-twig': (p) => {
    p.add(tube([V(-0.032, 0.003, 0.012), V(0, 0.005, 0), V(0.032, 0.004, -0.012)], 0.0018, 8, 3), '#8a6448');
    for (let k = 0; k < 5; k += 1) {
      const t = -0.024 + k * 0.012;
      p.add(ball(0.0042, [t, 0.0075, -t * 0.375 + (k % 2 ? 0.003 : -0.003)], [1.5, 1, 1], 0), '#c9c4bc');
    }
  },
  'paper-boat': (p) => {
    p.add(new THREE.CylinderGeometry(0.019, 0.011, 0.011, 4).rotateY(Math.PI / 4).scale(1.6, 1, 0.65).translate(0, 0.006, 0), '#fbfbf4', { flat: true });
    p.add(new THREE.ConeGeometry(0.011, 0.022, 3).scale(1, 1, 0.35).translate(0, 0.022, 0), (q) => new THREE.Color(q.y > 0.026 ? '#ffffff' : '#eef3f8'), { flat: true });
  },
  cherries: (p) => {
    for (const s of [-1, 1]) {
      p.add(ball(0.0085, [s * 0.009, 0.0085, s * 0.002], [1, 1, 1], 1), (q) => new THREE.Color(q.y > 0.013 && q.x * s < s * 0.009 ? '#ff7a6e' : '#d8263a'));
      p.add(tube([V(s * 0.009, 0.016, s * 0.002), V(s * 0.005, 0.026, 0.001), V(0, 0.031, 0.003)], 0.0011, 5, 3), '#6a8a3a');
    }
    p.add(ball(0.006, [0.004, 0.031, 0.006], [1.4, 0.3, 0.7], 0).rotateY(0.6), '#6fae4f');
  },
  'sand-bucket': (p) => {
    p.add(lathe([[0, 0], [0.011, 0], [0.0155, 0.022], [0.0138, 0.022], [0.0098, 0.002], [0, 0.002]], 10), '#5a9fe8');
    p.add(new THREE.CylinderGeometry(0.0128, 0.0128, 0.002, 10).translate(0, 0.016, 0), '#f0d69a');
    p.add(new THREE.TorusGeometry(0.0152, 0.001, 3, 8, Math.PI).translate(0, 0.022, 0), '#3f7fd0');
  },
  pinwheel: (p) => {
    p.add(post(0.0016, 0.0014, 0.052, [0, 0, 0], 5), '#b98a5a');
    const blade = new THREE.Shape();
    blade.moveTo(0, 0);
    blade.lineTo(0.016, 0.004);
    blade.lineTo(0.004, 0.016);
    blade.lineTo(0, 0);
    const colours = ['#e8473a', '#ffd23f', '#5aa0ff', '#7cc35a'];
    for (let i = 0; i < 4; i += 1) {
      const g = new THREE.ExtrudeGeometry(blade, { depth: 0.0012, bevelEnabled: false }).rotateZ((i * Math.PI) / 2).translate(0, 0.052, 0.002);
      p.add(g, colours[i]!, { flat: true });
    }
    p.add(ball(0.0028, [0, 0.052, 0.004], [1, 1, 1], 0), '#fff4dc');
  },
  'red-leaf': (p) => {
    p.add(slab(starShape(5, 0.023, 0.012), 0.0016, 0.001), (q) => new THREE.Color(Math.abs(q.x) < 0.0012 ? '#a8241a' : '#e0442e'));
    p.add(tube([V(0, 0.002, 0.008), V(0.002, 0.002, 0.018), V(0.006, 0.003, 0.026)], 0.0011, 4, 3), '#a8241a');
  },
  walnut: (p) => {
    p.add(ball(0.0135, [0, 0.012, 0], [1, 0.9, 1.08], 1), speckle('#c8a070', '#9a7448', 520, 4), { jitter: 0.08 });
    p.add(new THREE.TorusGeometry(0.0128, 0.0012, 3, 10).scale(1, 0.9, 1.08).translate(0, 0.012, 0), '#8a6440');
  },
  'tiny-pumpkin': (p) => {
    p.add(ball(0.019, [0, 0.0135, 0], [1, 0.7, 1], 1), (q) => new THREE.Color(Math.sin(Math.atan2(q.z, q.x) * 6) > 0.2 ? '#e8822e' : '#f59a3c'));
    p.add(post(0.0026, 0.0018, 0.008, [0, 0.025, 0], 5), '#6a7a3a');
  },
  apple: (p) => {
    p.add(ball(0.0155, [0, 0.0145, 0], [1, 0.92, 1], 1), (q) => new THREE.Color(q.y > 0.02 && q.x < 0 ? '#ff7a64' : '#e03a32'));
    p.add(post(0.0013, 0.0011, 0.009, [0, 0.026, 0], 4), '#7a5232');
    p.add(ball(0.006, [0.006, 0.033, 0], [1.4, 0.3, 0.7], 0).rotateZ(-0.3), '#6fae4f');
  },
  mitten: (p) => {
    const m = new THREE.Shape();
    m.moveTo(-0.012, -0.024);
    m.lineTo(0.012, -0.024);
    m.quadraticCurveTo(0.016, 0.004, 0.012, 0.014);
    m.quadraticCurveTo(0.004, 0.026, -0.006, 0.02);
    m.quadraticCurveTo(-0.012, 0.016, -0.012, 0.006);
    m.quadraticCurveTo(-0.022, 0.006, -0.02, -0.004);
    m.quadraticCurveTo(-0.016, -0.008, -0.012, -0.004);
    m.lineTo(-0.012, -0.024);
    p.add(slab(m, 0.006, 0.002), (q) => new THREE.Color(q.z > 0.016 ? '#fff6ec' : '#d8323a'));
  },
  'holly-sprig': (p) => {
    for (const [a, len] of [[0.3, 0.026], [2.4, 0.024], [4.3, 0.022]] as const) {
      p.add(ball(len * 0.5, [len * 0.5, 0.004, 0], [1, 0.16, 0.42], 1).rotateY(a), '#2f7a45', { flat: true });
    }
    for (const [x, z] of [[0.003, 0.002], [-0.003, 0.003], [0, -0.003]] as const) p.add(ball(0.0042, [x, 0.009, z], [1, 1, 1], 0), '#e02e36');
  },
  'snow-globe': (p) => {
    p.add(new THREE.CylinderGeometry(0.013, 0.015, 0.008, 10).translate(0, 0.004, 0), '#a8463a');
    p.add(ball(0.015, [0, 0.021, 0], [1, 1, 1], 1), (q) => new THREE.Color(Math.sin(q.x * 900) * Math.sin(q.y * 800) * Math.sin(q.z * 1000) > 0.6 ? '#ffffff' : q.y > 0.026 ? '#eef8ff' : '#cfe8fb'), { glow: 0.25 });
  },
  'jingle-bell': (p) => {
    p.add(ball(0.0105, [0, 0.0105, 0], [1, 1, 1], 1), (q) => new THREE.Color(Math.abs(q.y - 0.0105) < 0.0012 ? '#8a6420' : '#f2c94a'));
    p.add(new THREE.TorusGeometry(0.0035, 0.001, 3, 6).translate(0, 0.0225, 0), '#c9a03a');
  },
};

/* ------------------------------------------------------------------ one find, placed */

/** A find at (x, z): its model, turned and scaled, with `aFind` (index), `aBase` (its foot) and `aNew` per vertex. */
export function buildFind(view: FindView, x: number, z: number, yaw: number, float: boolean, fresh: boolean): THREE.BufferGeometry {
  const parts = new Parts();
  const k = FIND_IDS.indexOf(view.id);
  MODELS[view.id](parts, seededRandom(500 + k * 17), view.stage ?? 0);
  const g = parts.merge();
  const y = float ? WATER_Y : groundHeight(x, z) - 0.002;
  g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw), V(SCALE, SCALE, SCALE)));
  const n = g.getAttribute('position').count;
  g.setAttribute('aFind', new THREE.BufferAttribute(new Float32Array(n).fill(k), 1));
  g.setAttribute('aNew', new THREE.BufferAttribute(new Float32Array(n).fill(fresh ? 1 : 0), 1));
  g.setAttribute('aFloat', new THREE.BufferAttribute(new Float32Array(n).fill(float ? 1 : 0), 1));
  const base = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 1) base.set([x, y, z], i * 3);
  g.setAttribute('aBase', new THREE.BufferAttribute(base, 3));
  return g;
}

/* ------------------------------------------------------------------ material + layer */

interface FindUniforms {
  uNewK: { value: number };
  uNewShow: { value: number };
  uSwayK: { value: number };
  uBobK: { value: number };
  uGlowK: { value: number };
}

function findMaterial(): { material: THREE.MeshStandardMaterial; uniforms: FindUniforms } {
  const uniforms: FindUniforms = { uNewK: { value: 1 }, uNewShow: { value: 1 }, uSwayK: { value: 1 }, uBobK: { value: 1 }, uGlowK: { value: 0.2 } };
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { uTime: WORLD_TIME, uWind: WIND, uFrost: SEASON_UNIFORMS.uFrost });
    shader.vertexShader =
      `attribute vec3 aBase;\nattribute float aNew;\nattribute float aFloat;\nattribute float aGlow;\nattribute float aSway;\n` +
      `uniform float uNewK;\nuniform float uTime;\nuniform float uWind;\nuniform float uSwayK;\nuniform float uBobK;\n` +
      `varying float vTcNew;\nvarying float vTcGlow;\nvarying float vTcUp;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float tcH = max(0.0, transformed.y - aBase.y);
        transformed.x += sin(uTime * 1.6 + aBase.x * 1.7 + aBase.z) * 0.06 * tcH * aSway * uWind * uSwayK;
        transformed.z += cos(uTime * 1.3 + aBase.z * 1.3) * 0.035 * tcH * aSway * uWind * uSwayK;
        // the duck bobs and rocks a little on the pond
        float tcBob = sin(uTime * 1.4 + aBase.x * 3.0) * aFloat * uBobK;
        transformed.y += tcBob * 0.004;
        transformed.x += tcBob * tcH * 0.08;
        transformed = aBase + (transformed - aBase) * mix(1.0, max(0.0001, uNewK), aNew);
        vTcNew = aNew;
        vTcGlow = aGlow;
        vTcUp = normalize(mat3(modelMatrix) * objectNormal).y;`,
      );
    shader.fragmentShader =
      `uniform float uNewShow;\nuniform float uGlowK;\nuniform float uFrost;\nvarying float vTcNew;\nvarying float vTcGlow;\nvarying float vTcUp;\n` +
      `float tcBayer(vec2 p) { ivec2 q = ivec2(mod(p, 4.0)); int i = q.x + q.y * 4;\n` +
      `  float m[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);\n` +
      `  return (m[i] + 0.5) / 16.0; }\n` +
      shader.fragmentShader
        .replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>
          if (vTcNew > 0.5 && uNewShow < 0.999 && tcBayer(gl_FragCoord.xy) >= uNewShow) discard;`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          diffuseColor.rgb = mix(diffuseColor.rgb, ${glslColor('#f4f8ff')}, uFrost * smoothstep(0.6, 0.95, vTcUp) * (1.0 - vTcGlow) * 0.4);`,
        )
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * vTcGlow * uGlowK;`);
    // world kit (batch 4): the kit's toon ramp and painterly noise (no ink shells: finds are a few centimetres)
    kitShade(shader, { ink: false, fade: false });
  };
  material.customProgramCacheKey = () => 'island-finds-v1|kit';
  return { material, uniforms };
}

/** Where each placed find is (diagnostics, the QA hooks, the resolver). */
export interface FindInfo {
  id: FindId;
  x: number;
  z: number;
  y: number;
  stage: number;
  /** 0..1: how far it has grown (or faded) in. */
  shown: number;
}

const GROW_S = 0.9;
/**
 * world (b4 r2): the finds cast their small shadows only while the camera is this close to one of them ("Show me
 * where", a stroll's close-up). From Home's distance a find's shadow is a few pixels, and the whole cabinet's shadow
 * map was ~7–10k of a phone's 300k triangles.
 */
const FIND_SHADOW_NEAR = 2.8;
const FADE_S = 0.8;

/** The place the layer shows now: the resolver answers for it (a place's own pieces can move a find a little). */
let shownEnv = 'env-meadow';

/** QA (`findLook=<id>:<turn>:<elev>`): try a find's "Show me where" view live; empty clears. */
const lookQa = new Map<string, { turn?: number; elev?: number }>();
export function setFindLookQa(id: string, look: { turn?: number; elev?: number } | null): void {
  if (look) lookQa.set(id, look);
  else lookQa.delete(id);
}

registerFocusResolver('find', (id) => {
  if (!(FIND_IDS as readonly string[]).includes(id)) return null;
  const s = findSpotIn(id as FindId, shownEnv);
  const look = lookQa.get(id) ?? s.look;
  return { x: s.x, z: s.z, r: FIND_FOCUS_R, y: s.float ? WATER_Y : groundHeight(s.x, s.z), ...(look ? { turn: look.turn, elev: look.elev } : {}) };
});

export class FindLayer {
  readonly mesh: THREE.Mesh;
  private uniforms: FindUniforms;
  private key = '';
  private seen = false;
  private shown = new Map<FindId, number>();
  private placed: FindInfo[] = [];
  private anim = { t: -1, calm: false };
  /** The input last seen (an ordinary frame hands the same array and place: nothing is built or compared). */
  private lastViews: readonly FindView[] | null = null;
  private lastEnv = '';
  /** How many finds stand in the mesh. */
  count = 0;
  /** Bumped on every rebuild. */
  version = 0;

  constructor() {
    const { material, uniforms } = findMaterial();
    this.uniforms = uniforms;
    this.mesh = new THREE.Mesh(emptyGeometry(['aFind', 'aNew', 'aFloat']), material);
    this.mesh.name = 'island-finds';
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    shadowPass(this.mesh, { near: (camera) => this.near(camera, FIND_SHADOW_NEAR) });
    this.mesh.userData.dynamic = true;
    this.mesh.visible = false;
  }

  /** The finds to show, in this place. Rebuilds only when the finds, a seed's stage or the place change. */
  set(views: readonly FindView[], env: string, reduced: boolean): void {
    shownEnv = env;
    if (views === this.lastViews && env === this.lastEnv) return;
    this.lastViews = views;
    this.lastEnv = env;
    const key = `${env}|${views.map((v) => `${v.id}:${v.stage ?? 0}`).join(',')}`;
    if (key === this.key) return;
    this.key = key;
    // a find (or a seed's new stage) that wasn't here a moment ago grows in; on first sight everything is just there
    const fresh = new Set<FindId>();
    for (const v of views) {
      const was = this.shown.get(v.id);
      if (this.seen && (was === undefined || was !== (v.stage ?? 0))) fresh.add(v.id);
    }
    this.shown = new Map(views.map((v) => [v.id, v.stage ?? 0]));
    this.placed = views.map((v) => {
      const s = findSpotIn(v.id, env);
      const y = s.float ? WATER_Y : groundHeight(s.x, s.z);
      return { id: v.id, x: s.x, z: s.z, y, stage: v.stage ?? 0, shown: 1 };
    });
    const geos = views.map((v) => {
      const s = findSpotIn(v.id, env);
      return buildFind(v, s.x, s.z, s.yaw, !!s.float, fresh.has(v.id));
    });
    const merged = geos.length ? (mergeGeometries(geos, false) ?? emptyGeometry(['aFind', 'aNew', 'aFloat'])) : emptyGeometry(['aFind', 'aNew', 'aFloat']);
    for (const g of geos) g.dispose();
    merged.computeBoundingSphere();
    this.mesh.geometry.dispose();
    this.mesh.geometry = merged;
    this.mesh.visible = views.length > 0;
    this.count = views.length;
    this.version += 1;
    if (fresh.size) this.play(reduced);
    else if (!this.seen) this.finish();
    this.seen = true;
  }

  /** The newest finds grow in (reduced motion: fade in). */
  play(reduced: boolean): void {
    this.anim.t = 0;
    this.anim.calm = reduced;
    this.uniforms.uNewK.value = reduced ? 1 : 0.0001;
    this.uniforms.uNewShow.value = reduced ? 0 : 1;
  }

  private finish(): void {
    this.anim.t = -1;
    this.uniforms.uNewK.value = 1;
    this.uniforms.uNewShow.value = 1;
  }

  update(dt: number, night: number, reduced: boolean): void {
    const u = this.uniforms;
    u.uGlowK.value = 0.15 + THREE.MathUtils.smoothstep(night, 0.15, 0.7) * 1.2;
    u.uSwayK.value = reduced ? 0 : 1;
    u.uBobK.value = reduced ? 0 : 1;
    const a = this.anim;
    if (a.t < 0) return;
    a.t += dt;
    if (a.calm) {
      u.uNewShow.value = Math.min(1, a.t / FADE_S);
      if (a.t >= FADE_S) this.finish();
      return;
    }
    const x = Math.min(1, a.t / GROW_S);
    // a small overshoot, like the plants growing in
    const c1 = 1.6;
    u.uNewK.value = Math.max(0.0001, 1 + (c1 + 1) * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2));
    if (x >= 1) this.finish();
  }

  /** world (b4 r2): is the camera within `dist` of any find (no allocation)? */
  near(camera: THREE.Camera, dist: number): boolean {
    const e = camera.matrixWorld.elements;
    const d2 = dist * dist;
    for (let i = 0; i < this.placed.length; i += 1) {
      const p = this.placed[i]!;
      const dx = e[12]! - p.x;
      const dy = e[13]! - p.y;
      const dz = e[14]! - p.z;
      if (dx * dx + dy * dy + dz * dz < d2) return true;
    }
    return false;
  }

  /** Where each find stands (diagnostics). */
  info(): readonly FindInfo[] {
    const k = this.anim.t < 0 ? 1 : this.anim.calm ? Math.min(1, this.anim.t / FADE_S) : Math.min(1, this.anim.t / GROW_S);
    for (const p of this.placed) p.shown = +k.toFixed(2);
    return this.placed;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

/** Seeds' stages run 0..SPROUT_STAGES; everything else is always 0. */
export const stageFor = (id: FindId, stage: number): number => (isSeedFind(id) ? Math.max(0, Math.min(SPROUT_STAGES, Math.floor(stage))) : 0);
