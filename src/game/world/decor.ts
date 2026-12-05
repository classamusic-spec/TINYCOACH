/**
 * Island decor in 3D (catalog: features/garden/decorCatalog.ts · rules: game/rules/decor.ts · saved: pet.decor).
 * Every piece is a vinyl-toy kit piece (rounded, bevelled, vertex-coloured, the bench's and the lantern's look) in a
 * fixed spot:
 *  - the bench slot (BENCH): garden bench · log bench · painted bench · swing seat. Every style keeps the seat at the
 *    owl's height and the backrest's top where the songbird perches, and stays inside the bench's walk-map circle;
 *  - the lantern slot (LANTERN): glass lantern · paper lantern · mushroom lamp · bluebell lamp · star lamp, each with
 *    one glowing part that lights up at night, inside the old lantern's reach and height;
 *  - the flower bed (front garden, right of the lantern, clear of the path and the week bed): wildflower patch ·
 *    herb planter · tulip bed;
 *  - the birdbath (behind the pond) and the picnic blanket (on the lawn in front of the pond), the wind chime (under
 *    the eaves by the door) and the bunting (swagged along the eaves);
 *  - cottage paint (walls, roof, door, trim) and framed postcard sets (on the wall right of the window).
 *
 * Draw cost: all free-standing pieces, the bunting and the chime are ONE merged mesh (plus its shadow) with a per-vertex
 * wind sway for flowers, flags and chimes; the lantern keeps one glowing glass and one glow sprite whatever its style
 * (the director's night glow drives them, as before); paint and frames are rebuilt into the cottage's own batch. The
 * old bench and lantern post left the island's static batch, so the scene costs +1 draw (+1 shadow) over the old one,
 * however much is placed. Rebuilds happen only when the placed pieces or the place change, never per frame.
 *
 * Cottage pieces show wherever the cottage stands (walkMap.ts `cottageShown`); everything else in every place.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { inSlot } from '@/game/rules/decor';
import { puffyFlowerGeometry, radialTexture } from '@/game/pet/geometry';
import { batchStatic } from './batch';
import { WIND, WORLD_TIME, smoothByPosition } from './foliage';
import { groundHeight } from './island';
import { NIGHT } from './palette';
import { BENCH, COTTAGE_SCALE, COTTAGE_YAW, HOUSE, LANTERN } from './layout';
import { seededRandom } from './noise';
import {
  buildBench,
  buildCottage,
  buildLantern,
  CLASSIC_PAINT,
  kitMaterial,
  KIT_GOLD,
  lathe,
  onWall,
  paint,
  rbox,
  ROOF_H,
  ROOF_R,
  ROOF_Y,
  softExtrude,
  tube,
  type CottagePaint,
  type Lantern,
} from './props';
import { cottageShown, type DecorSpot, type Obstacle } from './walkMap';
import { createKitMaterial, INK, inkOf, inkShell, kitShadow, splitInk, withKitAttributes } from './kit';

// ------------------------------------------------------------------ spots and looks

/** Fixed spots of the pieces that stand on their own (world x/z; yaw turns the piece's front, +z, toward the camera). */
export const DECOR_SPOTS = {
  /** Front garden, right of the lantern: clear of the path, the mailbox and every place's own pieces. */
  bed: { x: 1.55, z: 2.5, yaw: -0.45 },
  /** Behind the pond, between its bank and the bunny's lawn. */
  birdbath: { x: -1.75, z: -0.1, yaw: 0.5 },
  /** The lawn in front of the pond, left of the path (between the woodland's toadstools and the realms' gems). */
  blanket: { x: -1.53, z: 2.47, yaw: 0.32 },
} as const;

/** Cottage paints (CLASSIC_PAINT in props.ts is the default). */
export const COTTAGE_PAINTS: Record<string, CottagePaint> = {
  'paint-classic': CLASSIC_PAINT,
  'paint-sage': { plaster: '#e2edcd', warm: '#cddab2', roof: ['#7fae6c', '#6e9e5e', '#7fae6c'], underside: '#3f6a42', door: ['#b97d4f', '#ab7045'], trim: '#f6eed8' },
  'paint-butter': { plaster: '#ffe9a6', warm: '#f6d383', roof: ['#ec8e6a', '#de7d5c', '#ec8e6a'], underside: '#a2503f', door: ['#7eaedb', '#6f9fcd'], trim: '#e0a868' },
  'paint-rose': { plaster: '#ffdade', warm: '#f6c1c8', roof: ['#dc7492', '#cb6483', '#dc7492'], underside: '#8f3b5a', door: ['#a6dcc4', '#95ceb5'], trim: '#fff7ee' },
  'paint-sky': { plaster: '#d9ecfb', warm: '#c1dbf1', roof: ['#5070bd', '#4462ad', '#5070bd'], underside: '#28407e', door: ['#f6c95c', '#eab94c'], trim: '#fffcf4' },
  // (b11) the decor sets' paints: seaside (white walls with a band of blue waves, a blue-and-white striped roof, a
  // sea-glass door) and toadstool (cream walls under a red roof with cream spots)
  'paint-seaside': {
    plaster: '#f8fbff',
    warm: '#e2ecf4',
    roof: ['#3d78c2', '#f2f6fb', '#3d78c2'],
    underside: '#24508f',
    door: ['#7fcfc4', '#6cbfb3'],
    trim: '#3d78c2',
    band: { color: '#5b9be0', crest: '#d8ecff', y0: 0.15, y1: 0.31, waves: 9 },
  },
  'paint-toadstool': { plaster: '#fff4e2', warm: '#f2dec0', roof: ['#e6534a', '#d94640', '#e6534a'], underside: '#8f2a2a', door: ['#a5704a', '#94623e'], trim: '#f6eadc', roofSpots: '#fff6e8' },
};

/** Each lantern's glowing part: pane colour, its glow, and the glow sprite's tint. */
interface LampLook {
  color: string;
  emissive: string;
  glow: string;
}

// ------------------------------------------------------------------ kit helpers

const C = (hex: string) => new THREE.Color(hex);
const V = new THREE.Vector3();

/**
 * Wind sway per vertex (`aSway`: how far it may move, its phase). Every part gets one (0 = still) so all parts merge.
 * `amount(p)` is in world units at that local point (a flower head a centimetre, a flag's tip a little more).
 */
function swayed(g: THREE.BufferGeometry, amount?: (p: THREE.Vector3) => number, phase = 0): THREE.BufferGeometry {
  const pos = g.getAttribute('position');
  const a = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i += 1) {
    a[i * 2] = amount ? Math.max(0, amount(V.fromBufferAttribute(pos, i))) : 0;
    a[i * 2 + 1] = phase;
  }
  g.setAttribute('aSway', new THREE.BufferAttribute(a, 2));
  return g;
}

/** A painted, still part. */
const part = (geo: THREE.BufferGeometry, color: THREE.ColorRepresentation | ((p: THREE.Vector3, n: THREE.Vector3) => THREE.Color)) => swayed(paint(geo, color));

/** A painted part that sways above `base` (amount grows with height: `k` per unit). */
const leafy = (geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, base: number, k: number, phase: number) =>
  swayed(paint(geo, color), (p) => (p.y - base) * k, phase);

/** Marks a part that keeps a soft glow of its own colour at night (the mushroom lamp's spots, the star lamp's moon). */
function glowing(g: THREE.BufferGeometry): THREE.BufferGeometry {
  g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(1), 1));
  return g;
}

/** Ensure a geometry carries a sway attribute (pieces taken from the props kit). */
function still(g: THREE.BufferGeometry): THREE.BufferGeometry {
  return g.getAttribute('aSway') ? g : swayed(g);
}

/** Bake parts into world space with a placement matrix. */
function placed(parts: THREE.BufferGeometry[], m: THREE.Matrix4): THREE.BufferGeometry[] {
  return parts.map((g) => g.applyMatrix4(m));
}

const placeAt = (x: number, z: number, yaw: number, lift = 0) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, groundHeight(x, z) + lift, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(1, 1, 1));

function heartShape(s: number): THREE.Shape {
  const h = new THREE.Shape();
  h.moveTo(0, -s);
  h.bezierCurveTo(-s * 0.35, -s * 0.62, -s * 1.05, -s * 0.18, -s * 0.92, s * 0.32);
  h.bezierCurveTo(-s * 0.8, s * 0.78, -s * 0.22, s * 0.86, 0, s * 0.42);
  h.bezierCurveTo(s * 0.22, s * 0.86, s * 0.8, s * 0.78, s * 0.92, s * 0.32);
  h.bezierCurveTo(s * 1.05, -s * 0.18, s * 0.35, -s * 0.62, 0, -s);
  return h;
}

function starShape(R: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i += 1) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? R : r;
    if (i === 0) s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  s.closePath();
  return s;
}

/** A small rounded blob (moss, a herb leaf cluster, a berry). */
const blob = (r: number, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 6, 4).scale(sx, sy, sz);

// ------------------------------------------------------------------ benches (seat along x, front +z)

/** The garden bench as it has always been (props.ts). */
function classicBench(): THREE.BufferGeometry[] {
  const g = buildBench(0, 0, 0);
  const mesh = g.children[0] as THREE.Mesh;
  const geo = mesh.geometry.clone();
  mesh.geometry.dispose();
  (mesh.material as THREE.Material).dispose();
  return [still(geo)];
}

/** Seat slats + two backrest slats, exactly where the classic bench has them (owl on the seat, songbird on top). */
function slats(color: () => THREE.Color): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 3; k += 1) out.push(part(rbox(0.66, 0.03, 0.056, 0.012).translate(0, 0.21, -0.062 + k * 0.064), color()));
  for (let k = 0; k < 2; k += 1) out.push(part(rbox(0.64, 0.052, 0.026, 0.011).rotateX(-0.16).translate(0, 0.3 + k * 0.078, -0.118 - k * 0.013), color()));
  return out;
}

/** Sky-blue slats, cream legs with round finials, a puffy heart between the backrest slats. */
function paintedBench(): THREE.BufferGeometry[] {
  const rand = seededRandom(23);
  const out = slats(() => C('#7fc3ec').offsetHSL(0, 0, (rand() - 0.5) * 0.05));
  const cream = '#fbf4e6';
  for (const sx of [-0.27, 0.27]) {
    out.push(part(rbox(0.045, 0.2, 0.045, 0.014).translate(sx, 0.1, 0.066), cream));
    out.push(part(rbox(0.045, 0.44, 0.045, 0.014).translate(0, 0.22, 0).rotateX(-0.14).translate(sx, 0, -0.098), cream));
    out.push(part(new THREE.SphereGeometry(0.03, 10, 8).translate(sx, 0.455, -0.16), cream));
  }
  out.push(part(rbox(0.56, 0.026, 0.026, 0.01).translate(0, 0.07, -0.016), cream));
  const heart = softExtrude(heartShape(0.04), 0.012, 0.008, 0.008, 2, 6);
  out.push(part(heart.rotateX(-0.16).translate(0, 0.338, -0.098), '#ff8fb0'));
  return out;
}

/** A split log on two stumps, a branch backrest on forked posts, moss. */
function logBench(): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const bark = C('#7c4f2e');
  const barkLight = C('#93633c');
  const wood = C('#ecca94');
  const ring = C('#c99a62');
  const c = new THREE.Color();
  // the log: a cylinder along x, its top sawn flat at 0.222 (the owl's seat)
  const R = 0.088;
  const log = new THREE.CylinderGeometry(R, R, 0.66, 16, 1).rotateZ(Math.PI / 2);
  const p = log.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) if (p.getY(i) > 0.03) p.setY(i, 0.03);
  log.computeVertexNormals();
  smoothByPosition(log);
  out.push(
    part(log.translate(0, 0.192, 0), (q, n) => {
      if (Math.abs(n.x) > 0.7) return c.copy(wood).lerp(ring, Math.round(Math.hypot(q.y - 0.192, q.z) * 60) % 2 === 0 ? 0.55 : 0);
      if (q.y > 0.214) return c.copy(wood);
      return c.copy(bark).lerp(barkLight, Math.sin(q.x * 70) > 0.6 ? 0.6 : 0);
    }),
  );
  // two stumps
  for (const sx of [-0.21, 0.21]) {
    out.push(part(new THREE.CylinderGeometry(0.06, 0.075, 0.13, 12).translate(sx, 0.065, 0), (q) => (q.y > 0.125 ? c.copy(wood) : c.copy(bark))));
  }
  // the backrest: a thinner branch on two forked posts, its top at the songbird's 0.405
  out.push(part(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 10, 1).rotateZ(Math.PI / 2).translate(0, 0.375, -0.135), (_q, n) => (Math.abs(n.x) > 0.7 ? c.copy(wood) : c.copy(barkLight))));
  for (const sx of [-0.25, 0.25]) {
    out.push(part(new THREE.CylinderGeometry(0.02, 0.026, 0.36, 8).translate(sx, 0.18, -0.13), bark));
    out.push(part(new THREE.CylinderGeometry(0.012, 0.016, 0.1, 6).rotateZ(sx > 0 ? -0.6 : 0.6).translate(sx + (sx > 0 ? 0.028 : -0.028), 0.39, -0.13), bark));
  }
  // moss tufts and a tiny mushroom
  const moss = '#79b85a';
  out.push(part(blob(0.03, 1.4, 0.5, 1).translate(0.3, 0.2, 0.045), moss));
  out.push(part(blob(0.026, 1.2, 0.5, 1).translate(-0.31, 0.14, 0.03), moss));
  out.push(part(blob(0.03, 1.3, 0.6, 1.2).translate(0.21, 0.01, 0.06), moss));
  out.push(part(new THREE.CylinderGeometry(0.008, 0.01, 0.035, 6).translate(-0.16, 0.0175, 0.085), '#fff3e0'));
  out.push(part(new THREE.SphereGeometry(0.02, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.75, 1).translate(-0.16, 0.033, 0.085), '#ef5f57'));
  return out;
}

/**
 * A hanging seat in an A-frame: the seat and backrest where the classic bench has them (the owl sits, the songbird
 * perches), a cushion on the right, ropes up to the beam. The legs stay inside the bench's walk-map circle (0.35).
 */
function swingSeat(): THREE.BufferGeometry[] {
  const rand = seededRandom(41);
  const wood = '#c48c55';
  const frame = '#9b6a3e';
  const out: THREE.BufferGeometry[] = [];
  // seat + backrest (cream painted, a touch shorter than the bench so the frame fits around it)
  for (let k = 0; k < 3; k += 1) out.push(part(rbox(0.54, 0.03, 0.056, 0.012).translate(0, 0.21, -0.062 + k * 0.064), C('#fff3dc').offsetHSL(0, 0, (rand() - 0.5) * 0.04)));
  for (let k = 0; k < 2; k += 1) out.push(part(rbox(0.54, 0.052, 0.026, 0.011).rotateX(-0.16).translate(0, 0.3 + k * 0.078, -0.118 - k * 0.013), C('#fff3dc').offsetHSL(0, 0, (rand() - 0.5) * 0.04)));
  // side rails holding seat and back together
  for (const sx of [-0.28, 0.28]) {
    out.push(part(rbox(0.026, 0.026, 0.19, 0.01).translate(sx, 0.2, 0.0), wood));
    out.push(part(rbox(0.026, 0.2, 0.026, 0.01).rotateX(-0.16).translate(sx, 0.31, -0.115), wood));
  }
  // a mint cushion on the right end
  out.push(part(rbox(0.2, 0.04, 0.15, 0.018).translate(0.15, 0.245, 0.0), '#a6e2c8'));
  out.push(part(blob(0.012).translate(0.15, 0.267, 0.0), '#7cc8a6'));
  // the A-frame: two legs a side meeting under the beam; the beam on top
  const top = 0.8;
  for (const sx of [-0.305, 0.305]) {
    for (const sz of [-0.125, 0.125]) {
      // each leg leans in from its foot to the beam
      const leg = rbox(0.038, 0.83, 0.038, 0.014).translate(0, 0.415, 0).rotateX(-Math.atan2(sz, top));
      out.push(part(leg.translate(sx, 0, sz), frame));
    }
  }
  out.push(part(rbox(0.7, 0.05, 0.05, 0.02).translate(0, top, 0), wood));
  // ropes: beam → seat corners and backrest ends
  const rope = '#e2cfa6';
  for (const sx of [-0.26, 0.26]) {
    out.push(part(tube([[sx, top - 0.02, 0.01], [sx, 0.5, 0.03], [sx, 0.226, 0.07]], 0.0065, 8, 4), rope));
    out.push(part(tube([[sx, top - 0.02, -0.01], [sx, 0.6, -0.06], [sx, 0.42, -0.14]], 0.0065, 8, 4), rope));
  }
  return out;
}

/**
 * (b11, Seaside set) Bleached driftwood: three uneven seat planks, a long branch along the back (the songbird's perch)
 * over a thinner one, crossed driftwood legs lashed with rope at each end, and a coral starfish resting on the seat.
 */
function driftwoodBench(): THREE.BufferGeometry[] {
  const rand = seededRandom(73);
  const out: THREE.BufferGeometry[] = [];
  const drift = () => C('#d8cdb8').offsetHSL((rand() - 0.5) * 0.02, (rand() - 0.5) * 0.06, (rand() - 0.5) * 0.06);
  const grain = C('#b9ab92');
  const c = new THREE.Color();
  for (let k = 0; k < 3; k += 1) {
    const base = drift();
    const plank = rbox(0.62 - k * 0.02, 0.03, 0.054, 0.013).rotateY((rand() - 0.5) * 0.05).translate((rand() - 0.5) * 0.02, 0.208, -0.062 + k * 0.064);
    out.push(part(plank, (q) => c.copy(base).lerp(grain, Math.sin(q.x * 90 + k) > 0.75 ? 0.5 : 0)));
  }
  // the backrest: the long branch on top (its top at the songbird's 0.405), a thinner one below
  const branch = (y: number, r: number, bend: number) => {
    const base = drift();
    return part(tube([[-0.3, y - bend, -0.135], [-0.11, y + bend * 0.5, -0.138], [0.1, y, -0.134], [0.3, y - bend, -0.136]], r, 18, 7), (q) => c.copy(base).lerp(grain, Math.abs(Math.sin(q.x * 40)) < 0.15 ? 0.5 : 0));
  };
  out.push(branch(0.379, 0.026, 0.006));
  out.push(branch(0.29, 0.018, 0.004));
  // legs: a crossed pair at each end, and an upright at the back holding the branches; rope where they meet
  const rope = '#e2cfa6';
  for (const sx of [-0.27, 0.27]) {
    for (const lean of [-1, 1]) out.push(part(tube([[sx - 0.02, 0.0, -0.06 * lean], [sx, 0.1, 0], [sx + 0.015, 0.2, 0.065 * lean]], 0.017, 6, 6), drift()));
    out.push(part(tube([[sx, 0.0, -0.13], [sx + 0.006, 0.2, -0.134], [sx, 0.4, -0.136]], 0.019, 8, 6), drift()));
    out.push(part(new THREE.TorusGeometry(0.024, 0.006, 5, 12).rotateY(Math.PI / 2).translate(sx, 0.1, 0), rope));
    out.push(part(new THREE.TorusGeometry(0.026, 0.006, 5, 12).rotateX(Math.PI / 2).translate(sx + 0.004, 0.38, -0.135), rope));
  }
  // a coral starfish on the right of the seat (the owl sits on the left)
  out.push(part(softExtrude(starShape(0.05, 0.022), 0.008, 0.006, 0.006, 2, 3).rotateX(-Math.PI / 2).rotateY(0.4).translate(0.21, 0.233, 0.01), '#ff9a7a'));
  return out;
}

/**
 * (b11, Mushroom set) A seat on two plump mushroom stems, and for a backrest a long red toadstool cap with cream spots,
 * its top where the songbird perches; two baby toadstools by the feet.
 */
function toadstoolBench(): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const cream = '#fff3df';
  // the seat: a smooth pale slab, its top at the owl's 0.222
  out.push(part(rbox(0.6, 0.04, 0.16, 0.02).translate(0, 0.202, -0.005), '#ecd2a8'));
  out.push(part(rbox(0.56, 0.008, 0.12, 0.004).translate(0, 0.2235, -0.005), '#f4e0bc'));
  // the stems under it: flared at the foot, gills under the seat
  for (const sx of [-0.21, 0.21]) {
    out.push(part(lathe([[0, 0], [0.07, 0], [0.074, 0.02], [0.056, 0.06], [0.05, 0.13], [0.056, 0.17], [0.08, 0.183], [0, 0.185]], 14).translate(sx, 0, -0.005), cream));
  }
  // two stems up the back into the cap
  for (const sx of [-0.19, 0.19]) out.push(part(new THREE.CylinderGeometry(0.026, 0.03, 0.14, 10).translate(sx, 0.27, -0.125), cream));
  // the cap: a long half-ellipsoid standing behind the seat, red with cream spots on its face and top
  const capC = { x: 0, y: 0.31, z: -0.13 };
  const capR = { x: 0.31, y: 0.104, z: 0.046 };
  const red = C('#e6534a');
  const deep = C('#c63c3c');
  const c = new THREE.Color();
  out.push(part(new THREE.SphereGeometry(1, 28, 14).scale(capR.x, capR.y, capR.z).translate(capC.x, capC.y, capC.z), (q) => c.copy(deep).lerp(red, THREE.MathUtils.smoothstep(q.y, capC.y - capR.y * 0.6, capC.y + capR.y * 0.4))));
  const spots: [number, number][] = [[-0.2, 0.32], [-0.09, 0.36], [0.03, 0.33], [0.14, 0.36], [0.23, 0.31], [-0.15, 0.27], [0.09, 0.27]];
  for (const [x, y] of spots) {
    // on the cap's front face: z from the ellipsoid at (x, y)
    const k = 1 - (x / capR.x) ** 2 - ((y - capC.y) / capR.y) ** 2;
    if (k <= 0.02) continue;
    const z = capC.z + capR.z * Math.sqrt(k);
    const n = new THREE.Vector3(x / capR.x ** 2, (y - capC.y) / capR.y ** 2, (z - capC.z) / capR.z ** 2).normalize();
    out.push(part(blob(0.018, 1, 1, 0.3).lookAt(n).translate(x, y, z + 0.001), '#fff8ec'));
  }
  // baby toadstools by the feet
  for (const [x, z, sc] of [[-0.3, 0.06, 1], [0.31, 0.04, 0.8]] as const) {
    out.push(part(new THREE.CylinderGeometry(0.01 * sc, 0.013 * sc, 0.045 * sc, 8).translate(x, 0.0225 * sc, z), cream));
    out.push(part(new THREE.SphereGeometry(0.03 * sc, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1).translate(x, 0.04 * sc, z), '#ef5f57'));
  }
  return out;
}

const BENCHES: Record<string, () => THREE.BufferGeometry[]> = {
  'bench-classic': classicBench,
  'bench-log': logBench,
  'bench-painted': paintedBench,
  'bench-swing': swingSeat,
  'bench-driftwood': driftwoodBench,
  'bench-toadstool': toadstoolBench,
};
/** Highest point of each bench style (the walk map's line of sight). */
const BENCH_TOP: Record<string, number> = { 'bench-classic': 0.44, 'bench-log': 0.42, 'bench-painted': 0.49, 'bench-swing': 0.83, 'bench-driftwood': 0.43, 'bench-toadstool': 0.42 };

// ------------------------------------------------------------------ lanterns (post at the origin, the hook toward +x)

interface Lamp {
  kit: THREE.BufferGeometry[];
  /** The glowing part (the director's night glow lights it). */
  glass: THREE.BufferGeometry;
  /** Where the glow sprite sits, and its size. */
  glow: [number, number, number];
  glowSize: number;
  look: LampLook;
}

function classicLamp(): Lamp {
  const l = buildLantern(0, 0);
  const [kit, glass] = l.group.children as [THREE.Mesh, THREE.Mesh, THREE.Sprite];
  const kitGeo = still(kit.geometry.clone());
  const glassGeo = glass.geometry.clone().translate(glass.position.x, 0, 0);
  for (const m of [kit, glass]) {
    m.geometry.dispose();
    (m.material as THREE.Material).dispose();
  }
  (l.glow.material as THREE.Material).dispose();
  return { kit: [kitGeo], glass: glassGeo, glow: [0.18, 0.6, 0], glowSize: 0.42, look: { color: '#ffe9b8', emissive: '#ffbe5c', glow: '#ffd68c' } };
}

/** A bamboo post and hook with a round paper lantern (ribs, lacquered caps, a tassel). */
function paperLamp(): Lamp {
  const kit: THREE.BufferGeometry[] = [];
  const bamboo = C('#c7b067');
  const node = C('#a48f4c');
  const c = new THREE.Color();
  kit.push(part(lathe([[0, -0.01], [0.07, -0.01], [0.075, 0.012], [0.06, 0.03], [0.03, 0.045], [0, 0.05]], 10), '#8a6a3c'));
  kit.push(part(new THREE.CylinderGeometry(0.019, 0.022, 0.74, 10, 8).translate(0, 0.39, 0), (q) => c.copy(bamboo).lerp(node, Math.abs(((q.y + 0.04) % 0.18) - 0.09) < 0.01 ? 1 : 0)));
  const hx = 0.17;
  kit.push(part(tube([[0, 0.72, 0], [0.04, 0.765, 0], [0.11, 0.775, 0], [hx, 0.765, 0]], 0.011, 12, 6), bamboo));
  kit.push(part(new THREE.CylinderGeometry(0.0035, 0.0035, 0.06, 4).translate(hx, 0.73, 0), '#5b3a26'));
  // lantern caps, ribs and tassel
  const cy = 0.6;
  const R = 0.078;
  kit.push(part(new THREE.CylinderGeometry(0.028, 0.034, 0.018, 12).translate(hx, cy + R * 0.86 + 0.006, 0), '#3d2b2b'));
  kit.push(part(new THREE.CylinderGeometry(0.034, 0.028, 0.018, 12).translate(hx, cy - R * 0.86 - 0.006, 0), '#3d2b2b'));
  for (const y of [-0.5, 0, 0.5]) {
    const rr = Math.sqrt(1 - y * y) * R * 1.005;
    kit.push(part(new THREE.TorusGeometry(rr, 0.0032, 4, 24).rotateX(Math.PI / 2).translate(hx, cy + y * R * 0.86, 0), '#d8503f'));
  }
  kit.push(part(tube([[hx, cy - R - 0.01, 0], [hx, cy - R - 0.045, 0.002], [hx + 0.004, cy - R - 0.07, 0]], 0.006, 6, 4), '#e0574a'));
  const glass = new THREE.SphereGeometry(R, 20, 14).scale(1, 0.86, 1).translate(hx, cy, 0);
  return { kit, glass, glow: [hx, cy, 0], glowSize: 0.5, look: { color: '#ffc8a8', emissive: '#ff8f5e', glow: '#ffb48a' } };
}

/** A plump toadstool: a cream stem with a little door, a glowing spotted cap, two baby mushrooms. */
function mushroomLamp(): Lamp {
  const kit: THREE.BufferGeometry[] = [];
  kit.push(part(lathe([[0, -0.005], [0.085, -0.005], [0.09, 0.02], [0.075, 0.06], [0.064, 0.16], [0.06, 0.27], [0.055, 0.3], [0, 0.3]], 16), '#fff3df'));
  // a tiny arched door and a window on the stem (front, +z)
  kit.push(part(rbox(0.04, 0.07, 0.012, 0.012).translate(0, 0.07, 0.074), '#b27a4c'));
  kit.push(part(new THREE.SphereGeometry(0.005, 6, 4).translate(0.012, 0.07, 0.082), KIT_GOLD));
  // the cap's spots sit just proud of the glowing cap
  const capR = 0.2;
  const capH = 0.15;
  const capY = 0.27;
  const spots: [number, number][] = [[0.3, 0.5], [1.4, 0.42], [2.6, 0.55], [3.7, 0.4], [4.9, 0.5], [5.6, 0.25], [0.9, 0.12], [2.1, 0.2], [3.2, 0.15], [4.3, 0.2]];
  for (const [a, t] of spots) {
    // t: 0 at the rim … 1 at the top; on the dome y = capH * sqrt(1 - r²/R²)
    const r = capR * (1 - t) * 0.96;
    const y = capY + capH * Math.sqrt(Math.max(0, 1 - (r / capR) ** 2));
    const s = 0.024 - t * 0.008;
    // (flat against the dome: the thin axis turned along the cap's normal there)
    const normal = new THREE.Vector3((Math.cos(a) * r) / capR ** 2, (y - capY) / capH ** 2, (Math.sin(a) * r) / capR ** 2);
    kit.push(glowing(part(blob(s, 1, 1, 0.35).lookAt(normal).translate(Math.cos(a) * r, y + 0.002, Math.sin(a) * r), '#fff8ec')));
  }
  // two baby mushrooms
  for (const [x, z, s] of [[0.13, 0.08, 1], [-0.11, 0.12, 0.8]] as const) {
    kit.push(part(new THREE.CylinderGeometry(0.012 * s, 0.016 * s, 0.05 * s, 8).translate(x, 0.025 * s, z), '#fff3df'));
    kit.push(part(new THREE.SphereGeometry(0.032 * s, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1).translate(x, 0.045 * s, z), '#ef5f57'));
  }
  const glass = lathe([[0.03, capY - 0.012], [capR * 0.6, capY - 0.01], [capR * 0.95, capY - 0.004], [capR, capY + 0.01], [capR * 0.97, capY + 0.05], [capR * 0.85, capY + 0.095], [capR * 0.6, capY + 0.13], [capR * 0.3, capY + 0.147], [0, capY + capH]], 24);
  return { kit, glass, glow: [0, 0.34, 0], glowSize: 0.62, look: { color: '#ff97a6', emissive: '#ff5f7e', glow: '#ff9fb0' } };
}

/** A curly green stem with two bluebells lit from inside, leaves at its foot. */
function bluebellLamp(): Lamp {
  const kit: THREE.BufferGeometry[] = [];
  const stem = '#4f9a45';
  kit.push(part(tube([[0, -0.01, 0], [0.01, 0.25, 0], [-0.01, 0.5, 0], [0.02, 0.68, 0], [0.09, 0.77, 0], [0.16, 0.76, 0], [0.19, 0.71, 0]], 0.014, 28, 6), stem));
  kit.push(part(tube([[-0.005, 0.46, 0], [-0.06, 0.53, 0.01], [-0.11, 0.535, 0.01], [-0.13, 0.5, 0.01]], 0.009, 14, 5), stem));
  // leaves at the foot (long and arching)
  for (const [a, len] of [[0.4, 0.2], [2.3, 0.18], [4.1, 0.22]] as const) {
    const leaf = new THREE.SphereGeometry(1, 10, 6).scale(0.022, 0.006, len / 2).translate(0, 0, len / 2).rotateX(-0.75).rotateY(a);
    kit.push(leafy(leaf, '#5fae4e', 0, 0.06, a));
  }
  // the bells' green caps (calyx)
  const bell = (x: number, y: number, s: number) => {
    kit.push(part(new THREE.SphereGeometry(0.018 * s, 10, 6).scale(1, 0.7, 1).translate(x, y + 0.004, 0), '#5fae4e'));
    return lathe([[0, 0], [0.014, -0.004], [0.03, -0.018], [0.04, -0.045], [0.046, -0.07], [0.056, -0.083], [0.05, -0.088], [0.036, -0.08], [0, -0.075]], 16)
      .scale(s, s, s)
      .translate(x, y, 0);
  };
  const glass = mergeGeometries([bell(0.19, 0.705, 1.35), bell(-0.13, 0.495, 1.12)].map((g) => (g.index ? g.toNonIndexed() : g)))!;
  return { kit, glass, glow: [0.08, 0.62, 0], glowSize: 0.55, look: { color: '#c9d4ff', emissive: '#8c9dff', glow: '#b3c2ff' } };
}

/** A slim navy post with gold bands, a glowing star on top and a little crescent moon. */
function starLamp(): Lamp {
  const kit: THREE.BufferGeometry[] = [];
  const navy = '#34457f';
  kit.push(part(lathe([[0, -0.01], [0.075, -0.01], [0.078, 0.012], [0.06, 0.032], [0.032, 0.05], [0, 0.055]], 12), navy));
  kit.push(part(new THREE.CylinderGeometry(0.018, 0.024, 0.5, 10).translate(0, 0.29, 0), navy));
  for (const y of [0.06, 0.3, 0.53]) kit.push(part(new THREE.TorusGeometry(0.024, 0.006, 5, 14).rotateX(Math.PI / 2).translate(0, y, 0), KIT_GOLD));
  kit.push(part(new THREE.SphereGeometry(0.026, 10, 8).translate(0, 0.545, 0), KIT_GOLD));
  // a crescent moon leaning on the star (cream), the star's own glow does the rest
  const moon = new THREE.Shape();
  moon.absarc(0, 0, 0.05, 0.6, Math.PI * 2 - 0.6, false);
  moon.absarc(0.022, 0, 0.04, Math.PI * 2 - 0.9, 0.9, true);
  kit.push(glowing(part(softExtrude(moon, 0.008, 0.006, 0.006, 2, 8).translate(0, 0, -0.007).rotateY(Math.PI).translate(0.115, 0.6, 0.0), '#fff1c4')));
  const star = softExtrude(starShape(0.115, 0.052), 0.02, 0.014, 0.012, 3, 4);
  star.translate(0, 0, -0.01);
  // (the group turns by π: build it facing −z so it faces the path and the camera)
  const glass = star.rotateY(Math.PI).rotateZ(0.12).translate(0, 0.67, 0);
  return { kit, glass, glow: [0, 0.67, 0], glowSize: 0.6, look: { color: '#ffe48a', emissive: '#ffbf2e', glow: '#ffd96a' } };
}

/**
 * (b11, Seaside set) A weathered pole wrapped in rope, on a few beach stones, with a red-and-white buoy hanging from
 * its hook: the buoy's white middle is the glowing part.
 */
function buoyLamp(): Lamp {
  const kit: THREE.BufferGeometry[] = [];
  const pole = C('#a89a84');
  const poleDark = C('#8c7e68');
  const c = new THREE.Color();
  kit.push(part(new THREE.CylinderGeometry(0.02, 0.025, 0.76, 10, 6).translate(0, 0.38, 0), (q) => c.copy(pole).lerp(poleDark, Math.sin(q.y * 50) > 0.7 ? 0.6 : 0)));
  for (const y of [0.16, 0.19, 0.22, 0.52, 0.55]) kit.push(part(new THREE.TorusGeometry(0.026, 0.006, 5, 14).rotateX(Math.PI / 2).translate(0, y, 0), '#e2cfa6'));
  // beach stones round the foot
  for (const [x, z, r] of [[0.06, 0.03, 0.04], [-0.05, 0.05, 0.034], [-0.02, -0.06, 0.036]] as const) kit.push(part(blob(r, 1.3, 0.6, 1.1).translate(x, 0.01, z), x > 0 ? '#c9bfae' : '#b8ad9a'));
  const hx = 0.17;
  kit.push(part(tube([[0, 0.72, 0], [0.04, 0.765, 0], [0.11, 0.775, 0], [hx, 0.765, 0]], 0.012, 12, 6), pole));
  kit.push(part(new THREE.CylinderGeometry(0.0035, 0.0035, 0.05, 4).translate(hx, 0.735, 0), '#4a4a52'));
  // the buoy: a red cap and a red base round the glowing white middle, a ring on top
  const cy = 0.6;
  kit.push(part(lathe([[0.0, cy + 0.098], [0.02, cy + 0.096], [0.05, cy + 0.08], [0.066, cy + 0.052], [0.068, cy + 0.04], [0, cy + 0.04]], 18), '#e8524a'));
  kit.push(part(lathe([[0, cy - 0.04], [0.068, cy - 0.04], [0.064, cy - 0.06], [0.044, cy - 0.085], [0.016, cy - 0.098], [0, cy - 0.1]], 18), '#e8524a'));
  kit.push(part(new THREE.TorusGeometry(0.016, 0.005, 5, 12).translate(hx * 0, cy + 0.112, 0), '#4a4a52'));
  for (const g of kit.slice(-3)) g.translate(hx, 0, 0);
  const glass = new THREE.CylinderGeometry(0.066, 0.066, 0.082, 20, 1).translate(hx, cy, 0);
  return { kit, glass, glow: [hx, cy, 0], glowSize: 0.5, look: { color: '#fff3dc', emissive: '#ffb04a', glow: '#ffd08a' } };
}

/**
 * (b11, Mushroom set) A mossy stump with three slim glowcaps growing out of it, tall, middling and small, their bell
 * caps lit softly teal from inside (the caps are the glowing part).
 */
function glowcapLamp(): Lamp {
  const kit: THREE.BufferGeometry[] = [];
  const bark = C('#7c4f2e');
  const wood = C('#ecca94');
  const c = new THREE.Color();
  kit.push(part(new THREE.CylinderGeometry(0.075, 0.095, 0.12, 14).translate(0, 0.06, 0), (q, n) => (n.y > 0.7 ? c.copy(wood) : c.copy(bark).offsetHSL(0, 0, Math.sin(Math.atan2(q.z, q.x) * 9) > 0.6 ? 0.06 : 0))));
  for (const [a, s] of [[0.4, 1], [2.3, 0.8], [4.1, 0.9]] as const) kit.push(part(blob(0.03 * s, 1.4, 0.5, 1).translate(Math.cos(a) * 0.08, 0.11 - s * 0.02, Math.sin(a) * 0.08), '#79b85a'));
  const caps: THREE.BufferGeometry[] = [];
  const stems: [number, number, number, number, number][] = [
    // [foot x, foot z, top x, height, cap size]
    [0.02, -0.01, 0.06, 0.7, 1],
    [-0.035, 0.02, -0.1, 0.52, 0.85],
    [0.04, 0.035, 0.13, 0.4, 0.72],
  ];
  for (const [fx, fz, tx, h, s] of stems) {
    // (still: the glowing caps don't sway, so neither do their stems)
    kit.push(part(tube([[fx, 0.1, fz], [fx + (tx - fx) * 0.3, 0.1 + (h - 0.1) * 0.5, fz], [tx, h, fz]], 0.011 * s + 0.004, 12, 6), '#f4ead6'));
    caps.push(lathe([[0, 0.062 * s], [0.02 * s, 0.06 * s], [0.045 * s, 0.045 * s], [0.06 * s, 0.018 * s], [0.066 * s, 0], [0.058 * s, -0.004 * s], [0, 0.004 * s]], 16).translate(tx, h - 0.004, fz));
  }
  const glass = mergeGeometries(caps.map((g) => (g.index ? g.toNonIndexed() : g)))!;
  return { kit, glass, glow: [0.03, 0.6, 0], glowSize: 0.58, look: { color: '#c4f6ef', emissive: '#4fd8c8', glow: '#9ff0e6' } };
}

const LAMPS: Record<string, () => Lamp> = {
  'lantern-classic': classicLamp,
  'lantern-paper': paperLamp,
  'lantern-mushroom': mushroomLamp,
  'lantern-bluebell': bluebellLamp,
  'lantern-star': starLamp,
  'lantern-buoy': buoyLamp,
  'lantern-glowcap': glowcapLamp,
};

// ------------------------------------------------------------------ flower beds (centred on DECOR_SPOTS.bed, front +z)

const BED_RX = 0.3;
const BED_RZ = 0.2;

/** A low, flattened ellipse mound. */
function mound(rx: number, rz: number, h: number, color: (p: THREE.Vector3) => THREE.Color): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(rx, h, rz);
  return paint(g, color);
}

/** A little flower: stem, one puffy head, sometimes a leaf; sways in the wind above its foot. */
function flower(out: THREE.BufferGeometry[], x: number, z: number, h: number, r: number, petal: string, centre: string, rand: () => number, petals = 5) {
  const phase = rand() * 6;
  const lean = (rand() - 0.5) * 0.25;
  out.push(swayed(paint(new THREE.CylinderGeometry(0.004, 0.006, h, 4).translate(0, h / 2, 0).rotateZ(lean).translate(x, 0, z), '#5a9e45'), (p) => p.y * 0.05, phase));
  const tipX = x - Math.sin(lean) * h;
  const head = puffyFlowerGeometry(r, r * 0.3, petals, 0.56, 3, 2).rotateX(-Math.PI / 2 + 0.5 + (rand() - 0.5) * 0.4).rotateY(rand() * 6);
  out.push(swayed(paint(head.translate(tipX, h, z), petal), (p) => p.y * 0.05, phase));
  out.push(swayed(paint(new THREE.SphereGeometry(r * 0.32, 6, 4).scale(1, 0.6, 1).translate(tipX, h + r * 0.12, z), centre), (p) => p.y * 0.05, phase));
}

function wildflowerPatch(): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const rand = seededRandom(57);
  // (no soil: they grow straight out of the lawn, with a few taller tufts among them)
  const kinds: [string, string, number][] = [
    ['#fffaf0', '#ffd23f', 5],
    ['#7aa6f2', '#f4f0ff', 6],
    ['#ffd84a', '#f2a73a', 5],
    ['#ff9a8a', '#ffe08a', 5],
    ['#c9a8f0', '#fff3c2', 5],
  ];
  for (let i = 0; i < 12; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * 0.88;
    const x = Math.cos(a) * BED_RX * r;
    const z = Math.sin(a) * BED_RZ * r;
    const [p, ctr, n] = kinds[i % kinds.length]!;
    flower(out, x, z, 0.09 + rand() * 0.1, 0.026 + rand() * 0.01, p, ctr, rand, n);
  }
  // grassy tufts
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + rand();
    const r = 0.5 + rand() * 0.45;
    const x = Math.cos(a) * BED_RX * r;
    const z = Math.sin(a) * BED_RZ * r;
    out.push(leafy(new THREE.ConeGeometry(0.018, 0.13, 5).translate(x, 0.065, z), i % 2 ? '#78c656' : '#5fae4e', 0, 0.08, a));
  }
  return out;
}

function tulipBed(): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const rand = seededRandom(61);
  // stone edging around a soil mound
  const stones = ['#d4cbb9', '#c4b9a5', '#dcd3c2', '#cbbfaa'];
  const N = 13;
  for (let i = 0; i < N; i += 1) {
    const a = (i / N) * Math.PI * 2;
    const s = rbox(0.088, 0.05, 0.055, 0.022).rotateY(-a + Math.PI / 2).translate(Math.cos(a) * BED_RX * 1.02, 0.018, Math.sin(a) * BED_RZ * 1.04);
    out.push(part(s, C(stones[i % stones.length]!).offsetHSL(0, 0, (rand() - 0.5) * 0.04)));
  }
  const soil = C('#7c5638');
  const soilDark = C('#694630');
  const c = new THREE.Color();
  out.push(swayed(mound(BED_RX * 0.98, BED_RZ * 0.98, 0.045, (p) => c.copy(soil).lerp(soilDark, Math.max(0, Math.sin(p.x * 40) * Math.sin(p.z * 37))))));
  // three rows of tulips
  const colors = ['#ff5f74', '#ffd24a', '#ff9ab8', '#ff7a5a'];
  const cup = lathe([[0, 0], [0.012, 0.004], [0.022, 0.016], [0.026, 0.032], [0.024, 0.046], [0.02, 0.052]], 8);
  const rows: [number, number][] = [[-0.09, 5], [0, 6], [0.09, 5]];
  let k = 0;
  for (const [z, n] of rows) {
    for (let i = 0; i < n; i += 1) {
      const span = (BED_RX * 1.55) * Math.sqrt(1 - (z / BED_RZ) ** 2);
      const x = -span / 2 + (span * (i + 0.5)) / n + (rand() - 0.5) * 0.015;
      const h = 0.12 + rand() * 0.05 + (z < 0 ? 0.02 : 0);
      const phase = rand() * 6;
      const sway = (p: THREE.Vector3) => p.y * 0.05;
      out.push(swayed(paint(new THREE.CylinderGeometry(0.0045, 0.006, h, 4).translate(x, h / 2 + 0.03, z), '#5fa64a'), sway, phase));
      const leaf = new THREE.SphereGeometry(1, 6, 4).scale(0.014, 0.05, 0.005).translate(0, 0.05, 0).rotateZ((i % 2 ? 1 : -1) * 0.35).translate(x, 0.035, z);
      out.push(swayed(paint(leaf, '#6cbf52'), sway, phase));
      const col = colors[k % colors.length]!;
      out.push(swayed(paint(cup.clone().translate(x, h + 0.03, z), col), sway, phase));
      k += 1;
    }
  }
  return out;
}

function herbPlanter(): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const rand = seededRandom(67);
  const W = 0.56;
  const D = 0.26;
  const H = 0.17;
  const plank = (k: number) => C(k % 2 ? '#b0774a' : '#bf8655').offsetHSL(0, 0, (rand() - 0.5) * 0.03);
  // the box: planks on four sides, corner posts, a soil top
  for (let k = 0; k < 2; k += 1) {
    const y = 0.045 + k * 0.08;
    out.push(part(rbox(W, 0.075, 0.03, 0.012).translate(0, y, D / 2), plank(k)));
    out.push(part(rbox(W, 0.075, 0.03, 0.012).translate(0, y, -D / 2), plank(k + 1)));
    out.push(part(rbox(0.03, 0.075, D, 0.012).translate(W / 2, y, 0), plank(k)));
    out.push(part(rbox(0.03, 0.075, D, 0.012).translate(-W / 2, y, 0), plank(k + 1)));
  }
  for (const sx of [-W / 2, W / 2]) for (const sz of [-D / 2, D / 2]) out.push(part(rbox(0.045, H + 0.02, 0.045, 0.015).translate(sx, (H + 0.02) / 2, sz), '#8d5b37'));
  out.push(part(rbox(W - 0.02, 0.02, D - 0.02, 0.008).translate(0, H - 0.015, 0), '#6d4a31'));
  // lavender (left), rosemary (middle), basil (right)
  for (let i = 0; i < 5; i += 1) {
    const x = -0.2 + (i % 3) * 0.04;
    const z = -0.07 + Math.floor(i / 3) * 0.1 + (rand() - 0.5) * 0.02;
    const h = 0.12 + rand() * 0.05;
    const phase = rand() * 6;
    out.push(swayed(paint(new THREE.CylinderGeometry(0.003, 0.004, h, 4).translate(x, H + h / 2, z), '#6f9a5a'), (p) => (p.y - H) * 0.06, phase));
    for (let b = 0; b < 3; b += 1) out.push(swayed(paint(blob(0.01, 1, 1.7, 1).translate(x, H + h - b * 0.02, z), b % 2 ? '#9a7fd6' : '#a98be0'), (p) => (p.y - H) * 0.06, phase));
  }
  for (let i = 0; i < 6; i += 1) {
    const x = -0.04 + (i % 3) * 0.045;
    const z = -0.06 + Math.floor(i / 3) * 0.1;
    const h = 0.09 + rand() * 0.04;
    const phase = rand() * 6;
    out.push(swayed(paint(new THREE.CylinderGeometry(0.004, 0.006, h, 4).translate(x, H + h / 2, z), '#5c8a4a'), (p) => (p.y - H) * 0.05, phase));
    for (let b = 0; b < 2; b += 1) out.push(swayed(paint(blob(0.013, 0.7, 1.9, 0.7).rotateZ((b - 0.5) * 0.7).translate(x, H + 0.035 + b * 0.03, z), '#4f8f4a'), (p) => (p.y - H) * 0.05, phase));
  }
  for (let i = 0; i < 4; i += 1) {
    const x = 0.15 + (i % 2) * 0.07;
    const z = -0.05 + Math.floor(i / 2) * 0.09;
    const phase = rand() * 6;
    for (let b = 0; b < 4; b += 1) {
      const a = (b / 4) * Math.PI * 2 + i;
      out.push(swayed(paint(blob(0.024, 1, 0.45, 0.7).rotateY(a).translate(x + Math.cos(a) * 0.022, H + 0.03 + (b % 2) * 0.012, z + Math.sin(a) * 0.022), b % 2 ? '#6cc24f' : '#5fb444'), (p) => (p.y - H) * 0.05, phase));
    }
  }
  // a tiny wooden label stick
  out.push(part(new THREE.CylinderGeometry(0.004, 0.004, 0.1, 4).translate(0.05, H + 0.03, D / 2 - 0.03), '#d9b98a'));
  out.push(part(rbox(0.05, 0.03, 0.008, 0.004).translate(0.05, H + 0.08, D / 2 - 0.03), '#f3e2c2'));
  return out;
}

/**
 * (b11, Seaside set) A low mound of pale sand ringed with scallop shells (cream, blush and peach), sea-thrift pompoms on
 * wiry stems, dune grass and a little starfish.
 */
function shellBed(): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const rand = seededRandom(79);
  const sand = C('#f2dcae');
  const sandDark = C('#e2c48e');
  const c = new THREE.Color();
  out.push(swayed(mound(BED_RX * 0.96, BED_RZ * 0.96, 0.04, (p) => c.copy(sand).lerp(sandDark, Math.max(0, Math.sin(p.x * 55) * Math.sin(p.z * 61)) * 0.7))));
  // scallop shells round the rim, each a ribbed fan facing outward
  const shellColors = ['#fff3e4', '#ffc9c2', '#ffd9b0', '#fbe8d8'];
  const N = 13;
  for (let i = 0; i < N; i += 1) {
    const a = (i / N) * Math.PI * 2 + 0.1;
    const fan = new THREE.SphereGeometry(1, 12, 4, -Math.PI / 2, Math.PI, 0, Math.PI / 2);
    const fp = fan.getAttribute('position');
    for (let k = 0; k < fp.count; k += 1) {
      const x = fp.getX(k);
      const z = fp.getZ(k);
      const rib = 1 + 0.12 * Math.abs(Math.sin(Math.atan2(z, x) * 5));
      fp.setY(k, fp.getY(k) * rib);
    }
    fan.computeVertexNormals();
    const shell = fan.scale(0.045, 0.024, 0.04).rotateY(-a + Math.PI / 2).translate(Math.cos(a) * BED_RX * 1.0, 0.004, Math.sin(a) * BED_RZ * 1.02);
    out.push(part(shell, C(shellColors[i % shellColors.length]!).offsetHSL(0, 0, (rand() - 0.5) * 0.03)));
  }
  // sea thrift: pink pompoms on wiry stems, swaying
  for (let i = 0; i < 9; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * 0.7;
    const x = Math.cos(a) * BED_RX * r;
    const z = Math.sin(a) * BED_RZ * r;
    const h = 0.08 + rand() * 0.07;
    const phase = rand() * 6;
    out.push(swayed(paint(new THREE.CylinderGeometry(0.003, 0.004, h, 4).translate(x, 0.035 + h / 2, z), '#6f9a5a'), (p) => p.y * 0.05, phase));
    out.push(swayed(paint(blob(0.022, 1, 0.9, 1).translate(x, 0.035 + h, z), i % 3 ? '#ff9fc2' : '#ffc1d8'), (p) => p.y * 0.05, phase));
  }
  // dune grass
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2 + rand();
    const r = 0.45 + rand() * 0.35;
    out.push(leafy(new THREE.ConeGeometry(0.012, 0.14, 4).rotateZ((rand() - 0.5) * 0.4).translate(Math.cos(a) * BED_RX * r, 0.1, Math.sin(a) * BED_RZ * r), i % 2 ? '#b6c27a' : '#9fb26a', 0.03, 0.08, a));
  }
  out.push(part(softExtrude(starShape(0.035, 0.015), 0.006, 0.005, 0.005, 2, 3).rotateX(-Math.PI / 2).rotateY(1.1).translate(0.12, 0.042, 0.05), '#ffb08a'));
  return out;
}

/**
 * (b11, Mushroom set) A soft mound of moss with three half-buried grey stones, a ring of tiny red and tan toadstools
 * and two little ferns.
 */
function mossBed(): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const rand = seededRandom(83);
  const moss = C('#6fae4a');
  const mossLight = C('#93cc62');
  const c = new THREE.Color();
  const m = new THREE.SphereGeometry(1, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(BED_RX * 0.96, 0.06, BED_RZ * 0.96);
  const mp = m.getAttribute('position');
  for (let i = 0; i < mp.count; i += 1) {
    const x = mp.getX(i);
    const z = mp.getZ(i);
    mp.setY(i, mp.getY(i) * (1 + 0.35 * Math.sin(x * 31 + 1) * Math.sin(z * 37)));
  }
  m.computeVertexNormals();
  out.push(swayed(paint(m, (p) => c.copy(moss).lerp(mossLight, THREE.MathUtils.clamp(Math.sin(p.x * 47) * Math.sin(p.z * 43) * 0.6 + p.y * 6, 0, 1)))));
  for (const [x, z, r] of [[-0.17, -0.03, 0.05], [0.18, 0.06, 0.04], [0.02, -0.1, 0.035]] as const) out.push(part(blob(r, 1.2, 0.7, 1).translate(x, 0.035, z), x > 0 ? '#b5b1a8' : '#a6a29a'));
  // tiny toadstools
  const spots: [number, number, number, string][] = [[-0.08, 0.08, 1, '#ef5f57'], [0.06, 0.1, 0.8, '#ef5f57'], [0.13, -0.05, 0.9, '#d9a36a'], [-0.2, 0.08, 0.75, '#ef5f57'], [0.22, -0.02, 0.7, '#d9a36a']];
  for (const [x, z, s, cap] of spots) {
    const y0 = 0.045;
    out.push(part(new THREE.CylinderGeometry(0.008 * s, 0.011 * s, 0.05 * s, 8).translate(x, y0 + 0.025 * s, z), '#fff3df'));
    out.push(part(new THREE.SphereGeometry(0.028 * s, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.72, 1).translate(x, y0 + 0.045 * s, z), cap));
  }
  // ferns: a few fronds fanning up from the moss, swaying
  for (const [fx, fz] of [[-0.02, -0.02], [0.2, -0.09]] as const) {
    const phase = rand() * 6;
    for (let k = 0; k < 5; k += 1) {
      const a = (k / 5) * Math.PI * 2 + rand();
      const frond = new THREE.SphereGeometry(1, 8, 4).scale(0.012, 0.07, 0.004).translate(0, 0.065, 0).rotateZ(0.55).rotateY(a).translate(fx, 0.045, fz);
      out.push(leafy(frond, k % 2 ? '#5fae4e' : '#4f9a45', 0.045, 0.08, phase));
    }
  }
  return out;
}

const BEDS: Record<string, () => THREE.BufferGeometry[]> = {
  'bed-wildflower': wildflowerPatch,
  'bed-tulip': tulipBed,
  'bed-herb': herbPlanter,
  'bed-shell': shellBed,
  'bed-moss': mossBed,
};
/** Walk-map size of each bed (reach, height). */
const BED_FOOT: Record<string, [number, number]> = { 'bed-wildflower': [0.33, 0.22], 'bed-tulip': [0.33, 0.22], 'bed-herb': [0.33, 0.33], 'bed-shell': [0.33, 0.2], 'bed-moss': [0.33, 0.18] };

// ------------------------------------------------------------------ little extras

/** A stone birdbath: a turned pedestal, a wide basin of sky-blue water, moss at its foot. */
function birdbath(): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const stone = C('#dcd5c8');
  const shade = C('#c8bfae');
  const c = new THREE.Color();
  const ped = lathe(
    [[0, 0], [0.12, 0], [0.125, 0.02], [0.1, 0.04], [0.06, 0.06], [0.045, 0.1], [0.04, 0.22], [0.048, 0.28], [0.07, 0.31], [0.12, 0.33], [0.17, 0.36], [0.19, 0.39], [0.192, 0.405], [0.178, 0.41], [0.15, 0.392], [0, 0.385]],
    20,
  );
  out.push(part(ped, (p) => c.copy(stone).lerp(shade, THREE.MathUtils.smoothstep(0.3 - p.y, 0, 0.25) * 0.6)));
  out.push(part(new THREE.CircleGeometry(0.165, 20).rotateX(-Math.PI / 2).translate(0, 0.393, 0), (p) => c.set('#8fd3f0').lerp(C('#c9f0ff'), Math.max(0, -p.x * 4 - p.z * 3) * 0.8)));
  // a few pebbles in the water and moss at the foot
  out.push(part(blob(0.018, 1.2, 0.5, 1).translate(0.06, 0.396, -0.05), '#f1ece2'));
  out.push(part(blob(0.04, 1.6, 0.45, 1.1).translate(0.09, 0.012, 0.06), '#78b65a'));
  out.push(part(blob(0.03, 1.4, 0.45, 1).translate(-0.1, 0.01, -0.04), '#6fae52'));
  return out;
}

const BLANKET_W = 0.6;
const BLANKET_D = 0.42;

/** A gingham blanket draped on the lawn, a wicker basket, two cups and a plate of berries. Built in world space. */
function picnic(): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const { x: cx, z: cz, yaw } = DECOR_SPOTS.blanket;
  const W = BLANKET_W;
  const D = BLANKET_D;
  const nx = 14;
  const nz = 10;
  const pos: number[] = [];
  const col: number[] = [];
  const red = C('#f37f86');
  const white = C('#fff7f0');
  const mid = C('#f9bcbc');
  const cs = Math.cos(yaw);
  const sn = Math.sin(yaw);
  const at = (u: number, v: number): [number, number, number] => {
    const lx = (u - 0.5) * W;
    const lz = (v - 0.5) * D;
    const x = cx + lx * cs + lz * sn;
    const z = cz - lx * sn + lz * cs;
    // drapes on the lawn; the corners curl up a touch
    const edge = Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) * 2;
    return [x, groundHeight(x, z) + 0.014 + Math.pow(edge, 6) * 0.012 + Math.sin(u * 19 + v * 7) * 0.002, z];
  };
  for (let i = 0; i < nx; i += 1) {
    for (let j = 0; j < nz; j += 1) {
      // two flat-coloured triangles per cell (sampled at the cell centre so the check pattern stays crisp)
      const u0 = i / nx;
      const u1 = (i + 1) / nx;
      const v0 = j / nz;
      const v1 = (j + 1) / nz;
      const um = (u0 + u1) / 2;
      const vm = (v0 + v1) / 2;
      const quad: [number, number][] = [[u0, v0], [u0, v1], [u1, v1], [u0, v0], [u1, v1], [u1, v0]];
      for (const [u, v] of quad) {
        pos.push(...at(u, v));
        const cu = Math.floor(um * 6) % 2;
        const cv = Math.floor(vm * 4) % 2;
        const c = cu && cv ? red : cu || cv ? mid : white;
        col.push(c.r, c.g, c.b);
      }
    }
  }
  const cloth = new THREE.BufferGeometry();
  cloth.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  cloth.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  cloth.computeVertexNormals();
  out.push(swayed(cloth));
  // basket, cups, plate (local to the blanket, then into world space)
  const local: THREE.BufferGeometry[] = [];
  const wicker = C('#d9a55c');
  const weave = C('#c08a44');
  const c = new THREE.Color();
  local.push(part(rbox(0.14, 0.08, 0.1, 0.025).translate(0.18, 0.055, -0.1), (p) => c.copy(wicker).lerp(weave, Math.sin(p.y * 120) > 0.3 ? 0.7 : 0)));
  local.push(part(rbox(0.15, 0.022, 0.11, 0.01).translate(0.18, 0.1, -0.1), '#f4c2c2'));
  local.push(part(new THREE.TorusGeometry(0.05, 0.007, 5, 14, Math.PI).translate(0.18, 0.105, -0.1), weave));
  for (const [x, z, band] of [[-0.07, 0.05, '#8fd3f4'], [0.02, 0.09, '#ffd86a']] as const) {
    local.push(part(lathe([[0, 0], [0.022, 0], [0.026, 0.03], [0.028, 0.045], [0.024, 0.045], [0, 0.012]], 12).translate(x, 0.016, z), (p) => (p.y > 0.036 && p.y < 0.052 ? c.set(band) : c.set('#fffaf3'))));
  }
  local.push(part(new THREE.CylinderGeometry(0.06, 0.05, 0.008, 16).translate(-0.12, 0.02, -0.07), '#fffaf3'));
  for (const [x, z, col2] of [[-0.135, -0.075, '#d94f6a'], [-0.11, -0.06, '#7a5cc8'], [-0.12, -0.09, '#d94f6a']] as const) local.push(part(new THREE.SphereGeometry(0.012, 8, 6).translate(x, 0.032, z), col2));
  out.push(...placed(local, placeAt(cx, cz, yaw, 0.006)));
  return out;
}

/** Where the cottage stands and how it is turned (buildCottage). */
function cottageMatrix(): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(HOUSE.x, groundHeight(HOUSE.x, HOUSE.z), HOUSE.z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), COTTAGE_YAW),
    new THREE.Vector3(COTTAGE_SCALE, COTTAGE_SCALE, COTTAGE_SCALE),
  );
}

/** Eave height and reach in the cottage's own frame (the roof cone's base). */
const EAVE_Y = ROOF_Y - ROOF_H / 2;
const EAVE_R = ROOF_R + 0.042;

/**
 * Wind chime under the eaves by the door: a disc, five glassy tubes, a bead and a little sail. (b10: on the door's left,
 * clear of the open leaf; between the door and the window, where it hung, Mallow's wider door leaves no room.)
 */
function windChime(): THREE.BufferGeometry[] {
  const local: THREE.BufferGeometry[] = [];
  const a = -0.54;
  const r = 0.7;
  const hx = Math.sin(a) * r;
  const hz = Math.cos(a) * r;
  const top = EAVE_Y - 0.01;
  const swing = (p: THREE.Vector3) => (top - p.y) * 0.1;
  local.push(swayed(paint(new THREE.CylinderGeometry(0.003, 0.003, 0.05, 4).translate(hx, top - 0.025, hz), '#6b4a33'), swing, 1));
  local.push(swayed(paint(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 14).translate(hx, top - 0.055, hz), '#b8854f'), swing, 1));
  const glass = ['#cfe9ff', '#ffd9e8', '#dff5d0', '#fff0c0', '#e3d9ff'];
  for (let i = 0; i < 5; i += 1) {
    const t = (i / 5) * Math.PI * 2;
    const len = 0.07 + (i % 3) * 0.025;
    const x = hx + Math.cos(t) * 0.032;
    const z = hz + Math.sin(t) * 0.032;
    local.push(swayed(paint(new THREE.CylinderGeometry(0.0075, 0.0075, len, 8).translate(x, top - 0.07 - len / 2, z), glass[i]!), swing, 1 + i * 0.3));
  }
  local.push(swayed(paint(new THREE.CylinderGeometry(0.0022, 0.0022, 0.12, 3).translate(hx, top - 0.12, hz), '#6b4a33'), swing, 1));
  local.push(swayed(paint(new THREE.SphereGeometry(0.012, 8, 6).translate(hx, top - 0.12, hz), KIT_GOLD), swing, 1.2));
  const sail = softExtrude(heartShape(0.026), 0.003, 0.003, 0.003, 1, 5).rotateY(a).translate(hx, top - 0.2, hz);
  local.push(swayed(paint(sail, '#ff9fb6'), swing, 1.4));
  return placed(local, cottageMatrix());
}

/** Bunting swagged along the front of the eaves: little flags in every colour, fluttering. */
function bunting(): THREE.BufferGeometry[] {
  const local: THREE.BufferGeometry[] = [];
  const colors = ['#ff8f8f', '#ffd86a', '#8fd3f4', '#a8e6a0', '#c9a8f0', '#ffb3c7'];
  const anchors = [-1.25, -0.72, -0.2, 0.32, 0.86, 1.4];
  const r = EAVE_R - 0.03;
  const y0 = EAVE_Y - 0.035;
  const pts: THREE.Vector3[] = [];
  for (let s = 0; s < anchors.length - 1; s += 1) {
    const a0 = anchors[s]!;
    const a1 = anchors[s + 1]!;
    for (let k = 0; k < 8; k += 1) {
      const t = k / 8;
      const a = a0 + (a1 - a0) * t;
      pts.push(new THREE.Vector3(Math.sin(a) * r, y0 - Math.sin(Math.PI * t) * 0.07, Math.cos(a) * r));
    }
  }
  pts.push(new THREE.Vector3(Math.sin(anchors.at(-1)!) * r, y0, Math.cos(anchors.at(-1)!) * r));
  const curve = new THREE.CatmullRomCurve3(pts);
  local.push(swayed(paint(new THREE.TubeGeometry(curve, 80, 0.004, 3), '#f6efe2')));
  const flag = new THREE.Shape();
  flag.moveTo(-0.028, 0);
  flag.lineTo(0.028, 0);
  flag.lineTo(0, -0.06);
  flag.closePath();
  const flagGeo = new THREE.ExtrudeGeometry(flag, { depth: 0.004, bevelEnabled: false });
  const n = 26;
  for (let i = 0; i < n; i += 1) {
    const t = (i + 0.5) / n;
    const p = curve.getPointAt(t);
    const a = Math.atan2(p.x, p.z);
    const g = flagGeo.clone().translate(0, 0, -0.002).rotateY(a).translate(p.x, p.y - 0.004, p.z);
    local.push(swayed(paint(g, colors[i % colors.length]!), (q) => (p.y - q.y) * 0.25, i * 0.7));
  }
  flagGeo.dispose();
  return placed(local, cottageMatrix());
}

const EXTRAS: Record<string, () => THREE.BufferGeometry[]> = {
  'decor-birdbath': () => placed(birdbath(), placeAt(DECOR_SPOTS.birdbath.x, DECOR_SPOTS.birdbath.z, DECOR_SPOTS.birdbath.yaw)),
  'decor-blanket': picnic,
  'decor-chime': windChime,
  'decor-bunting': bunting,
};
/** Pieces hung on the cottage (they show only where it stands). */
const ON_COTTAGE = new Set(['decor-chime', 'decor-bunting']);

// ------------------------------------------------------------------ framed postcard sets (on the cottage wall)

/** Each set's little painting: background (top, bottom) and a few shapes [kind, x, y, size, colour] in the 0..1 frame. */
const FRAME_ART: Record<string, { bg: [string, string]; wood: string; shapes: [('disc' | 'hill' | 'star' | 'arc' | 'cloud'), number, number, number, string][] }> = {
  'frame-meadow': { bg: ['#bfe6ff', '#e8f6ff'], wood: '#b8854f', shapes: [['hill', 0.3, 0.0, 0.62, '#7cc35a'], ['hill', 0.78, 0.0, 0.5, '#5fae4e'], ['disc', 0.76, 0.74, 0.12, '#ffd23f'], ['disc', 0.3, 0.3, 0.07, '#fffaf0']] },
  'frame-pond': { bg: ['#d6f0ff', '#6cc3e6'], wood: '#9b6a3e', shapes: [['hill', 0.5, 0.0, 0.9, '#5fb6dc'], ['disc', 0.38, 0.26, 0.13, '#5fb04a'], ['disc', 0.62, 0.3, 0.06, '#ffb3cc']] },
  'frame-sky': { bg: ['#8fcdf5', '#e6f4ff'], wood: '#c48c55', shapes: [['cloud', 0.4, 0.42, 0.2, '#ffffff'], ['star', 0.76, 0.75, 0.1, '#ffd23f']] },
  'frame-honey': { bg: ['#ffcf6a', '#fff0c4'], wood: '#b8854f', shapes: [['hill', 0.5, 0.0, 0.7, '#e8a33a'], ['star', 0.5, 0.52, 0.2, '#fff6dc'], ['disc', 0.5, 0.52, 0.07, '#ffb21f']] },
  'frame-starlight': { bg: ['#1f2f6e', '#3b3f9c'], wood: '#c69713', shapes: [['star', 0.42, 0.55, 0.2, '#ffd25a'], ['disc', 0.78, 0.78, 0.04, '#ffffff'], ['disc', 0.2, 0.25, 0.03, '#ffffff'], ['disc', 0.75, 0.3, 0.03, '#cfefff']] },
  'frame-prism': { bg: ['#a9b9ff', '#ffdcea'], wood: '#e9c46a', shapes: [['arc', 0.5, 0.1, 0.4, '#ff9fb6'], ['arc', 0.5, 0.1, 0.32, '#ffe27a'], ['arc', 0.5, 0.1, 0.24, '#9fe0c8'], ['arc', 0.5, 0.1, 0.16, '#a9c8ff']] },
};
/** Gallery slots on the wall: [angle around from the door, height]; top row then bottom row. */
const FRAME_SLOTS: Record<string, [number, number]> = {
  'frame-meadow': [1.0, 0.5],
  'frame-pond': [1.27, 0.5],
  'frame-sky': [1.54, 0.5],
  'frame-honey': [1.0, 0.32],
  'frame-starlight': [1.27, 0.32],
  'frame-prism': [1.54, 0.32],
};
const FW = 0.13;
const FH = 0.11;

/** One framed painting in the cottage's frame (flat pieces, hung onto the bellied wall). */
function framedSet(id: string): THREE.BufferGeometry[] {
  const art = FRAME_ART[id];
  const slot = FRAME_SLOTS[id];
  if (!art || !slot) return [];
  const [a, y] = slot;
  const out: THREE.BufferGeometry[] = [];
  const ring = new THREE.Shape();
  ring.moveTo(-FW / 2, -FH / 2);
  ring.lineTo(FW / 2, -FH / 2);
  ring.lineTo(FW / 2, FH / 2);
  ring.lineTo(-FW / 2, FH / 2);
  ring.closePath();
  const hole = new THREE.Path();
  const iw = FW / 2 - 0.015;
  const ih = FH / 2 - 0.015;
  hole.moveTo(-iw, -ih);
  hole.lineTo(-iw, ih);
  hole.lineTo(iw, ih);
  hole.lineTo(iw, -ih);
  hole.closePath();
  ring.holes.push(hole);
  out.push(paint(onWall(softExtrude(ring, 0.006, 0.005, 0.005, 1, 2), a, y, 0.012), art.wood));
  // the painting: a two-tone background and its shapes, a hair in front of each other
  const bg = new THREE.PlaneGeometry(iw * 2, ih * 2, 1, 4);
  const top = C(art.bg[0]);
  const bottom = C(art.bg[1]);
  const c = new THREE.Color();
  out.push(paint(onWall(bg, a, y, 0.013), (p) => c.copy(bottom).lerp(top, (p.y - (y - ih)) / (2 * ih))));
  const W2 = iw * 2;
  const H2 = ih * 2;
  let lift = 0.0135;
  for (const [kind, u, v, s, color] of art.shapes) {
    lift += 0.0004;
    const px = (u - 0.5) * W2;
    const py = (v - 0.5) * H2;
    let g: THREE.BufferGeometry;
    if (kind === 'disc') g = new THREE.CircleGeometry(s * H2, 14).translate(px, py, 0);
    else if (kind === 'star') g = new THREE.ShapeGeometry(starShape(s * H2, s * H2 * 0.45)).translate(px, py, 0);
    else if (kind === 'cloud') {
      g = mergeGeometries([new THREE.CircleGeometry(s * H2, 12).translate(px, py, 0), new THREE.CircleGeometry(s * H2 * 0.75, 12).translate(px + s * H2 * 0.9, py - s * H2 * 0.2, 0), new THREE.CircleGeometry(s * H2 * 0.7, 12).translate(px - s * H2 * 0.9, py - s * H2 * 0.25, 0)])!;
    } else if (kind === 'arc') {
      g = new THREE.RingGeometry(s * W2 * 0.82, s * W2, 18, 1, 0, Math.PI).translate(px, (v - 0.5) * H2 - ih * 0.15, 0);
    } else {
      // a hill: the top half of an ellipse standing on the frame's bottom edge
      g = new THREE.CircleGeometry(1, 18, 0, Math.PI).scale(s * W2 * 0.5, H2 * 0.42, 1).translate(px, -ih, 0);
    }
    // keep everything inside the mat
    const pos = g.getAttribute('position');
    for (let i = 0; i < pos.count; i += 1) {
      pos.setX(i, THREE.MathUtils.clamp(pos.getX(i), -iw, iw));
      pos.setY(i, THREE.MathUtils.clamp(pos.getY(i), -ih, ih));
    }
    out.push(paint(onWall(g, a, y, lift), color));
  }
  // a little brass nail above it
  out.push(paint(onWall(new THREE.SphereGeometry(0.008, 6, 4), a, y + FH / 2 + 0.018, 0.012), KIT_GOLD));
  return out;
}

// ------------------------------------------------------------------ the shared material (wind sway)

/** The decor's wind sway: 0 under reduced motion (DecorLayer.set, every frame); (b11) the themes' drifting petals read it too (places.ts). */
export const SWAY = { value: 1 };

function decorMaterial(): THREE.MeshStandardMaterial {
  // (world kit: its own kit material — the toon ramp, painterly noise, ink — with the decor's sway and night glow)
  return createKitMaterial({
    key: 'decor-sway',
    batchKey: 'decor-sway',
    extra: (shader) => {
      shader.uniforms.uTime = WORLD_TIME;
      shader.uniforms.uWind = WIND;
      shader.uniforms.uSway = SWAY;
      shader.uniforms.uNight = NIGHT;
      shader.vertexShader =
        'attribute vec2 aSway;\nattribute float aGlow;\nvarying float vTcGlow;\nuniform float uTime;\nuniform float uWind;\nuniform float uSway;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vTcGlow = aGlow;
           float tcGust = 0.6 + 0.4 * sin(uTime * 0.6 + aSway.y * 0.3);
           float tcAmp = aSway.x * tcGust * uWind * uSway;
           transformed.x += sin(uTime * 1.7 + aSway.y) * tcAmp;
           transformed.z += cos(uTime * 1.3 + aSway.y) * tcAmp * 0.6;`,
        );
      // (marked parts keep a soft glow of their own colour once the lanterns light up)
      shader.fragmentShader = 'varying float vTcGlow;\nuniform float uNight;\n' + shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         totalEmissiveRadiance += vColor.rgb * vTcGlow * smoothstep(0.15, 0.7, uNight) * 0.55;`,
      );
    },
  });
}

/** Extras too small and thin for a line of their own (they hang from the inked eaves). */
const UNINKED = new Set(['decor-bunting', 'decor-chime']);

/**
 * Sticker ink for one decor piece (world kit): a shell over the piece's own surface triangles (parts that already carry
 * ink — the classic bench and lantern from the props kit — keep theirs), in a deep tone of the piece's average colour,
 * swaying with it.
 */
function inkPiece(parts: THREE.BufferGeometry[], width: number = INK.small): THREE.BufferGeometry[] {
  if (parts.some((g) => g.getAttribute('aKitInk') && (g.getAttribute('aKitInk').array as Float32Array).some((v) => v > 0))) return parts;
  const flat = parts.map((g) => onlyKitAttributes(g.index ? g.toNonIndexed() : g));
  const merged = mergeGeometries(flat.map((g) => g.clone()));
  if (!merged) return parts;
  const col = merged.getAttribute('color');
  const avg = new THREE.Color(0, 0, 0);
  for (let i = 0; i < col.count; i += 1) avg.r += col.getX(i) / col.count, avg.g += col.getY(i) / col.count, avg.b += col.getZ(i) / col.count;
  const shell = inkShell(merged, inkOf(avg, 0.9), { width, keep: ['aSway'] });
  merged.dispose();
  return [...flat, shell];
}

// ------------------------------------------------------------------ walk map, framing, grass

export interface DecorWalk {
  obstacles: Obstacle[];
  spots: DecorSpot[];
}

/**
 * The placed pieces' footprints and the visits they add (pure: the director's walk map and the tests use it). The
 * companion may go and admire the birdbath; the bed and the blanket lie past the front cap, so they are footprints only.
 */
export function decorWalk(placedIds: readonly string[], env: string): DecorWalk {
  const obstacles: Obstacle[] = [];
  const spots: DecorSpot[] = [];
  const bench = inSlot(placedIds, 'bench') ?? 'bench-classic';
  // (a taller bench only matters for the line of sight; its footprint is the bench's)
  if ((BENCH_TOP[bench] ?? 0.44) > 0.45) obstacles.push({ tag: 'decor-bench', x: BENCH.x, z: BENCH.z, r: 0.35, rTop: 0, top: BENCH_TOP[bench]! });
  const bed = inSlot(placedIds, 'bed');
  if (bed && BED_FOOT[bed]) {
    const [r, top] = BED_FOOT[bed];
    // (the bed and the blanket lie past the walk map's front cap, where the companion never goes: footprints only)
    obstacles.push({ tag: 'decor-bed', x: DECOR_SPOTS.bed.x, z: DECOR_SPOTS.bed.z, r, rTop: 0, top });
  }
  if (placedIds.includes('decor-birdbath')) {
    obstacles.push({ tag: 'decor-birdbath', x: DECOR_SPOTS.birdbath.x, z: DECOR_SPOTS.birdbath.z, r: 0.2, rTop: 0, top: 0.42 });
    spots.push({ id: 'birdbath', x: DECOR_SPOTS.birdbath.x, z: DECOR_SPOTS.birdbath.z, r: 0.2, activity: 'admire', weight: 0.9 });
  }
  if (placedIds.includes('decor-blanket')) {
    obstacles.push({ tag: 'decor-blanket', x: DECOR_SPOTS.blanket.x, z: DECOR_SPOTS.blanket.z, r: 0.36, rTop: 0, top: 0.13 });
  }
  void env;
  return { obstacles, spots };
}

/** Grass blades hidden under a placed piece (the blanket and the beds' soil): is (x, z) under it? */
function underPiece(id: string, x: number, z: number): boolean {
  const under = (s: { x: number; z: number; yaw: number }, hx: number, hz: number) => {
    const dx = x - s.x;
    const dz = z - s.z;
    const lx = dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw);
    const lz = dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw);
    return (lx / hx) ** 2 + (lz / hz) ** 2 < 1;
  };
  if (id === 'decor-blanket') {
    const s = DECOR_SPOTS.blanket;
    const dx = x - s.x;
    const dz = z - s.z;
    const lx = dx * Math.cos(s.yaw) - dz * Math.sin(s.yaw);
    const lz = dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw);
    return Math.abs(lx) < BLANKET_W / 2 + 0.01 && Math.abs(lz) < BLANKET_D / 2 + 0.01;
  }
  if (id === 'bed-tulip') return under(DECOR_SPOTS.bed, BED_RX * 1.1, BED_RZ * 1.12);
  // (b11) the shell bed's sand and the moss bed's mound
  if (id === 'bed-shell' || id === 'bed-moss') return under(DECOR_SPOTS.bed, BED_RX * 1.02, BED_RZ * 1.04);
  if (id === 'bed-herb') return under(DECOR_SPOTS.bed, 0.3, 0.15);
  if (id === 'decor-birdbath') return Math.hypot(x - DECOR_SPOTS.birdbath.x, z - DECOR_SPOTS.birdbath.z) < 0.13;
  return false;
}

/**
 * Garden camera framing for a slot the Island shelf is looking at: a point to aim at and an offset from it (before
 * the phone fit), each chosen so the companion at home doesn't stand in front of the piece.
 */
const FRAMING: Record<string, { at: [number, number, number]; from: [number, number, number] }> = {
  bench: { at: [BENCH.x + 0.05, 0.36, BENCH.z + 0.1], from: [-0.55, 1.75, 3.9] },
  lantern: { at: [LANTERN.x + 0.05, 0.4, LANTERN.z], from: [0.8, 1.75, 3.5] },
  bed: { at: [DECOR_SPOTS.bed.x - 0.1, 0.12, DECOR_SPOTS.bed.z - 0.15], from: [0.3, 2.5, 3.0] },
  // (b10: the bigger cottage, nearer, its door facing the clearing: framed from further back, a little to its left)
  paint: { at: [HOUSE.x - 0.25, 0.95, HOUSE.z + 0.35], from: [-0.9, 2.4, 7.4] },
  // (the door, with the chime hanging left of it and the bunting along the eaves above)
  cottage: { at: [HOUSE.x - 0.45, 0.88, HOUSE.z + 0.7], from: [-0.7, 1.8, 5.3] },
  // the frame gallery, right of the window (from the front-right)
  frames: { at: [HOUSE.x + 0.55, 0.65, HOUSE.z + 0.65], from: [1.6, 1.9, 4.6] },
  birdbath: { at: [DECOR_SPOTS.birdbath.x, 0.28, DECOR_SPOTS.birdbath.z], from: [0.6, 1.6, 3.8] },
  blanket: { at: [DECOR_SPOTS.blanket.x + 0.1, 0.08, DECOR_SPOTS.blanket.z - 0.15], from: [0.1, 2.5, 3.0] },
};

/** The framing slot for a shelf slot (cottage pieces share the cottage's). */
export function framingFor(slot: string): string | null {
  if (slot === 'bench' || slot === 'lantern' || slot === 'bed' || slot === 'paint') return slot;
  if (slot === 'decor-birdbath') return 'birdbath';
  if (slot === 'decor-blanket') return 'blanket';
  if (slot.startsWith('frame-')) return 'frames';
  if (slot === 'decor-chime' || slot === 'decor-bunting') return 'cottage';
  return null;
}

// ------------------------------------------------------------------ the layer

export interface DecorInput {
  /** Pieces placed on the island (pet.decor). */
  placed: readonly string[];
  /** The Garden's Island shelf is looking at this slot: the camera frames it (Garden view only). */
  focus?: string | null;
}

const NOTHING: readonly string[] = [];

export class DecorLayer {
  /** Free-standing pieces (the director's island batch skips it: `userData.dynamic`). */
  readonly group = new THREE.Group();
  /** The lantern slot's glowing part and its glow (the director's night glow drives them). */
  readonly lamp: Lantern;
  private mesh: THREE.Mesh;
  /** The pieces' sticker ink (world kit): the same material, its own mesh so the shadow pass never draws it. */
  private ink: THREE.Mesh;
  private glass: THREE.Mesh;
  private pane: THREE.MeshStandardMaterial;
  private glow: THREE.Sprite;
  private material = decorMaterial();
  private lastPlaced: readonly string[] | null = null;
  private lastCottage = -1;
  private key = '';
  private cottageKey = '';
  private grassBase: Float32Array | null = null;
  private walkCache: { key: string; walk: DecorWalk } = { key: '#', walk: { obstacles: [], spots: [] } };
  /** What is standing right now (diagnostics). */
  private shown: string[] = [];
  private tris = 0;
  private inkTris = 0;

  constructor(
    private cottage: THREE.Group,
    private windowMat: THREE.MeshStandardMaterial,
    private grass: THREE.InstancedMesh | null = null,
  ) {
    this.group.name = 'decor';
    this.group.userData.dynamic = true;
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
    this.mesh.name = 'decor-kit';
    this.mesh.castShadow = true;
    kitShadow(this.mesh);
    this.mesh.receiveShadow = true;
    this.mesh.matrixAutoUpdate = false;
    this.ink = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
    this.ink.name = 'decor-ink';
    this.ink.castShadow = false;
    this.ink.matrixAutoUpdate = false;
    this.pane = new THREE.MeshStandardMaterial({ color: '#ffe9b8', roughness: 0.35, emissive: '#ffbe5c', emissiveIntensity: 0.4 });
    this.glass = new THREE.Mesh(new THREE.BufferGeometry(), this.pane);
    this.glass.name = 'decor-lamp';
    this.glass.matrixAutoUpdate = false;
    this.glow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffd68c', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }),
    );
    this.glow.name = 'decor-lamp-glow';
    this.group.add(this.mesh, this.ink, this.glass, this.glow);
    this.lamp = { group: this.group, glow: this.glow, pane: this.pane };
  }

  /** Show these pieces in this place. Cheap when nothing changed (called every frame). */
  set(placedIds: readonly string[] | undefined, env: string, reduced: boolean): void {
    SWAY.value = reduced ? 0 : 1;
    const list = placedIds ?? NOTHING;
    const cottage = cottageShown(env) ? 1 : 0;
    if (list === this.lastPlaced && cottage === this.lastCottage) return;
    this.lastPlaced = list;
    this.lastCottage = cottage;
    const bench = inSlot(list, 'bench') ?? 'bench-classic';
    const lantern = inSlot(list, 'lantern') ?? 'lantern-classic';
    const bed = inSlot(list, 'bed');
    const extras = list.filter((id) => EXTRAS[id] && (cottage || !ON_COTTAGE.has(id))).sort();
    const key = [bench, lantern, bed ?? '', ...extras].join('|');
    if (key !== this.key) {
      this.key = key;
      this.rebuild(bench, lantern, bed, extras);
    }
    const paintId = inSlot(list, 'paint') ?? 'paint-classic';
    const frames = list.filter((id) => FRAME_SLOTS[id]).sort();
    const cottageKey = [paintId, ...frames].join('|');
    if (cottageKey !== this.cottageKey) {
      // (the cottage as built by the director needs no rebuild until something is painted or hung on it)
      const first = this.cottageKey === '';
      this.cottageKey = cottageKey;
      if (!(first && paintId === 'paint-classic' && frames.length === 0)) this.repaintCottage(paintId, frames);
    }
    this.shown = [bench, lantern, ...(bed ? [bed] : []), ...extras, ...(cottage ? [paintId, ...frames] : [])];
  }

  private rebuild(bench: string, lantern: string, bed: string | null, extras: string[]) {
    const parts: THREE.BufferGeometry[] = [];
    // (world kit: each piece with its own sticker ink, built before it is placed)
    parts.push(...placed(inkPiece((BENCHES[bench] ?? classicBench)()), placeAt(BENCH.x, BENCH.z, BENCH.rot)));
    const lampAt = placeAt(LANTERN.x, LANTERN.z, Math.PI);
    const lamp = (LAMPS[lantern] ?? classicLamp)();
    parts.push(...placed(inkPiece(lamp.kit), lampAt));
    if (bed && BEDS[bed]) parts.push(...placed(inkPiece(BEDS[bed]()), placeAt(DECOR_SPOTS.bed.x, DECOR_SPOTS.bed.z, DECOR_SPOTS.bed.yaw)));
    // (the bunting and the chime hang from the inked eaves: tiny, so they go without a line of their own)
    for (const id of extras) parts.push(...(UNINKED.has(id) ? EXTRAS[id]!() : inkPiece(EXTRAS[id]!())));
    const all = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)).map(onlyKitAttributes))!;
    for (const g of parts) g.dispose();
    // (world kit: the shells go to their own mesh — same draw material, never in the shadow pass)
    const { surface: merged, ink } = splitInk(all);
    all.dispose();
    this.mesh.geometry.dispose();
    this.mesh.geometry = merged;
    this.ink.geometry.dispose();
    this.ink.geometry = ink;
    // the lantern's glass and glow
    this.glass.geometry.dispose();
    this.glass.geometry = lamp.glass.applyMatrix4(lampAt);
    this.pane.color.set(lamp.look.color);
    this.pane.emissive.set(lamp.look.emissive);
    (this.glow.material as THREE.SpriteMaterial).color.set(lamp.look.glow);
    this.glow.position.set(...lamp.glow).applyMatrix4(lampAt);
    this.glow.scale.setScalar(lamp.glowSize);
    this.tris = (merged.getAttribute('position').count + this.glass.geometry.getAttribute('position').count) / 3;
    this.inkTris = ink.getAttribute('position').count / 3;
    this.hideGrass([...(bed ? [bed] : []), ...extras]);
  }

  /** Repaint the cottage and hang its frames: rebuilt into the cottage's own batch (one kit draw + its window). */
  private repaintCottage(paintId: string, frames: string[]) {
    const look = COTTAGE_PAINTS[paintId] ?? CLASSIC_PAINT;
    const fresh = buildCottage(look, this.windowMat);
    if (frames.length) {
      const art = new THREE.Mesh(mergeGeometries(frames.flatMap(framedSet).map((g) => withKitAttributes(g.index ? g.toNonIndexed() : g)))!, kitMaterial());
      art.castShadow = false;
      art.receiveShadow = true;
      fresh.group.add(art);
    }
    batchStatic(fresh.group, new Set([this.windowMat]));
    for (const child of [...this.cottage.children]) {
      this.cottage.remove(child);
      const m = child as THREE.Mesh;
      m.geometry?.dispose();
      if (m.material && m.material !== this.windowMat) (m.material as THREE.Material).dispose();
    }
    for (const child of [...fresh.group.children]) this.cottage.add(child);
  }

  /** Grass never pokes through the blanket or a bed's soil. */
  private hideGrass(ids: string[]) {
    const g = this.grass;
    if (!g) return;
    const arr = g.instanceMatrix.array as Float32Array;
    if (!this.grassBase) this.grassBase = arr.slice();
    const base = this.grassBase;
    const hiders = ids.filter((id) => id === 'decor-blanket' || id === 'bed-tulip' || id === 'bed-herb' || id === 'bed-shell' || id === 'bed-moss' || id === 'decor-birdbath');
    for (let i = 0; i < g.count; i += 1) {
      const o = i * 16;
      const x = base[o + 12]!;
      const z = base[o + 14]!;
      const hide = hiders.some((id) => underPiece(id, x, z));
      for (let k = 0; k < 16; k += 1) arr[o + k] = hide ? (k === 15 ? 1 : k >= 12 ? base[o + k]! : 0) : base[o + k]!;
    }
    g.instanceMatrix.needsUpdate = true;
  }

  /** The walk map's view of what is placed here (cached by the placed list and the place). */
  walk(env: string): DecorWalk {
    const key = `${this.key}|${env}`;
    if (this.walkCache.key !== key) this.walkCache = { key, walk: decorWalk(this.lastPlaced ?? NOTHING, env) };
    return this.walkCache.walk;
  }

  /** Changes whenever the walk map must be rebuilt. */
  get walkKey(): string {
    return this.key;
  }

  /** Garden framing: aim at the slot the shelf is looking at (`fit` = the phone's portrait fit). */
  frame(slot: string | null | undefined, target: THREE.Vector3, offset: THREE.Vector3, fit: number): boolean {
    const f = slot ? FRAMING[framingFor(slot) ?? ''] : undefined;
    if (!f) return false;
    target.set(...f.at);
    offset.set(...f.from).multiplyScalar(fit);
    return true;
  }

  /** QA diagnostics. */
  info() {
    return {
      placed: [...(this.lastPlaced ?? NOTHING)],
      shown: [...this.shown],
      tris: Math.round(this.tris),
      /** The pieces' sticker ink (world kit: its own mesh, no shadow). */
      inkTris: Math.round(this.inkTris),
      lamp: this.glass.geometry.getAttribute('position')?.count ?? 0,
      /** Flowers, flags and chimes sway (0 under reduced motion). */
      sway: SWAY.value,
    };
  }
}

/** The merged mesh keeps position, normal, colour, sway, the night-glow mark and the kit's ink width only. */
function onlyKitAttributes(g: THREE.BufferGeometry): THREE.BufferGeometry {
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal' && name !== 'color' && name !== 'aSway' && name !== 'aGlow' && name !== 'aKitInk') g.deleteAttribute(name);
  if (!g.getAttribute('aSway')) swayed(g);
  if (!g.getAttribute('aGlow')) g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count), 1));
  if (!g.getAttribute('aKitInk')) g.setAttribute('aKitInk', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count), 1));
  return g;
}

let glowTex: THREE.CanvasTexture | null = null;
function glowTexture(): THREE.CanvasTexture {
  glowTex ??= radialTexture('rgba(255,255,255,0.95)', 'rgba(255,255,255,0)');
  return glowTex;
}

/** Pure builders for tests (footprints, perches, budgets). */
export const DECOR_BUILDERS = { benches: BENCHES, lamps: LAMPS, beds: BEDS, extras: EXTRAS, framedSet } as const;
export { EAVE_R, EAVE_Y, FRAME_SLOTS, underPiece };
