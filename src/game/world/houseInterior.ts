/**
 * b11 (Mallow's house, track "interior"): the room inside the cottage, built only while someone looks inside (a lazy
 * chunk: scene/peekBridge.ts fetches it when the peek opens and disposes it once the roof has settled back).
 *
 * One round room that fits the wall (world/houseRoom.ts lays it out): the floorboards, the wall's inner face (plaster
 * over a wainscot, in the room style's colours) and its top, the door and the round window from inside, Mallow's bed
 * (a made bed and its pillow, or the quilt pulled up over Mallow when it sleeps there), the curved keepsake shelf with
 * its brackets, the bedside table and its lamp, the little stove under the chimney with its pipe, a rug, the style's
 * small touch, and the things the person has kept: trip keepsakes on the shelf, pressed flowers in little frames, and
 * postcards pinned to the door and the wall (rules/houseShelf.ts decides which).
 *
 * The kit's look (world/kit.ts): vertex-coloured, soft, rounded, with sticker ink in the same geometry. Three draws:
 * the room (one kit mesh, ink included; its own instance of the kit material, so its warm lamplight at night lifts only
 * the room), the glowing bits (the lamp, the stove's fire, a firefly jar: unlit vertex colour, a little over-bright at
 * night so the bloom catches them) and the lamp's soft halo at dusk. It casts no shadow (phones count every shadow
 * triangle); it takes the walls' shade. No allocation per frame.
 *
 * The kept things' looks (a keepsake's drawing key, a postcard's tint) come in with the state (`InteriorLookup`, from
 * scene/peekBridge.ts): this chunk imports none of the app's first-load stores or rules, which would regroup the first
 * load's shared chunks (measured: +1.8 KB).
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createKitMaterial, INK, inkOf, inkShell, mergeKit, surface } from './kit';
import { groundHeight } from './island';
import { COTTAGE_SCALE, COTTAGE_YAW, HOUSE } from './layout';
import { noise3 } from './noise';
import { WALL_H, wallR } from './props';
import {
  BED,
  BED_MID,
  BRACKETS,
  CARD,
  DOOR_IN,
  FLOOR_Y,
  FRAME,
  innerR,
  LAMP_TOP,
  PIPE_TOP,
  polar,
  RUG,
  SHELF,
  SHELF_OUTER,
  STOVE,
  TABLE,
  tokenPlace,
  TOUCH,
  WINDOW_IN,
  MALLOW_AT,
  PEEK_AZ,
  type MallowPlace,
} from './houseRoom';
import { puffyFlowerGeometry } from '@/game/pet/geometry';
import { shelfKey, type ShelfToken } from '@/game/rules/houseShelf';
import { PRESSED_FLOWER_SPECS } from '@/design-system/stickers/pressedFlowers';
import type { RoomLook, RoomStyle } from '@/features/house/rooms';

type Painter = (p: THREE.Vector3, n: THREE.Vector3) => THREE.Color;

/** The room's geometry lists: kit surfaces, their ink shells, and the glowing bits. */
interface Parts {
  surf: THREE.BufferGeometry[];
  ink: THREE.BufferGeometry[];
  glow: THREE.BufferGeometry[];
}

const newParts = (): Parts => ({ surf: [], ink: [], glow: [] });

/** Non-indexed, normals kept, vertex-coloured (one colour, or per vertex). */
function paint(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation | Painter): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  const pos = g.getAttribute('position');
  const nor = g.getAttribute('normal');
  const out = new Float32Array(pos.count * 3);
  const fixed = typeof color === 'function' ? null : new THREE.Color(color);
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    const c = fixed ?? (color as Painter)(p.fromBufferAttribute(pos, i), n.fromBufferAttribute(nor, i));
    out[i * 3] = c.r;
    out[i * 3 + 1] = c.g;
    out[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return surface(g);
}

/** Rounded box (one corner segment: 108 triangles). */
const rbox = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2, h / 2, d / 2) * 0.999);
const lathe = (pts: readonly (readonly [number, number])[], segments: number) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segments);

/** A part (and its ink, unless `ink` is null) into the lists. */
function add(parts: Parts, geo: THREE.BufferGeometry, color: THREE.ColorRepresentation | Painter, ink: THREE.ColorRepresentation | null, width: number = INK.small): void {
  const g = paint(geo, color);
  parts.surf.push(g);
  if (ink !== null) parts.ink.push(inkShell(g, ink, { width }));
}

/** A part already painted (its own vertex colours), and its ink. */
function addPainted(parts: Parts, g: THREE.BufferGeometry, ink: THREE.ColorRepresentation | null, width: number = INK.small): void {
  parts.surf.push(g);
  if (ink !== null) parts.ink.push(inkShell(g, ink, { width }));
}

/** A glowing part (unlit vertex colour), with an ink shell drawn by the room's kit mesh. */
function addGlow(parts: Parts, geo: THREE.BufferGeometry, color: THREE.ColorRepresentation | Painter, ink: THREE.ColorRepresentation | null, width: number = INK.small): void {
  const g = paint(geo, color);
  parts.glow.push(g);
  if (ink !== null) parts.ink.push(inkShell(g, ink, { width }));
}

/** Apply a matrix to every geometry added to `local`, then move them into `into`. */
function place(local: Parts, m: THREE.Matrix4, into: Parts): void {
  for (const key of ['surf', 'ink', 'glow'] as const) {
    for (const g of local[key]) {
      g.applyMatrix4(m);
      into[key].push(g);
    }
  }
}

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const S1 = new THREE.Vector3(1, 1, 1);
const V = new THREE.Vector3();

/** A matrix: turned `a` about y (so a part authored facing +z faces that way), then moved to x, y, z. */
function at(x: number, y: number, z: number, a: number): THREE.Matrix4 {
  return M.compose(V.set(x, y, z), Q.setFromAxisAngle(UP, a), S1);
}

/** On the wall's inner face at angle `a`, height y, `inset` in from it, facing into the room (a part authored facing +z). */
function inner(a: number, y: number, inset: number): THREE.Matrix4 {
  const p = polar(a, innerR(y) - inset);
  return at(p.x, y, p.z, a + Math.PI);
}

const col = (h: string) => new THREE.Color(h);
const C = new THREE.Color();

/* ------------------------------------------------------------------ the shell: floor, wall, rim */

function floorAndWall(parts: Parts, look: RoomLook): void {
  // the floorboards: a disc to the wall's foot, planks across the room (toward the door), seams a shade darker
  const fr = innerR(FLOOR_Y) + 0.004;
  // (a few rings, so the planks' colour has vertices to sit on)
  const ring = new THREE.RingGeometry(0.0001, fr, 48, 8);
  ring.rotateX(-Math.PI / 2).translate(0, FLOOR_Y, 0);
  const f0 = col(look.floor[0]);
  const f1 = col(look.floor[1]);
  const seam = col(look.floor[1]).multiplyScalar(0.8);
  add(
    parts,
    ring,
    (p) => {
      const u = (p.x + 1) / 0.085;
      const k = Math.floor(u);
      const f = u - k;
      C.copy(k % 2 ? f0 : f1).offsetHSL(0, 0, (noise3(k * 3.1, p.z * 7, 0, 5) - 0.5) * 0.05);
      if (f < 0.08 || f > 0.92) C.lerp(seam, 0.6);
      // the walls' soft shade at the floor's edge
      return C.multiplyScalar(1 - 0.18 * THREE.MathUtils.smoothstep(Math.hypot(p.x, p.z), fr * 0.7, fr));
    },
    null,
  );
  // the wall's inner face: a lathe facing in (its points top to bottom), plaster over a wainscot band and a trim line
  const pts: [number, number][] = [];
  for (let i = 12; i >= 0; i -= 1) {
    const y = FLOOR_Y - 0.004 + ((WALL_H - FLOOR_Y + 0.004) * i) / 12;
    pts.push([innerR(y), y]);
  }
  const plaster = col(look.wall[0]);
  const band = col(look.wall[1]);
  const trim = col(look.wall[1]).multiplyScalar(0.82);
  add(
    parts,
    lathe(pts, 56),
    (p) => {
      if (p.y < 0.2) C.copy(band).offsetHSL(0, 0, (noise3(p.x * 9, p.y * 9, p.z * 9, 7) - 0.5) * 0.04);
      else if (p.y < 0.225) C.copy(trim);
      else C.copy(plaster).offsetHSL(0, 0, (noise3(p.x * 6, p.y * 6, p.z * 6, 41) - 0.5) * 0.05);
      // a little darker at the foot and under the top (the room's own soft shade)
      return C.multiplyScalar(1 - 0.12 * THREE.MathUtils.smoothstep(p.y, 0.08, 0.0) - 0.1 * THREE.MathUtils.smoothstep(p.y, 0.6, WALL_H));
    },
    null,
  );
  // the wall's top, where the roof sat: a plaster ring from the inner face to the outer
  const top = new THREE.RingGeometry(innerR(WALL_H) - 0.002, wallR(WALL_H) + 0.003, 56, 1);
  top.rotateX(-Math.PI / 2).translate(0, WALL_H + 0.001, 0);
  add(parts, top, '#efe0c2', null);
}

/* ------------------------------------------------------------------ the door and the window, from inside */

function doorInside(parts: Parts): void {
  const { half, bottom, spring } = DOOR_IN;
  const archAt = (x: number, R: number) => spring + Math.sqrt(Math.max(0, R * R - x * x));
  const planks = 5;
  const pw = (half * 2) / planks;
  const wood = ['#a06a40', '#93603a'];
  for (let k = 0; k < planks; k += 1) {
    const x = -half + pw * (k + 0.5);
    const t = archAt(x, half - 0.012);
    const h = t - bottom;
    const y = bottom + h / 2;
    const a = DOOR_IN.a - Math.asin(x / innerR(y));
    const g = rbox(pw - 0.008, h, 0.022, 0.01);
    g.applyMatrix4(inner(a, y, 0.012));
    add(parts, g, col(wood[k % 2]!).offsetHSL(0, 0, ((k * 37) % 7) * 0.004 - 0.012), inkOf('#7a4c2b'), INK.small);
  }
  // two iron straps and the brass knob
  for (const y of [0.16, 0.44]) {
    const g = rbox(0.3, 0.022, 0.01, 0.005);
    g.applyMatrix4(inner(DOOR_IN.a, y, 0.026));
    add(parts, g, '#3b3431', null);
  }
  const knob = new THREE.SphereGeometry(0.02, 8, 6);
  knob.applyMatrix4(inner(DOOR_IN.a + Math.asin(0.12 / innerR(0.3)), 0.3, 0.034));
  add(parts, knob, '#ffd23f', inkOf('#b8862a'), INK.small);
  // the arch's trim round the doorway
  const pts: THREE.Vector3[] = [];
  const outline: [number, number][] = [[-half - 0.012, bottom]];
  for (let i = 0; i <= 14; i += 1) {
    const t = Math.PI - (i / 14) * Math.PI;
    outline.push([Math.cos(t) * (half + 0.012), spring + Math.sin(t) * (half + 0.012)]);
  }
  outline.push([half + 0.012, bottom]);
  for (const [x, y] of outline) {
    const r = innerR(y) - 0.006;
    const a = DOOR_IN.a - Math.asin(x / r);
    pts.push(new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r));
  }
  add(parts, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1), 32, 0.016, 5), '#c8955c', inkOf('#8a5a36'), INK.small);
}

function windowInside(parts: Parts): void {
  const { a, y, r } = WINDOW_IN;
  // the sky through the glass: pale at the top, a touch bluer below
  const glass = new THREE.CircleGeometry(r, 24);
  glass.applyMatrix4(inner(a, y, 0.004));
  add(parts, glass, (p) => C.set('#e7f5ff').lerp(col('#a9d6f2'), THREE.MathUtils.smoothstep(y + 0.08 - p.y, 0, 0.16)), null);
  const frame = new THREE.TorusGeometry(r, 0.018, 6, 24);
  frame.applyMatrix4(inner(a, y, 0.01));
  add(parts, frame, '#8a5a36', inkOf('#6a4226'), INK.small);
  for (const [w, h] of [
    [0.19, 0.016],
    [0.016, 0.19],
  ] as const) {
    const bar = rbox(w, h, 0.012, 0.005);
    bar.applyMatrix4(inner(a, y, 0.014));
    add(parts, bar, '#8a5a36', null);
  }
  // a little sill
  const sill = rbox(0.24, 0.026, 0.06, 0.01);
  sill.applyMatrix4(inner(a, y - r - 0.02, 0.03));
  add(parts, sill, '#c8955c', inkOf('#8a5a36'), INK.small);
}

/* ------------------------------------------------------------------ the bed and its quilt */

/** The bed frame's own space: x across, z along (toward the wall at +z), on the floor. */
function bedMatrix(): THREE.Matrix4 {
  return at(BED_MID.x, 0, BED_MID.z, BED.a);
}

/** Quilt patterns, in the quilt's own space (x across, z along). */
function quiltPainter(look: RoomLook, zTop: number): Painter {
  const [g0, g1, cuff] = look.quiltColors.map(col) as [THREE.Color, THREE.Color, THREE.Color];
  const quilt = look.quilt;
  return (p) => {
    if (p.z > zTop - 0.035) return C.copy(cuff).multiplyScalar(0.97);
    switch (quilt) {
      case 'patches': {
        const k = Math.floor((p.x + 1) / 0.062) + Math.floor((p.z + 1) / 0.062);
        return C.copy(k % 2 ? g1 : g0);
      }
      case 'stripes':
        return C.copy(Math.floor((p.z + 1) / 0.045) % 2 ? g1 : g0);
      case 'stars': {
        // a scatter of five-point stars on the navy ground
        C.copy(g0);
        for (const [sx, sz, sr] of STAR_DOTS) {
          const dx = p.x - sx;
          const dz = p.z - sz;
          const r = Math.hypot(dx, dz);
          const th = Math.atan2(dz, dx);
          if (r < sr * (0.55 + 0.45 * Math.cos(5 * th))) return C.copy(g1);
        }
        return C;
      }
      case 'leaves': {
        C.copy(g0);
        for (const [lx, lz, la] of LEAF_DOTS) {
          const dx = p.x - lx;
          const dz = p.z - lz;
          const u = dx * Math.cos(la) + dz * Math.sin(la);
          const v = -dx * Math.sin(la) + dz * Math.cos(la);
          if ((u / 0.034) ** 2 + (v / 0.017) ** 2 < 1) return C.copy(g1);
        }
        return C;
      }
    }
  };
}

const STAR_DOTS: readonly (readonly [number, number, number])[] = [
  [-0.07, -0.12, 0.03],
  [0.06, -0.07, 0.026],
  [-0.02, -0.01, 0.03],
  [0.08, 0.05, 0.024],
  [-0.08, 0.08, 0.026],
  [0.03, -0.16, 0.022],
];
const LEAF_DOTS: readonly (readonly [number, number, number])[] = [
  [-0.07, -0.12, 0.6],
  [0.06, -0.08, -0.5],
  [-0.03, 0.0, 0.3],
  [0.07, 0.05, 1.0],
  [-0.07, 0.08, -0.8],
  [0.02, -0.17, 0.1],
];

/**
 * The quilt, draped over the mattress: flat and neatly made (its cuff turned down by the pillow), or pulled up over
 * Mallow (`over`: Mallow's middle in the bed's own space, and how high and wide the bump over it stands).
 */
function quilt(look: RoomLook, over: { x: number; z: number; h: number; rx: number; rz: number } | null): THREE.BufferGeometry {
  const W = BED.width;
  const L = BED.length;
  const drape = 0.045;
  const z0 = -L / 2 - drape;
  const z1 = over ? L / 2 - 0.105 : -L / 2 + L * 0.62;
  const nx = 22;
  const nz = 26;
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3);
  const ht = BED.quilt;
  for (let j = 0; j <= nz; j += 1) {
    for (let i = 0; i <= nx; i += 1) {
      const u = i / nx;
      const v = j / nz;
      let x = THREE.MathUtils.lerp(-W / 2 - drape, W / 2 + drape, u);
      let z = THREE.MathUtils.lerp(z0, z1, v);
      let y = ht + 0.004 * Math.sin(u * Math.PI * 6) * Math.sin(v * Math.PI * 7);
      // the sides and the foot hang down over the mattress's edge
      const sx = Math.max(0, Math.abs(x) - W / 2);
      if (sx > 0) {
        y -= (sx / drape) * 0.06;
        x = Math.sign(x) * (W / 2 + 0.006 + sx * 0.12);
      }
      const sz = Math.max(0, -L / 2 - z);
      if (sz > 0) {
        y -= (sz / drape) * 0.06;
        z = -L / 2 - 0.006 - sz * 0.12;
      }
      if (over) {
        const d = ((x - over.x) / over.rx) ** 2 + ((z - over.z) / over.rz) ** 2;
        y += over.h * Math.exp(-d * 1.6) * (sx > 0 || sz > 0 ? 0.6 : 1);
      }
      // the cuff turns down a little at its top edge
      if (v > 0.93) y += 0.006;
      pos.set([x, y, z], (j * (nx + 1) + i) * 3);
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < nz; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const a = j * (nx + 1) + i;
      const b = a + 1;
      const c = a + nx + 1;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return paint(g, quiltPainter(look, z1));
}

function bed(parts: Parts, look: RoomLook, mallow: MallowPlace): void {
  const local = newParts();
  const W = BED.width;
  const L = BED.length;
  const wood = look.bed[0];
  const woodInk = inkOf(wood, 0.95);
  // legs, the frame, the mattress
  for (const [sx, sz] of [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ] as const) {
    add(local, rbox(0.032, 0.06, 0.032, 0.01).translate(sx * (W / 2 - 0.02), FLOOR_Y + 0.03, sz * (L / 2 - 0.02)), wood, null);
  }
  add(local, rbox(W + 0.012, 0.035, L + 0.012, 0.012).translate(0, FLOOR_Y + BED.frame - 0.012, 0), wood, woodInk);
  add(local, rbox(W - 0.012, 0.05, L - 0.016, 0.02).translate(0, BED.mattress - 0.025, 0), '#fdf7ea', null);
  // the headboard (a rounded top) against the wall, and a lower footboard
  const head = new THREE.Shape();
  const hw = W / 2 + 0.012;
  const hb = FLOOR_Y + 0.02;
  head.moveTo(-hw, hb);
  head.lineTo(hw, hb);
  head.lineTo(hw, BED.headboard - 0.06);
  head.quadraticCurveTo(hw, BED.headboard, 0, BED.headboard);
  head.quadraticCurveTo(-hw, BED.headboard, -hw, BED.headboard - 0.06);
  head.closePath();
  const hg = new THREE.ExtrudeGeometry(head, { depth: 0.026, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: 8 });
  hg.deleteAttribute('uv');
  add(local, hg.translate(0, 0, L / 2 + 0.002), (p) => C.set(wood).multiplyScalar(0.92 + 0.08 * THREE.MathUtils.smoothstep(p.y, 0.05, 0.3)), woodInk);
  add(local, rbox(W + 0.024, BED.footboard - FLOOR_Y - 0.02, 0.026, 0.012).translate(0, (BED.footboard + FLOOR_Y + 0.02) / 2, -L / 2 - 0.016), wood, woodInk);
  // the pillow
  const pillow = rbox(W * 0.72, 0.045, 0.085, 0.022).translate(0, BED.mattress + 0.02, L / 2 - 0.058);
  add(local, pillow, look.bed[1], inkOf(look.bed[1], 1.3));
  // the quilt: made, or pulled up over Mallow (its middle, from houseRoom.ts MALLOW_AT, in the bed's own space)
  let over: { x: number; z: number; h: number; rx: number; rz: number } | null = null;
  if (mallow === 'bed') {
    const dx = MALLOW_AT.bed.x - BED_MID.x;
    const dz = MALLOW_AT.bed.z - BED_MID.z;
    const ca = Math.cos(BED.a);
    const sa = Math.sin(BED.a);
    over = { x: dx * ca - dz * sa, z: dx * sa + dz * ca - 0.05, h: 0.05, rx: 0.12, rz: 0.12 };
  }
  addPainted(local, quilt(look, over), inkOf(look.quiltColors[0], 0.9), INK.small);
  place(local, bedMatrix(), parts);
}

/* ------------------------------------------------------------------ the shelf, the table and lamp, the stove */

function shelf(parts: Parts): void {
  const outer = SHELF_OUTER;
  const innerEdge = outer - SHELF.depth;
  const n = 14;
  const s = new THREE.Shape();
  for (let i = 0; i <= n; i += 1) {
    const p = polar(SHELF.a0 + ((SHELF.a1 - SHELF.a0) * i) / n, outer);
    if (i === 0) s.moveTo(p.x, p.z);
    else s.lineTo(p.x, p.z);
  }
  for (let i = n; i >= 0; i -= 1) {
    const p = polar(SHELF.a0 + ((SHELF.a1 - SHELF.a0) * i) / n, innerEdge);
    s.lineTo(p.x, p.z);
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: SHELF.board, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1, curveSegments: 4 });
  g.deleteAttribute('uv');
  // (shape x, z → the room's x, z; the extrusion runs down from the board's top)
  g.rotateX(Math.PI / 2).translate(0, SHELF.y + SHELF.board / 2, 0);
  add(parts, g, (p) => C.set('#c9965e').multiplyScalar(0.94 + 0.06 * THREE.MathUtils.smoothstep(p.y, SHELF.y - 0.01, SHELF.y + 0.012)), inkOf('#8a5a36'), INK.small);
  // three brackets under it
  for (const a of BRACKETS) {
    const b = new THREE.Shape();
    b.moveTo(0, 0);
    b.lineTo(0.05, 0);
    b.quadraticCurveTo(0.012, -0.012, 0, -0.06);
    b.closePath();
    const bg = new THREE.ExtrudeGeometry(b, { depth: 0.014, bevelEnabled: false });
    bg.deleteAttribute('uv');
    // (in the bracket's plane: x out from the wall, y down; turned to stand radially under the board)
    bg.translate(0, 0, -0.007).rotateY(-Math.PI / 2);
    bg.applyMatrix4(inner(a, SHELF.y - SHELF.board / 2, 0.004));
    add(parts, bg, '#a87a4a', null);
  }
}

function tableAndLamp(parts: Parts, look: RoomLook): void {
  const tx = TABLE.x;
  const tz = TABLE.z;
  add(parts, lathe([[0.001, FLOOR_Y], [0.03, FLOOR_Y], [0.022, FLOOR_Y + 0.03], [0.018, TABLE.h - 0.02], [TABLE.r, TABLE.h - 0.012], [TABLE.r, TABLE.h], [0.001, TABLE.h]], 14).translate(tx, 0, tz), look.bed[0], inkOf(look.bed[0], 0.95));
  const y0 = TABLE.h;
  const glow = col(look.glow);
  switch (look.lamp) {
    case 'classic': {
      add(parts, lathe([[0.001, y0], [0.026, y0], [0.022, y0 + 0.016], [0.006, y0 + 0.024], [0.006, y0 + 0.13], [0.001, y0 + 0.13]], 10).translate(tx, 0, tz), '#8a6a52', inkOf('#5a4030'));
      addGlow(parts, lathe([[0.05, y0 + 0.11], [0.032, LAMP_TOP], [0.028, LAMP_TOP], [0.046, y0 + 0.11]], 14).translate(tx, 0, tz), (p) => C.copy(glow).lerp(col('#fff6e2'), THREE.MathUtils.smoothstep(p.y, y0 + 0.11, LAMP_TOP) * 0.6), inkOf('#c28a3a'));
      break;
    }
    case 'moon': {
      add(parts, lathe([[0.001, y0], [0.03, y0], [0.026, y0 + 0.018], [0.008, y0 + 0.03], [0.001, y0 + 0.03]], 10).translate(tx, 0, tz), '#3b4f8f', inkOf('#2c3c70'));
      const moon = new THREE.SphereGeometry(0.055, 18, 12).translate(tx, y0 + 0.088, tz);
      addGlow(parts, moon, (p, n) => C.set('#fff4c2').lerp(col('#f2d779'), THREE.MathUtils.smoothstep(n.x * 0.7 + n.z * 0.3 + noise3(p.x * 60, p.y * 60, p.z * 60, 9) * 0.3, 0.1, 0.8)), inkOf('#b8963a'));
      break;
    }
    case 'mushroom': {
      add(parts, lathe([[0.001, y0], [0.024, y0], [0.018, y0 + 0.02], [0.016, y0 + 0.09], [0.001, y0 + 0.09]], 10).translate(tx, 0, tz), '#fff4e2', inkOf('#c8b89a'));
      const cap = new THREE.SphereGeometry(0.062, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.72, 1).translate(tx, y0 + 0.085, tz);
      addGlow(parts, cap, (p) => {
        const d = Math.min(...MUSHROOM_DOTS.map(([a, e]) => Math.hypot(p.x - tx - Math.cos(a) * e * 0.06, p.z - tz - Math.sin(a) * e * 0.06)));
        return C.set(d < 0.013 && p.y > y0 + 0.1 ? '#fff6ea' : '#f26f5e');
      }, inkOf('#a8382c'));
      break;
    }
    case 'sunflower': {
      add(parts, lathe([[0.001, y0], [0.026, y0], [0.02, y0 + 0.03], [0.001, y0 + 0.03]], 10).translate(tx, 0, tz), '#c98a5a', inkOf('#8a5a36'));
      add(parts, new THREE.CylinderGeometry(0.006, 0.007, 0.12, 6).translate(tx, y0 + 0.09, tz), '#5fae4e', null);
      const leafG = new THREE.SphereGeometry(0.03, 8, 5).scale(1, 0.25, 0.5).translate(tx + 0.022, y0 + 0.08, tz);
      add(parts, leafG, '#6fbf5a', inkOf('#3f7a34'));
      const face = puffyFlowerGeometry(0.05, 0.012, 10, 0.4, 4, 2);
      const m = new THREE.Matrix4().makeRotationX(-0.5).premultiply(new THREE.Matrix4().makeTranslation(tx, y0 + 0.16, tz));
      add(parts, face.applyMatrix4(m), '#ffc928', inkOf('#c48a14'));
      addGlow(parts, new THREE.SphereGeometry(0.024, 12, 8).scale(1, 1, 0.5).applyMatrix4(m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.012))), '#ffb648', inkOf('#8a5a1c'));
      break;
    }
  }
}

const MUSHROOM_DOTS: readonly (readonly [number, number])[] = [
  [0.3, 0.45],
  [2.0, 0.55],
  [3.6, 0.4],
  [5.0, 0.6],
  [1.2, 0.0],
];

function stove(parts: Parts): void {
  const { x, z, r, h, pipe } = STOVE;
  // a little enamel stove (a deep green with brass trim), its pipe soft grey
  const iron = '#4f8274';
  const ironInk = inkOf('#2f5a4e', 1.1);
  // three little legs, the round belly, a brass band, the lid
  for (let k = 0; k < 3; k += 1) {
    const a = (k / 3) * Math.PI * 2 + 0.4;
    add(parts, new THREE.CylinderGeometry(0.008, 0.01, 0.04, 6).translate(x + Math.sin(a) * r * 0.6, FLOOR_Y + 0.02, z + Math.cos(a) * r * 0.6), iron, null);
  }
  const belly = lathe([[0.001, FLOOR_Y + 0.035], [r * 0.8, FLOOR_Y + 0.035], [r, FLOOR_Y + 0.08], [r * 1.02, FLOOR_Y + 0.12], [r * 0.92, h - 0.04], [r * 0.7, h - 0.012], [r * 0.4, h], [0.001, h]], 18).translate(x, 0, z);
  add(parts, belly, (p) => (Math.abs(p.y - (FLOOR_Y + 0.12)) < 0.009 || p.y > h - 0.006 ? C.set('#d9a441') : C.set(iron).multiplyScalar(0.9 + 0.2 * THREE.MathUtils.smoothstep(p.y, FLOOR_Y + 0.04, h))), ironInk, INK.small);
  // its little fire window faces the peek: it glows
  const fa = PEEK_AZ;
  const fire = rbox(0.05, 0.036, 0.012, 0.008);
  fire.applyMatrix4(at(x + Math.sin(fa) * (r * 0.96), FLOOR_Y + 0.1, z + Math.cos(fa) * (r * 0.96), fa));
  addGlow(parts, fire, (p) => C.set('#ffb648').lerp(col('#ff7a3a'), THREE.MathUtils.smoothstep(FLOOR_Y + 0.12 - p.y, 0, 0.03)), inkOf('#2c2a34', 1.2));
  // the pipe up to the chimney (which rides on the lid)
  add(parts, new THREE.CylinderGeometry(pipe, pipe, PIPE_TOP - h + 0.01, 10, 1, true).translate(x, (PIPE_TOP + h) / 2, z), '#8d8f96', inkOf('#4a4c54'), INK.small);
  add(parts, new THREE.TorusGeometry(pipe + 0.004, 0.005, 5, 12).rotateX(Math.PI / 2).translate(x, h + 0.08, z), '#d9a441', null);
}

/* ------------------------------------------------------------------ the rug and the style's touch */

function starShape(R: number, r: number, n = 5): THREE.Shape {
  const s = new THREE.Shape();
  for (let i = 0; i < n * 2; i += 1) {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 ? r : R;
    if (i === 0) s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  s.closePath();
  return s;
}

/** A flat shape lying on the floor (shape x, y → the room's x, −z), `h` thick, its top at `top`. */
function flat(shape: THREE.Shape, h: number, top: number): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 6 });
  g.deleteAttribute('uv');
  return g.rotateX(-Math.PI / 2).translate(0, top - h, 0);
}

function rug(parts: Parts, look: RoomLook): void {
  const [g0, g1, edge] = look.rugColors;
  const local = newParts();
  const y = FLOOR_Y;
  switch (look.rug) {
    case 'rings': {
      add(local, new THREE.CylinderGeometry(RUG.r, RUG.r, 0.006, 40).translate(0, y + 0.003, 0), edge, inkOf(edge, 0.9));
      add(local, new THREE.CylinderGeometry(RUG.r * 0.84, RUG.r * 0.84, 0.002, 36).translate(0, y + 0.007, 0), g0, null);
      add(local, new THREE.CylinderGeometry(RUG.r * 0.55, RUG.r * 0.55, 0.002, 32).translate(0, y + 0.0085, 0), g1, null);
      add(local, new THREE.CylinderGeometry(RUG.r * 0.26, RUG.r * 0.26, 0.002, 24).translate(0, y + 0.01, 0), g0, null);
      break;
    }
    case 'stars': {
      add(local, new THREE.CylinderGeometry(RUG.r, RUG.r, 0.006, 40).translate(0, y + 0.003, 0), edge, inkOf(edge, 0.9));
      add(local, new THREE.CylinderGeometry(RUG.r * 0.88, RUG.r * 0.88, 0.002, 36).translate(0, y + 0.007, 0), g0, null);
      for (const [sx, sz, sr] of [
        [0, 0, 0.05],
        [0.1, 0.05, 0.026],
        [-0.09, 0.07, 0.022],
        [-0.06, -0.1, 0.026],
        [0.08, -0.08, 0.02],
      ] as const) {
        add(local, flat(starShape(sr, sr * 0.45), 0.003, y + 0.0105).translate(sx, 0, sz), g1, null);
      }
      break;
    }
    case 'leaf': {
      const L = RUG.r * 0.98;
      const s = new THREE.Shape();
      s.moveTo(-L, 0);
      s.quadraticCurveTo(-L * 0.2, L * 0.62, L, 0);
      s.quadraticCurveTo(-L * 0.2, -L * 0.62, -L, 0);
      add(local, flat(s, 0.007, y + 0.007), g0, inkOf(edge, 0.9));
      add(local, rbox(L * 1.6, 0.002, 0.012, 0.004).translate(-L * 0.1, y + 0.0085, 0), g1, null);
      for (const k of [-0.5, -0.1, 0.3]) {
        for (const side of [1, -1]) {
          add(local, rbox(L * 0.32, 0.002, 0.008, 0.003).rotateY(side * 0.7).translate(L * k + L * 0.1, y + 0.0085, side * L * 0.1), g1, null);
        }
      }
      break;
    }
    case 'stripes': {
      const w = 0.32;
      const d = 0.24;
      const n = 6;
      for (let i = 0; i < n; i += 1) {
        add(local, rbox(w, 0.006, d / n, 0.002).translate(0, y + 0.003, -d / 2 + (d / n) * (i + 0.5)), i % 2 ? g1 : g0, null);
      }
      // (one outline round all the strips)
      const whole = paint(rbox(w, 0.006, d, 0.003).translate(0, y + 0.003, 0), edge);
      local.ink.push(inkShell(whole, inkOf(edge, 0.9), { width: INK.small }));
      whole.dispose();
      break;
    }
  }
  // (turned to sit square with the bed)
  place(local, at(RUG.x, 0, RUG.z, BED.a + 0.25), parts);
}

function touch(parts: Parts, look: RoomLook): void {
  const { floor, string } = TOUCH;
  switch (look.touch) {
    case 'plant':
    case 'moss': {
      // a pot under the window, with a leafy plant (classic) or a fern (mossy)
      add(parts, lathe([[0.001, FLOOR_Y], [0.042, FLOOR_Y], [0.052, FLOOR_Y + 0.07], [0.058, FLOOR_Y + 0.08], [0.05, FLOOR_Y + 0.085], [0.001, FLOOR_Y + 0.085]], 14).translate(floor.x, 0, floor.z), look.touch === 'plant' ? '#d9825b' : '#c8b89a', inkOf(look.touch === 'plant' ? '#9a4f32' : '#7a6a52'));
      const leaves = look.touch === 'plant' ? 5 : 7;
      for (let i = 0; i < leaves; i += 1) {
        const a = (i / leaves) * Math.PI * 2;
        const tilt = look.touch === 'plant' ? 0.55 : 0.85;
        const leaf = new THREE.SphereGeometry(0.035, 8, 6).scale(look.touch === 'plant' ? 0.55 : 0.32, 0.2, 1.3).translate(0, 0, 0.04).rotateX(-tilt).rotateY(a);
        add(parts, leaf.translate(floor.x, FLOOR_Y + 0.1 + (i % 2) * 0.02, floor.z), i % 2 ? '#6fbf5a' : '#58a84a', i % 2 ? null : inkOf('#3f7a34'));
      }
      if (look.touch === 'moss') {
        // soft moss mounds along the wall's foot
        for (const [a, s] of [
          [0.34, 0.05],
          [-1.62, 0.06],
          [0.98, 0.045],
        ] as const) {
          const p = polar(a, innerR(FLOOR_Y) - s * 0.9);
          add(parts, new THREE.SphereGeometry(s, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.5, 1).translate(p.x, FLOOR_Y, p.z), (q) => C.set('#79b45a').lerp(col('#a8db78'), noise3(q.x * 40, q.y * 40, q.z * 40, 3)), inkOf('#3f7a34'));
        }
      }
      break;
    }
    case 'mobile':
    case 'bunting': {
      // a string along the wall above the door, sagging between pins, with paper stars or little flags
      const n = 24;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= n; i += 1) {
        const t = i / n;
        const a = THREE.MathUtils.lerp(string.a0, string.a1, t);
        const y = string.y - 0.04 * Math.sin(t * Math.PI * 2) ** 2;
        const p = polar(a, innerR(y) - 0.012);
        pts.push(new THREE.Vector3(p.x, y, p.z));
      }
      add(parts, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.0035, 4), '#8a6a52', null);
      const items = look.touch === 'mobile' ? 5 : 7;
      const flagColors = ['#ff9f80', '#ffd25a', '#7fc4e8', '#a8db78'];
      for (let k = 0; k < items; k += 1) {
        const t = (k + 0.5) / items;
        const a = THREE.MathUtils.lerp(string.a0, string.a1, t);
        const y = string.y - 0.04 * Math.sin(t * Math.PI * 2) ** 2;
        if (look.touch === 'mobile') {
          const g = new THREE.ExtrudeGeometry(starShape(0.024, 0.011), { depth: 0.005, bevelEnabled: false });
          g.deleteAttribute('uv');
          g.translate(0, -0.03, -0.0025).applyMatrix4(inner(a, y, 0.016));
          add(parts, g, '#ffe07a', inkOf('#b8963a'));
        } else {
          const f = new THREE.Shape();
          f.moveTo(-0.018, 0);
          f.lineTo(0.018, 0);
          f.lineTo(0, -0.036);
          f.closePath();
          const g = new THREE.ExtrudeGeometry(f, { depth: 0.003, bevelEnabled: false });
          g.deleteAttribute('uv');
          g.translate(0, -0.002, -0.0015).applyMatrix4(inner(a, y, 0.014));
          add(parts, g, flagColors[k % flagColors.length]!, inkOf(flagColors[k % flagColors.length]!, 0.9));
        }
      }
      break;
    }
  }
}

/* ------------------------------------------------------------------ the kept things */

/** A keepsake, drawn small in the kit's look (standing on y = 0, facing +z), by its sticker. */
function keepsakeArt(local: Parts, sticker: string): void {
  const hi = (c: string) => inkOf(c, 0.95);
  switch (sticker) {
    case 'clover': {
      add(local, new THREE.CylinderGeometry(0.03, 0.03, 0.012, 16).rotateX(Math.PI / 2).translate(0, 0.032, 0), '#7ec462', hi('#3f7a34'));
      for (const [x, y] of [
        [-0.008, 0.008],
        [0.008, 0.008],
        [-0.008, -0.008],
        [0.008, -0.008],
      ] as const)
        add(local, new THREE.CylinderGeometry(0.004, 0.004, 0.004, 6).rotateX(Math.PI / 2).translate(x, 0.032 + y, 0.007), '#3f7a34', null);
      add(local, rbox(0.04, 0.006, 0.02, 0.003).translate(0, 0.003, 0), '#c9965e', null);
      break;
    }
    case 'dandelion': {
      add(local, new THREE.CylinderGeometry(0.003, 0.003, 0.06, 5).translate(0, 0.03, 0), '#6fae4e', null);
      add(local, new THREE.IcosahedronGeometry(0.026, 1).translate(0, 0.068, 0), '#fffdf4', hi('#c8c2a8'));
      add(local, rbox(0.03, 0.008, 0.03, 0.004).translate(0, 0.004, 0), '#c9965e', null);
      break;
    }
    case 'firefly':
    case 'dew': {
      // a little jar (a glowing lantern for the firefly, a raindrop for the jar)
      const glass = sticker === 'firefly' ? '#fff1a8' : '#cfe9f7';
      const jar = lathe([[0.001, 0], [0.022, 0], [0.026, 0.01], [0.026, 0.05], [0.018, 0.06], [0.001, 0.06]], 14);
      if (sticker === 'firefly') addGlow(local, jar, glass, hi('#b8963a'));
      else add(local, jar, glass, hi('#5f9fc4'));
      add(local, new THREE.CylinderGeometry(0.019, 0.019, 0.012, 12).translate(0, 0.066, 0), '#b8854f', null);
      if (sticker === 'dew') add(local, new THREE.SphereGeometry(0.011, 10, 8).scale(1, 1.25, 1).translate(0, 0.026, 0.004), '#5fb8e6', null);
      break;
    }
    case 'mushroom': {
      add(local, lathe([[0.001, 0], [0.012, 0], [0.009, 0.035], [0.001, 0.035]], 8), '#fff4e2', null);
      addGlow(local, new THREE.SphereGeometry(0.028, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.75, 1).translate(0, 0.033, 0), '#9fe8d0', hi('#3f8f7a'));
      break;
    }
    case 'snail':
    case 'star': {
      // a stamp (scalloped square) or a sewn star patch, propped up
      if (sticker === 'snail') {
        add(local, rbox(0.05, 0.05, 0.006, 0.004).translate(0, 0.03, 0), '#fff8ec', hi('#9a8a6a'));
        add(local, rbox(0.036, 0.036, 0.004, 0.003).translate(0, 0.03, 0.003), '#f5c97a', null);
        add(local, new THREE.TorusGeometry(0.009, 0.004, 5, 10).translate(0, 0.03, 0.006), '#9a6a3f', null);
      } else {
        const g = new THREE.ExtrudeGeometry(starShape(0.032, 0.015), { depth: 0.008, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1 });
        g.deleteAttribute('uv');
        add(local, g.translate(0, 0.036, -0.004), '#ffd23f', hi('#c48a14'));
      }
      add(local, rbox(0.03, 0.01, 0.02, 0.004).translate(0, 0.005, -0.008), '#c9965e', null);
      break;
    }
    case 'acorn': {
      add(local, new THREE.SphereGeometry(0.022, 12, 9).scale(1, 1.2, 1).translate(0, 0.026, 0), '#c98a4a', hi('#7a4c2b'));
      add(local, new THREE.SphereGeometry(0.025, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1).translate(0, 0.036, 0), '#8a5a36', null);
      add(local, new THREE.CylinderGeometry(0.003, 0.003, 0.012, 5).translate(0, 0.055, 0), '#6a4226', null);
      break;
    }
    case 'map': {
      add(local, new THREE.CylinderGeometry(0.012, 0.012, 0.075, 10).rotateZ(Math.PI / 2).translate(0, 0.013, 0), '#f3e3bf', hi('#9a8a6a'));
      add(local, new THREE.TorusGeometry(0.013, 0.003, 5, 10).rotateY(Math.PI / 2).translate(0, 0.013, 0), '#e86f6f', null);
      break;
    }
    case 'honey': {
      add(local, rbox(0.03, 0.01, 0.03, 0.004).translate(0, 0.005, 0), '#c9965e', null);
      add(local, new THREE.SphereGeometry(0.022, 14, 10).translate(0, 0.032, 0), '#ffbf3a', hi('#b87a14'));
      break;
    }
    case 'petal': {
      add(local, new THREE.SphereGeometry(0.03, 12, 8).scale(0.75, 1, 0.2).translate(0, 0.036, 0), '#f7b4cb', hi('#c4708c'));
      add(local, rbox(0.03, 0.008, 0.02, 0.003).translate(0, 0.004, 0), '#c9965e', null);
      break;
    }
    case 'gem-violet':
    case 'gem-pale': {
      const c = sticker === 'gem-violet' ? '#b48ae6' : '#dff2f7';
      add(local, new THREE.OctahedronGeometry(0.026, 0).scale(0.8, 1.4, 0.8).translate(0, 0.036, 0), (_p, n) => C.set(c).multiplyScalar(0.85 + 0.25 * Math.max(0, n.y + n.x * 0.4)), hi(sticker === 'gem-violet' ? '#6a4aa8' : '#7aa6b8'));
      break;
    }
    case 'shooting-star': {
      add(local, lathe([[0.001, 0], [0.016, 0], [0.018, 0.03], [0.014, 0.032], [0.001, 0.032]], 12), '#c8ccd6', hi('#7a7e8a'));
      const g = new THREE.ExtrudeGeometry(starShape(0.018, 0.008), { depth: 0.005, bevelEnabled: false });
      g.deleteAttribute('uv');
      add(local, g.translate(0.004, 0.05, -0.0025), '#ffe07a', hi('#c48a14'));
      break;
    }
    case 'rainbow': {
      const bands = ['#f26f5e', '#ffc928', '#7ec462', '#7fc4e8'];
      bands.forEach((c, i) => {
        for (const side of [-1, 1]) add(local, new THREE.TorusGeometry(0.014 - i * 0.0025, 0.0026, 5, 12).scale(1.3, 1, 1).translate(side * 0.018, 0.04, 0.001 * i), c, null);
      });
      add(local, new THREE.SphereGeometry(0.008, 8, 6).translate(0, 0.04, 0.004), '#f26f5e', null);
      add(local, rbox(0.012, 0.03, 0.004, 0.002).rotateZ(0.3).translate(-0.008, 0.02, 0), '#f26f5e', null);
      add(local, rbox(0.012, 0.03, 0.004, 0.002).rotateZ(-0.3).translate(0.008, 0.02, 0), '#7fc4e8', null);
      break;
    }
    case 'compass': {
      add(local, new THREE.CylinderGeometry(0.03, 0.03, 0.01, 18).rotateX(Math.PI / 2).translate(0, 0.034, 0), '#d9a441', hi('#8a6a1c'));
      add(local, new THREE.CylinderGeometry(0.024, 0.024, 0.004, 16).rotateX(Math.PI / 2).translate(0, 0.034, 0.005), '#fff8ec', null);
      add(local, new THREE.ConeGeometry(0.005, 0.03, 4).translate(0, 0.045, 0.008), '#e86f6f', null);
      add(local, rbox(0.03, 0.008, 0.02, 0.003).translate(0, 0.004, -0.004), '#c9965e', null);
      break;
    }
    case 'kite': {
      const s = new THREE.Shape();
      s.moveTo(0, 0.03);
      s.lineTo(0.022, 0);
      s.lineTo(0, -0.034);
      s.lineTo(-0.022, 0);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: false });
      g.deleteAttribute('uv');
      add(local, g.translate(0, 0.052, -0.002), (p) => C.set(p.x > 0 === p.y > 0.052 ? '#7fc4e8' : '#ffd25a'), hi('#4a7a9a'));
      add(local, new THREE.CylinderGeometry(0.002, 0.002, 0.02, 4).translate(0, 0.01, 0), '#8a6a52', null);
      break;
    }
    case 'bell': {
      add(local, lathe([[0.001, 0.058], [0.008, 0.056], [0.016, 0.044], [0.019, 0.022], [0.026, 0.008], [0.026, 0.004], [0.001, 0.004]], 14), '#ffd23f', hi('#b8862a'));
      add(local, new THREE.TorusGeometry(0.006, 0.0022, 4, 8).translate(0, 0.063, 0), '#b8862a', null);
      break;
    }
    default: {
      // (anything new: a small wrapped box with a bow)
      add(local, rbox(0.04, 0.04, 0.04, 0.008).translate(0, 0.02, 0), '#f5b4cb', hi('#c4708c'));
      add(local, rbox(0.044, 0.008, 0.044, 0.003).translate(0, 0.04, 0), '#ffe07a', null);
    }
  }
}

/** A pressed flower in its little frame (centred, facing +z). */
function frameArt(local: Parts, flowerId: string): void {
  const spec = PRESSED_FLOWER_SPECS[flowerId as keyof typeof PRESSED_FLOWER_SPECS];
  const fill = spec?.fill ?? '#f7c3d6';
  const head = spec?.head;
  const center = head && 'center' in head ? head.center : '#ffe27a';
  add(local, rbox(FRAME.w, FRAME.h, 0.012, 0.005), '#b8854f', inkOf('#7a4c2b'));
  add(local, rbox(FRAME.w - 0.018, FRAME.h - 0.018, 0.004, 0.002).translate(0, 0, 0.006), '#fbf3e1', null);
  add(local, rbox(0.004, 0.036, 0.002, 0.001).translate(0, -0.016, 0.009), '#6fae4e', null);
  const f = puffyFlowerGeometry(0.018, 0.004, 5, 0.5, 4, 2).translate(0, 0.008, 0.01);
  add(local, f, fill, null);
  add(local, new THREE.SphereGeometry(0.0055, 8, 6).scale(1, 1, 0.5).translate(0, 0.008, 0.013), center, null);
}

/** A postcard, pinned (centred, facing +z): its own tint, a little stamp, a red pin. */
function cardArt(local: Parts, tint: string): void {
  add(local, rbox(CARD.w, CARD.h, 0.004, 0.002), tint, inkOf(tint, 0.8));
  add(local, rbox(0.024, 0.028, 0.002, 0.001).translate(CARD.w / 2 - 0.02, CARD.h / 2 - 0.022, 0.003), '#e86f6f', null);
  for (let i = 0; i < 3; i += 1) add(local, rbox(0.05, 0.004, 0.001, 0.0005).translate(-0.016, 0.006 - i * 0.012, 0.003), '#9a8a6a', null);
  add(local, new THREE.SphereGeometry(0.008, 8, 6).translate(0, CARD.h / 2 - 0.008, 0.008), '#e85a5a', null);
}

function kept(parts: Parts, tokens: readonly ShelfToken[], lookup: InteriorLookup): void {
  for (const t of tokens) {
    const local = newParts();
    const p = tokenPlace(t.kind, t.slot);
    if (t.kind === 'keepsake') {
      keepsakeArt(local, lookup.keepsakeSticker(t.id));
      // (standing on the board, facing into the room)
      place(local, at(p.x, SHELF.y + SHELF.board / 2, p.z, p.a + Math.PI), parts);
    } else if (t.kind === 'flower') {
      frameArt(local, t.id);
      place(local, inner(p.a, p.y, 0.012), parts);
    } else {
      // (pinned on the door's planks, which stand 0.034 in from the wall)
      cardArt(local, lookup.postcardTint(t.id) ?? '#f3e9d6');
      place(local, inner(p.a, p.y, 0.036), parts);
    }
  }
}

/* ------------------------------------------------------------------ the room */

let haloTex: THREE.DataTexture | null = null;
/** A soft round glow (worked out in code, no canvas: tests build the room too). */
function haloTexture(): THREE.DataTexture {
  if (haloTex) return haloTex;
  const N = 32;
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y += 1) {
    for (let x = 0; x < N; x += 1) {
      const d = Math.hypot((x + 0.5) / N - 0.5, (y + 0.5) / N - 0.5) * 2;
      data.set([255, 255, 255, Math.round(255 * Math.pow(Math.max(0, 1 - d), 1.8))], (y * N + x) * 4);
    }
  }
  haloTex = new THREE.DataTexture(data, N, N);
  haloTex.magFilter = THREE.LinearFilter;
  haloTex.minFilter = THREE.LinearFilter;
  haloTex.needsUpdate = true;
  return haloTex;
}

/** How the kept things look: a keepsake's drawing key (rules/expeditionStories.ts), a postcard's tint (rules/postcards.ts). */
export interface InteriorLookup {
  keepsakeSticker: (id: string) => string;
  postcardTint: (id: string) => string | null;
}

/** Without a lookup: a little wrapped box for every keepsake, plain cream cards. */
const PLAIN: InteriorLookup = { keepsakeSticker: () => '', postcardTint: () => null };

export interface InteriorState {
  room: RoomStyle;
  tokens: readonly ShelfToken[];
  /** Where Mallow is (in bed: the quilt is pulled up over it). */
  mallow: MallowPlace;
  lookup?: InteriorLookup;
}

/** Build every part of the room for a state (tests read the lists directly). */
export function roomParts(s: InteriorState): Parts {
  const parts = newParts();
  const look = s.room.look;
  floorAndWall(parts, look);
  doorInside(parts);
  windowInside(parts);
  bed(parts, look, s.mallow);
  shelf(parts);
  tableAndLamp(parts, look);
  stove(parts);
  rug(parts, look);
  touch(parts, look);
  kept(parts, s.tokens, s.lookup ?? PLAIN);
  return parts;
}

const triangles = (g: THREE.BufferGeometry | null | undefined) => (g ? Math.floor((g.index ? g.index.count : g.getAttribute('position').count) / 3) : 0);

/**
 * The room in the scene: a group placed exactly as the cottage is (its middle, its turn, its scale), holding the room's
 * kit mesh, its glowing bits and the lamp's halo. `set` rebuilds only when the style, the kept things or where Mallow
 * is change; `light` follows the evening (the lamp, the room's warm lift).
 */
export class HouseInterior {
  readonly group = new THREE.Group();
  private readonly mat: THREE.MeshStandardMaterial;
  private readonly glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  private readonly halo: THREE.Sprite;
  private room: THREE.Mesh | null = null;
  private glow: THREE.Mesh | null = null;
  private key = '';
  private roomId = '';
  private glowColor = new THREE.Color();
  private tokenCount = 0;
  private builds = 0;

  constructor() {
    this.group.name = 'house-interior';
    this.group.position.set(HOUSE.x, groundHeight(HOUSE.x, HOUSE.z), HOUSE.z);
    this.group.rotation.y = COTTAGE_YAW;
    this.group.scale.setScalar(COTTAGE_SCALE);
    // its own kit instance (the same shader program): only the room takes the lamp's warm lift at night
    this.mat = createKitMaterial({ batchKey: 'house-interior', emissive: '#000000', emissiveIntensity: 1 });
    // (the face fade never needs the room: the peek turns it off)
    this.mat.userData.kitFade = false;
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: '#ffd28a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    this.halo.name = 'house-interior-halo';
    this.halo.position.set(TABLE.x, LAMP_TOP - 0.03, TABLE.z);
    this.halo.scale.setScalar(0.42);
    this.halo.visible = false;
    this.group.add(this.halo);
    this.group.updateMatrixWorld(true);
  }

  /** Show this state (rebuilt only when it changed). True when it rebuilt. */
  set(s: InteriorState): boolean {
    const key = `${s.room.id}|${s.mallow === 'bed' ? 'bed' : 'made'}|${shelfKey(s.tokens)}`;
    if (key === this.key) return false;
    this.key = key;
    this.roomId = s.room.id;
    this.tokenCount = s.tokens.length;
    this.builds += 1;
    const parts = roomParts(s);
    const roomGeo = mergeKit([...parts.surf, ...parts.ink]);
    const glowGeo = parts.glow.length ? mergeKit([...parts.glow]) : null;
    for (const g of [...parts.surf, ...parts.ink, ...parts.glow]) g.dispose();
    this.clearMeshes();
    const room = new THREE.Mesh(roomGeo, this.mat);
    room.name = 'house-room';
    room.castShadow = false;
    room.receiveShadow = true;
    this.room = room;
    this.group.add(room);
    if (glowGeo) {
      // (unlit: only the surfaces, the ink shells are the room's)
      const glow = new THREE.Mesh(glowGeo, this.glowMat);
      glow.name = 'house-room-glow';
      this.glow = glow;
      this.group.add(glow);
    }
    this.glowColor.set(s.room.look.glow);
    (this.halo.material as THREE.SpriteMaterial).color.set(s.room.look.glow);
    this.group.updateMatrixWorld(true);
    return true;
  }

  /** The evening's light: `night` 0 by day … 1 at night (the lamp brightens, the room warms, the halo shows). */
  light(night: number): void {
    const k = THREE.MathUtils.smoothstep(night, 0.2, 0.75);
    this.mat.emissive.copy(this.glowColor).multiplyScalar(0.14 * k);
    this.glowMat.color.setScalar(0.88 + 0.32 * k);
    const o = 0.55 * k;
    this.halo.visible = o > 0.01;
    (this.halo.material as THREE.SpriteMaterial).opacity = o;
  }

  /** Where a kept thing stands (world), for its card's button. */
  tokenWorld(t: ShelfToken, out: THREE.Vector3): THREE.Vector3 {
    const p = tokenPlace(t.kind, t.slot);
    return out.set(p.x, t.kind === 'keepsake' ? SHELF.y + SHELF.board / 2 + 0.035 : p.y, p.z).applyMatrix4(this.group.matrixWorld);
  }

  info() {
    return {
      room: this.roomId,
      tokens: this.tokenCount,
      triangles: triangles(this.room?.geometry) + triangles(this.glow?.geometry),
      draws: (this.room ? 1 : 0) + (this.glow ? 1 : 0) + (this.halo.visible ? 1 : 0),
      builds: this.builds,
    };
  }

  private clearMeshes(): void {
    for (const m of [this.room, this.glow]) {
      if (!m) continue;
      this.group.remove(m);
      m.geometry.dispose();
    }
    this.room = null;
    this.glow = null;
  }

  dispose(): void {
    this.clearMeshes();
    this.group.removeFromParent();
    this.mat.dispose();
    this.glowMat.dispose();
    (this.halo.material as THREE.SpriteMaterial).dispose();
    this.key = '';
  }
}
