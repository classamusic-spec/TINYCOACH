/**
 * PetRig — the procedural, fully animated 3D companion.
 *
 * Hierarchy:  root → yaw → hop → squash(pivot at feet) → body(tilt) → {mesh, face, head attachments, arms}
 * Animation = base state (idle / sleep / focus) + one-shot action clip
 * (happy, celebrate, tap, water, sunlight, play, comfort, curious, excited,
 * wave, yawn, wake) + blink + look-at + spring-driven secondary motion on
 * every leaf/ear/flower/crystal. Evolution uses `setCharge`/`flash`.
 */
import * as THREE from 'three';
import type { PetAction } from '@/game/core/events';
import {
  createOutline,
  createSticker,
  createToonGloss,
  type OutlineMaterial,
  type ToonGlossMaterial,
  type ToonGlossOptions,
} from './materials';
import {
  arcGeometry,
  crystalGeometry,
  flowerGeometry,
  haloGeometry,
  hullGeometry,
  latheBody,
  leafGeometry,
  openMouthGeometry,
  placeOnSurface,
  radialTexture,
  sphereBody,
  type BodyShape,
  type LeafOptions,
} from './geometry';
import { createSparkleField, type SparkleField } from './sparkles';
import { buildHat } from './hats';

export type BaseState = 'idle' | 'sleep' | 'focus';
export type EyeState = 'open' | 'happy' | 'closed' | 'wide' | 'half';
export type MouthState = 'smile' | 'open' | 'o' | 'small' | 'grin';

interface Pose {
  hop: number;
  sx: number;
  sy: number;
  tiltX: number;
  tiltZ: number;
  yaw: number;
  offsetX: number;
  armL: number;
  armR: number;
  armFwd: number;
  perk: number;
  eyes: EyeState;
  mouth: MouthState;
  mouthScale: number;
  blush: number;
  lookX: number;
  lookY: number;
  glow: number;
  float: number;
}

interface Appendage {
  pivot: THREE.Group;
  rest: THREE.Euler;
  x: number;
  vx: number;
  z: number;
  vz: number;
  stiffness: number;
  damping: number;
  floppiness: number;
  perkScale: number;
  phase: number;
}

interface ActionDef {
  duration: number;
  apply: (k: number, s: number, p: Pose) => void;
  events?: [number, string][];
}

export type RigEventHandler = (name: string, rig: PetRig) => void;

const TAU = Math.PI * 2;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const seg = (k: number, a: number, b: number) => clamp01((k - a) / (b - a));

/** One hop: crouch → stretch/air → land squash. Returns hop height + vertical scale. */
function hop(hk: number, height: number): { y: number; sy: number; air: number } {
  if (hk <= 0 || hk >= 1) return { y: 0, sy: 1, air: 0 };
  if (hk < 0.2) return { y: 0, sy: 1 - 0.16 * Math.sin((hk / 0.2) * (Math.PI / 2)), air: 0 };
  if (hk < 0.8) {
    const f = (hk - 0.2) / 0.6;
    return { y: height * 4 * f * (1 - f), sy: 1 + 0.12 * (1 - 2 * f), air: Math.sin(f * Math.PI) };
  }
  const g = (hk - 0.8) / 0.2;
  return { y: 0, sy: 1 - 0.16 * Math.sin(g * Math.PI), air: 0 };
}

const ACTIONS: Record<Exclude<PetAction, 'sleep' | 'focus' | 'evolve'>, ActionDef> = {
  happy: {
    duration: 1.15,
    events: [[0.05, 'chime']],
    apply: (k, _s, p) => {
      const a = hop(seg(k, 0.02, 0.48), 0.16);
      const b = hop(seg(k, 0.5, 0.96), 0.12);
      p.hop += a.y + b.y;
      p.sy *= a.sy * b.sy;
      const air = Math.max(a.air, b.air);
      p.armL += air * 1.0;
      p.armR += air * 1.0;
      p.eyes = 'happy';
      p.mouth = 'open';
      p.blush = 1;
      p.perk += 0.3;
    },
  },
  celebrate: {
    duration: 2.1,
    events: [
      [0.0, 'cheer'],
      [0.36, 'burst'],
    ],
    apply: (k, s, p) => {
      if (k < 0.12) {
        p.sy *= 1 - 0.22 * Math.sin((k / 0.12) * (Math.PI / 2));
      } else if (k < 0.62) {
        const f = (k - 0.12) / 0.5;
        p.hop += 0.55 * 4 * f * (1 - f);
        p.sy *= 1 + 0.16 * (1 - 2 * f);
        p.yaw += TAU * easeInOut(f);
        p.armL += 1.6;
        p.armR += 1.6;
      } else if (k < 0.74) {
        p.sy *= 1 - 0.2 * Math.sin(((k - 0.62) / 0.12) * Math.PI);
      } else {
        const g = (k - 0.74) / 0.26;
        p.tiltZ += 0.14 * Math.sin(s * 18) * (1 - g);
        p.armL += 1.2 + 0.5 * Math.sin(s * 20);
        p.armR += 1.2 - 0.5 * Math.sin(s * 20);
      }
      p.eyes = 'happy';
      p.mouth = 'grin';
      p.blush = 1;
      p.perk += 0.6;
      p.glow += 0.25 * Math.sin(Math.PI * k);
    },
  },
  tap: {
    duration: 0.75,
    events: [[0.0, 'giggle']],
    apply: (k, s, p) => {
      const d = Math.pow(1 - k, 2);
      p.sy *= 1 - 0.2 * Math.sin(k * Math.PI * 3) * d;
      p.tiltZ += 0.16 * Math.sin(s * 26) * d;
      p.eyes = 'happy';
      p.mouth = 'open';
      p.mouthScale = 0.8;
      p.blush = 1;
      p.armL += 0.6 * d;
      p.armR += 0.6 * d;
    },
  },
  water: {
    duration: 2.6,
    events: [
      [0.08, 'water'],
      [0.74, 'shake'],
    ],
    apply: (k, s, p) => {
      const look = easeInOut(seg(k, 0, 0.2)) * (1 - easeInOut(seg(k, 0.7, 0.8)));
      p.tiltX -= 0.28 * look;
      p.eyes = k < 0.72 ? 'closed' : 'happy';
      p.mouth = k < 0.72 ? 'o' : 'open';
      p.mouthScale = 0.75;
      p.blush = 0.9;
      p.perk += 0.9 * look;
      if (k > 0.25 && k < 0.7) p.tiltZ += 0.035 * Math.sin(s * 55);
      if (k >= 0.72 && k < 0.86) {
        const w = (k - 0.72) / 0.14;
        p.yaw += 0.35 * Math.sin(s * 42) * (1 - w);
      }
      const h = hop(seg(k, 0.84, 1), 0.12);
      p.hop += h.y;
      p.sy *= h.sy;
    },
  },
  sunlight: {
    duration: 2.8,
    events: [[0.05, 'sun']],
    apply: (k, s, p) => {
      const lean = easeInOut(seg(k, 0, 0.22)) * (1 - easeInOut(seg(k, 0.82, 1)));
      p.tiltX -= 0.22 * lean;
      p.armL += 1.25 * lean;
      p.armR += 1.25 * lean;
      p.eyes = 'closed';
      p.mouth = 'smile';
      p.blush = 1;
      p.glow += 0.22 * lean;
      p.perk += 1.0 * lean;
      p.tiltZ += 0.06 * Math.sin(s * 2.2) * lean;
    },
  },
  play: {
    duration: 2.4,
    events: [
      [0.0, 'giggle'],
      [0.02, 'ball'],
    ],
    apply: (k, s, p) => {
      for (let i = 0; i < 4; i += 1) {
        const h = hop(seg(k, i * 0.24, i * 0.24 + 0.22), 0.13);
        p.hop += h.y;
        p.sy *= h.sy;
      }
      p.offsetX += 0.22 * Math.sin(k * TAU * 2) * Math.sin(Math.PI * k);
      p.tiltZ -= 0.12 * Math.cos(k * TAU * 2) * Math.sin(Math.PI * k);
      p.armL += 0.9 + 0.5 * Math.sin(s * 16);
      p.armR += 0.9 - 0.5 * Math.sin(s * 16);
      p.eyes = 'happy';
      p.mouth = 'grin';
      p.blush = 1;
      p.perk += 0.4;
    },
  },
  comfort: {
    duration: 3.2,
    events: [[0.18, 'hearts']],
    apply: (k, s, p) => {
      const hug = easeInOut(seg(k, 0, 0.18)) * (1 - easeInOut(seg(k, 0.85, 1)));
      p.armFwd += 1.15 * hug;
      p.armL -= 0.35 * hug;
      p.armR -= 0.35 * hug;
      p.tiltZ += 0.09 * Math.sin(s * 2.1) * hug;
      p.sy *= 1 - 0.03 * hug;
      p.eyes = 'closed';
      p.mouth = 'smile';
      p.blush = 0.9;
      p.perk -= 0.15 * hug;
    },
  },
  curious: {
    duration: 1.9,
    apply: (k, _s, p) => {
      const t = easeInOut(seg(k, 0, 0.18)) * (1 - easeInOut(seg(k, 0.82, 1)));
      p.tiltZ += 0.22 * t;
      p.lookX += (k < 0.5 ? 0.9 : -0.9) * t;
      p.lookY += 0.3 * t;
      p.eyes = 'wide';
      p.mouth = 'o';
      p.mouthScale = 0.7;
      p.perk += 0.5 * t;
    },
  },
  excited: {
    duration: 1.5,
    events: [[0.0, 'cheer']],
    apply: (k, s, p) => {
      for (let i = 0; i < 3; i += 1) {
        const h = hop(seg(k, i * 0.32, i * 0.32 + 0.3), 0.1);
        p.hop += h.y;
        p.sy *= h.sy;
      }
      p.armL += 1.3 + 0.45 * Math.sin(s * 22);
      p.armR += 1.3 + 0.45 * Math.sin(s * 22 + Math.PI);
      p.eyes = k % 0.5 < 0.25 ? 'wide' : 'happy';
      p.mouth = 'grin';
      p.blush = 1;
      p.perk += 0.6;
    },
  },
  wave: {
    duration: 1.8,
    apply: (k, s, p) => {
      const up = easeInOut(seg(k, 0, 0.15)) * (1 - easeInOut(seg(k, 0.85, 1)));
      p.armR += (1.9 + 0.35 * Math.sin(s * 14)) * up;
      p.tiltZ -= 0.06 * up;
      p.eyes = k > 0.3 ? 'happy' : 'open';
      p.mouth = 'open';
      p.mouthScale = 0.8;
      p.blush = 0.8;
    },
  },
  yawn: {
    duration: 2.0,
    events: [[0.1, 'yawn']],
    apply: (k, _s, p) => {
      const st = Math.sin(Math.PI * seg(k, 0.05, 0.8));
      p.sy *= 1 + 0.12 * st;
      p.armL += 1.5 * st;
      p.armR += 1.5 * st;
      p.eyes = 'closed';
      p.mouth = 'o';
      p.mouthScale = 0.6 + 0.9 * st;
      p.perk -= 0.2 * st;
    },
  },
  wake: {
    duration: 1.7,
    events: [[0.25, 'wake']],
    apply: (k, s, p) => {
      p.eyes = k < 0.25 ? 'half' : k < 0.32 ? 'closed' : 'open';
      const st = Math.sin(Math.PI * seg(k, 0.3, 0.75));
      p.sy *= 1 + 0.1 * st;
      p.armL += 1.4 * st;
      p.armR += 1.4 * st;
      if (k > 0.75) p.tiltZ += 0.08 * Math.sin(s * 30) * (1 - k);
      p.mouth = k > 0.7 ? 'open' : 'o';
      p.mouthScale = 0.8;
      p.perk += 0.6 * st;
    },
  },
};

export const ACTION_NAMES = Object.keys(ACTIONS) as (keyof typeof ACTIONS)[];

interface FaceSpec {
  y: number;
  eyeX: number;
  eyeW: number;
  eyeH: number;
  eyeColor: string;
  eyeGlow?: boolean;
  /** Optional dark iris inside a light eye (Starbloom's starlit eyes). */
  iris?: string;
  highlight: boolean;
  mouthY: number;
  mouthW: number;
  mouthColor: string;
  blushX: number;
  blushY: number;
  blushW: number;
  blushColor: string;
  blushBase: number;
  arcTube: number;
}

/** Contact shadow texture is shared across rigs. */
let shadowTex: THREE.CanvasTexture | null = null;

export class PetRig {
  readonly root = new THREE.Group();
  readonly yawGroup = new THREE.Group();
  readonly hopGroup = new THREE.Group();
  readonly squashGroup = new THREE.Group();
  readonly bodyGroup = new THREE.Group();
  readonly faceGroup = new THREE.Group();
  readonly headGroup = new THREE.Group();
  readonly shadow: THREE.Mesh;
  stage: number;
  body!: BodyShape;
  height = 1;
  headTop = new THREE.Vector3(0, 1, 0);
  onEvent: RigEventHandler | null = null;

  private appendages: Appendage[] = [];
  private armL: THREE.Group | null = null;
  private armR: THREE.Group | null = null;
  private armRest = 0.55;
  private eyesBy: Record<EyeState, THREE.Object3D[]> = { open: [], happy: [], closed: [], wide: [], half: [] };
  private openEyeMeshes: THREE.Object3D[] = [];
  private mouthBy: Record<MouthState, THREE.Object3D | null> = { smile: null, open: null, o: null, small: null, grin: null };
  private blushMeshes: THREE.Mesh[] = [];
  private blushBase = 0.75;
  private toonMats: ToonGlossMaterial[] = [];
  private outlineMats: OutlineMaterial[] = [];
  private stickerMats: THREE.Material[] = [];
  private geos: THREE.BufferGeometry[] = [];
  private sparkles: SparkleField | null = null;
  private halo: THREE.Object3D | null = null;
  private hat: THREE.Object3D | null = null;
  private hatId: string | null = null;

  private base: BaseState = 'idle';
  private action: { def: ActionDef; name: string; start: number; fired: Set<string> } | null = null;
  private time = 0;
  private nextBlink = 2;
  private blinkT = -1;
  private nextIdle = 6;
  private nextZ = 1.5;
  private look = new THREE.Vector2();
  private lookTarget = new THREE.Vector2();
  private prev = { hop: 0, vHop: 0, tilt: 0, vTilt: 0, yaw: 0, vYaw: 0 };
  private charge = 0;
  private flashV = 0;
  private reducedMotion = false;

  constructor(stage: number) {
    this.stage = stage;
    if (!shadowTex) shadowTex = radialTexture('rgba(30,50,35,0.55)', 'rgba(30,50,35,0)');
    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false }),
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.006;
    this.shadow.renderOrder = 1;
    this.root.add(this.shadow);
    this.root.add(this.yawGroup);
    this.yawGroup.add(this.hopGroup);
    this.hopGroup.add(this.squashGroup);
    this.squashGroup.add(this.bodyGroup);
    this.build(stage);
  }

  // ---------------------------------------------------------------- build
  build(stage: number): void {
    this.clear();
    this.stage = stage;
    switch (stage) {
      case 0:
        this.buildSeed();
        break;
      case 1:
        this.buildSprout();
        break;
      case 2:
        this.buildBlossom();
        break;
      case 3:
        this.buildStarbloom();
        break;
      default:
        this.buildPrism();
    }
    const s = 0.62 + this.height * 0.5;
    this.shadow.scale.set(s, s * 0.82, 1);
    if (this.hatId) this.setHat(this.hatId);
  }

  private clear() {
    for (const g of this.geos) g.dispose();
    for (const m of [...this.toonMats, ...this.outlineMats, ...this.stickerMats]) m.dispose();
    this.sparkles?.dispose();
    this.sparkles = null;
    this.geos = [];
    this.toonMats = [];
    this.outlineMats = [];
    this.stickerMats = [];
    this.appendages = [];
    this.armL = this.armR = null;
    this.eyesBy = { open: [], happy: [], closed: [], wide: [], half: [] };
    this.openEyeMeshes = [];
    this.mouthBy = { smile: null, open: null, o: null, small: null, grin: null };
    this.blushMeshes = [];
    this.halo = null;
    this.hat = null;
    this.bodyGroup.clear();
    this.faceGroup.clear();
    this.headGroup.clear();
    this.faceGroup.position.set(0, 0, 0);
    this.headGroup.position.set(0, 0, 0);
    this.bodyGroup.add(this.faceGroup, this.headGroup);
  }

  private geo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  private toon(o: ToonGlossOptions): ToonGlossMaterial {
    const m = createToonGloss(o);
    this.toonMats.push(m);
    return m;
  }

  private ink(color: string, thickness: number): OutlineMaterial {
    const m = createOutline(color, thickness);
    this.outlineMats.push(m);
    return m;
  }

  private sticker(color: string, opacity = 1): THREE.MeshBasicMaterial {
    const m = createSticker(color, opacity);
    this.stickerMats.push(m);
    return m;
  }

  /** Mesh + one or two ink hulls (inner + outer). */
  private part(
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    outlines: [string, number][] = [],
    name = 'part',
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(this.geo(geometry), material);
    mesh.name = name;
    parent.add(mesh);
    if (outlines.length) {
      const hull = this.geo(hullGeometry(geometry));
      for (const [color, t] of outlines) {
        const h = new THREE.Mesh(hull, this.ink(color, t));
        h.name = `${name}-ink`;
        mesh.add(h);
      }
    }
    return mesh;
  }

  private addAppendage(
    parent: THREE.Object3D,
    position: [number, number, number],
    rest: [number, number, number],
    opts: Partial<Pick<Appendage, 'stiffness' | 'damping' | 'floppiness' | 'perkScale'>> = {},
  ): THREE.Group {
    const pivot = new THREE.Group();
    pivot.position.set(...position);
    pivot.rotation.set(...rest);
    parent.add(pivot);
    this.appendages.push({
      pivot,
      rest: new THREE.Euler(...rest),
      x: 0,
      vx: 0,
      z: 0,
      vz: 0,
      stiffness: opts.stiffness ?? 140,
      damping: opts.damping ?? 9,
      floppiness: opts.floppiness ?? 1,
      perkScale: opts.perkScale ?? 0.25,
      phase: Math.random() * TAU,
    });
    return pivot;
  }

  private leaf(
    parent: THREE.Object3D,
    o: LeafOptions,
    colors: { top: string; bottom: string; inner: string; vein: string; shade?: string; rim?: string; emissive?: string },
    outlines: [string, number][],
  ): THREE.Mesh {
    const mat = this.toon({
      top: colors.top,
      bottom: colors.bottom,
      yMin: 0,
      yMax: o.length,
      bandColor: colors.inner,
      veinColor: colors.vein,
      shade: colors.shade ?? '#9fb39a',
      rim: 0.18,
      rimColor: colors.rim ?? '#f4ffd8',
      spec: 0.25,
      leaf: true,
      side: THREE.DoubleSide,
      ...(colors.emissive ? { emissive: colors.emissive } : {}),
    });
    return this.part(parent, leafGeometry(o), mat, outlines, 'leaf');
  }

  private addFace(f: FaceSpec): void {
    const body = this.body;
    const eyeMat = f.eyeGlow ? this.sticker(f.eyeColor) : this.sticker(f.eyeColor);
    const hiMat = this.sticker('#ffffff');
    const arcMat = this.sticker(f.eyeColor);
    const eyeGeo = this.geo(new THREE.SphereGeometry(1, 28, 18));
    const hiGeo = this.geo(new THREE.SphereGeometry(1, 12, 8));
    for (const side of [-1, 1]) {
      const anchor = new THREE.Group();
      placeOnSurface(anchor, body, side * f.eyeX, f.y, 0.0);
      this.faceGroup.add(anchor);
      // open eye: glossy dark ellipsoid + two highlights
      const open = new THREE.Group();
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.scale.set(f.eyeW, f.eyeH, f.eyeW * 0.45);
      open.add(eye);
      if (f.iris) {
        const iris = new THREE.Mesh(eyeGeo, this.sticker(f.iris));
        iris.scale.set(f.eyeW * 0.7, f.eyeH * 0.74, f.eyeW * 0.34);
        iris.position.set(0, -f.eyeH * 0.08, f.eyeW * 0.22);
        open.add(iris);
      }
      if (f.highlight) {
        const h1 = new THREE.Mesh(hiGeo, hiMat);
        h1.scale.setScalar(f.eyeW * 0.36);
        h1.position.set(f.eyeW * 0.32, f.eyeH * 0.34, f.eyeW * (f.iris ? 0.5 : 0.4));
        const h2 = new THREE.Mesh(hiGeo, hiMat);
        h2.scale.setScalar(f.eyeW * 0.16);
        h2.position.set(-f.eyeW * 0.3, -f.eyeH * 0.32, f.eyeW * (f.iris ? 0.48 : 0.38));
        open.add(h1, h2);
      }
      anchor.add(open);
      this.eyesBy.open.push(open);
      this.eyesBy.wide.push(open);
      this.eyesBy.half.push(open);
      this.openEyeMeshes.push(open);
      // happy eyes ∩
      const happy = new THREE.Mesh(this.geo(arcGeometry(f.eyeW * 0.95, f.arcTube)), arcMat);
      happy.position.y = -f.eyeH * 0.25;
      anchor.add(happy);
      this.eyesBy.happy.push(happy);
      // closed eyes ∪
      const closed = new THREE.Mesh(this.geo(arcGeometry(f.eyeW * 0.95, f.arcTube)), arcMat);
      closed.rotation.z = Math.PI;
      closed.position.y = f.eyeH * 0.1;
      anchor.add(closed);
      this.eyesBy.closed.push(closed);
    }
    // blush
    const blushGeo = this.geo(new THREE.CircleGeometry(1, 28));
    const blushMat = this.sticker(f.blushColor, 0.75);
    for (const side of [-1, 1]) {
      const b = new THREE.Mesh(blushGeo, blushMat);
      placeOnSurface(b, body, side * f.blushX, f.blushY, 0.006);
      b.scale.set(f.blushW, f.blushW * 0.58, 1);
      this.faceGroup.add(b);
      this.blushMeshes.push(b);
    }
    this.blushBase = f.blushBase;
    // mouths
    const mouthAnchor = new THREE.Group();
    placeOnSurface(mouthAnchor, body, 0, f.mouthY, 0.004);
    this.faceGroup.add(mouthAnchor);
    const mouthMat = this.sticker(f.mouthColor);
    const smile = new THREE.Mesh(this.geo(arcGeometry(f.mouthW, f.arcTube * 0.9)), mouthMat);
    smile.rotation.z = Math.PI;
    smile.position.y = f.mouthW * 0.55;
    mouthAnchor.add(smile);
    this.mouthBy.smile = smile;
    const small = smile.clone();
    small.scale.setScalar(0.6);
    small.position.y = f.mouthW * 0.35;
    mouthAnchor.add(small);
    this.mouthBy.small = small;
    const openG = new THREE.Group();
    const openM = new THREE.Mesh(this.geo(openMouthGeometry(f.mouthW * 1.05, f.mouthW * 1.0)), this.sticker('#7a2f3a'));
    const tongue = new THREE.Mesh(this.geo(new THREE.CircleGeometry(1, 20)), this.sticker('#f48a9a'));
    tongue.scale.set(f.mouthW * 0.5, f.mouthW * 0.26, 1);
    tongue.position.set(0, -f.mouthW * 0.66, 0.002);
    openM.renderOrder = 3;
    tongue.renderOrder = 4;
    openG.add(openM, tongue);
    openG.position.y = f.mouthW * 0.25;
    mouthAnchor.add(openG);
    this.mouthBy.open = openG;
    const grin = openG.clone();
    grin.scale.set(1.3, 1.25, 1);
    mouthAnchor.add(grin);
    this.mouthBy.grin = grin;
    const o = new THREE.Mesh(this.geo(new THREE.CircleGeometry(1, 24)), this.sticker('#7a2f3a'));
    o.scale.set(f.mouthW * 0.42, f.mouthW * 0.5, 1);
    // Wrap so animated mouth scaling multiplies the base size instead of replacing it.
    const oG = new THREE.Group();
    oG.add(o);
    mouthAnchor.add(oG);
    this.mouthBy.o = oG;
  }

  private addArms(y: number, angle: number, radius: number, length: number, color: ToonGlossOptions, ink: [string, number][]) {
    const geo = new THREE.CapsuleGeometry(radius, length, 6, 16);
    geo.translate(0, -length / 2, 0);
    const mat = this.toon({ ...color, yMin: -length - radius, yMax: radius });
    for (const side of [-1, 1] as const) {
      const r = this.body.radiusAt(y) * 0.93;
      const pivot = new THREE.Group();
      pivot.position.set(side * Math.sin(angle) * r, y, Math.cos(angle) * r);
      this.bodyGroup.add(pivot);
      this.part(pivot, side === -1 ? geo : geo.clone(), mat, ink, side === -1 ? 'armL' : 'armR');
      if (side === -1) this.armL = pivot;
      else this.armR = pivot;
    }
  }

  private addLegs(x: number, size: [number, number, number], z: number, color: ToonGlossOptions, ink: [string, number][]) {
    const mat = this.toon({ ...color, yMin: -size[1], yMax: size[1] });
    for (const side of [-1, 1]) {
      const g = new THREE.SphereGeometry(1, 24, 16);
      g.scale(...size);
      const leg = this.part(this.bodyGroup, g, mat, ink, 'leg');
      leg.position.set(side * x, size[1] * 0.92, z);
    }
  }

  // ---------------------------------------------------------------- stages
  private buildSeed() {
    this.body = latheBody([
      [0, 0],
      [0.2, 0.012],
      [0.3, 0.08],
      [0.355, 0.22],
      [0.35, 0.38],
      [0.315, 0.54],
      [0.25, 0.68],
      [0.15, 0.78],
      [0, 0.82],
    ]);
    this.height = 0.95;
    const mat = this.toon({
      top: '#f3fbdf',
      bottom: '#d3ecb0',
      yMax: 0.82,
      shade: '#b7c9a8',
      rim: 0.35,
      rimColor: '#fffbe6',
      bandColor: '#9ccf72',
      band: 0.35,
      gloss: 1,
      glossPos: [-0.38, 0.5],
      glossSize: [0.17, 0.09],
      pattern: 3,
    });
    this.part(this.bodyGroup, this.body.geometry, mat, [['#2f5e2a', 0.022]], 'body');
    // tiny curled sprout on top
    const stem = new THREE.CapsuleGeometry(0.022, 0.07, 4, 10);
    stem.translate(0, 0.05, 0);
    const stemMat = this.toon({ top: '#9fd47a', bottom: '#6fae44', yMax: 0.1, shade: '#8fa889' });
    const top = new THREE.Group();
    top.position.set(0, 0.8, 0);
    this.headGroup.add(top);
    this.part(top, stem, stemMat, [['#2f5e2a', 0.016]], 'stem');
    const lp = this.addAppendage(top, [0.01, 0.09, 0], [0.1, 0, -0.9], { stiffness: 120, floppiness: 1.4 });
    this.leaf(
      lp,
      { length: 0.17, width: 0.075, cup: 0.4, curl: 0.12 },
      { top: '#b4e07c', bottom: '#8cc657', inner: '#6fae44', vein: '#4e8a33' },
      [['#2f5e2a', 0.014]],
    );
    this.addFace({
      y: 0.36,
      eyeX: 0.11,
      eyeW: 0.036,
      eyeH: 0.044,
      eyeColor: '#1e2b1c',
      highlight: true,
      mouthY: 0.29,
      mouthW: 0.026,
      mouthColor: '#1e2b1c',
      blushX: 0.2,
      blushY: 0.3,
      blushW: 0.045,
      blushColor: '#f4a0a0',
      blushBase: 0.9,
      arcTube: 0.0085,
    });
    this.headTop.set(0, 0.95, 0);
  }

  private buildSprout() {
    const R = 0.5;
    this.body = sphereBody(R, 0.97);
    this.height = 0.97 + 0.32;
    const mat = this.toon({
      top: '#e9f8c2',
      bottom: '#c9e993',
      yMax: 0.97,
      shade: '#a6c38f',
      rim: 0.3,
      rimColor: '#f6ffdc',
      bandColor: '#a5d36a',
      band: 0.75,
      spec: 0.4,
      gloss: 1,
      glossPos: [-0.42, 0.5],
      glossSize: [0.2, 0.105],
      glossAngle: 0.62,
    });
    this.part(this.bodyGroup, this.body.geometry, mat, [['#2f5e2a', 0.026]], 'body');
    const top = new THREE.Group();
    top.position.set(0, 0.94, -0.02);
    this.headGroup.add(top);
    const stem = new THREE.CapsuleGeometry(0.03, 0.05, 4, 10);
    stem.translate(0, 0.03, 0);
    this.part(top, stem, this.toon({ top: '#9fd47a', bottom: '#79b84f', yMax: 0.08, shade: '#8fa889' }), [['#2f5e2a', 0.016]], 'stem');
    const leafColors = { top: '#b6e27c', bottom: '#93cb5c', inner: '#6fb046', vein: '#4a8a33' };
    for (const side of [-1, 1]) {
      const p = this.addAppendage(top, [side * 0.02, 0.06, 0], [-0.12, side * 0.2, -side * 0.86], {
        stiffness: 150,
        floppiness: 1.2,
      });
      this.leaf(p, { length: 0.38, width: 0.135, cup: 0.45, curl: 0.06, taper: 0.4 }, leafColors, [['#2f5e2a', 0.018]]);
    }
    this.addFace({
      y: 0.47,
      eyeX: 0.155,
      eyeW: 0.054,
      eyeH: 0.064,
      eyeColor: '#1d2a1b',
      highlight: true,
      mouthY: 0.375,
      mouthW: 0.04,
      mouthColor: '#1d2a1b',
      blushX: 0.285,
      blushY: 0.395,
      blushW: 0.062,
      blushColor: '#f59a9a',
      blushBase: 0.85,
      arcTube: 0.012,
    });
    this.sparkles = createSparkleField({ count: 10, color: '#f4ffd0', radius: 0.62, height: [0.6, 1.2], size: 0.05 });
    this.bodyGroup.add(this.sparkles.points);
    this.headTop.set(0, 0.98, 0);
  }

  /**
   * Chibi body for the evolved forms (owner refs 2–4): a big round head, a
   * soft neck pinch, a smaller belly, and two stubby feet with a gap.
   */
  private chibiBody(scale = 1): BodyShape {
    const P: [number, number][] = [
      [0, 0],
      [0.14, 0.012],
      [0.25, 0.06],
      [0.315, 0.15],
      [0.33, 0.26],
      [0.33, 0.34],
      [0.345, 0.41],
      [0.385, 0.48],
      [0.445, 0.56],
      [0.52, 0.68],
      [0.548, 0.8],
      [0.532, 0.93],
      [0.465, 1.05],
      [0.335, 1.15],
      [0.17, 1.21],
      [0, 1.23],
    ];
    return latheBody(P.map(([r, y]) => [r * scale, y * scale]));
  }

  private chibiLimbs(color: ToonGlossOptions, ink: [string, number][]) {
    this.addArms(0.3, 1.36, 0.072, 0.1, color, ink);
    this.addLegs(0.165, [0.14, 0.12, 0.15], 0.08, color, ink);
  }

  private buildBlossom() {
    this.body = this.chibiBody();
    this.height = 1.23 + 0.5;
    const lemon = { top: '#fff07a', bottom: '#ffd640' };
    const bodyMat = this.toon({
      ...lemon,
      yMax: 1.23,
      shade: '#f8dc96',
      rim: 0.45,
      rimColor: '#fff8c8',
      spec: 0.35,
      gloss: 0.85,
      glossPos: [-0.42, 0.52],
      glossSize: [0.17, 0.09],
      emissive: '#231a00',
    });
    const ink: [string, number][] = [['#c98a0c', 0.024]];
    this.part(this.bodyGroup, this.body.geometry, bodyMat, ink, 'body');
    this.chibiLimbs({ top: '#ffec70', bottom: '#ffd640', shade: '#f8dc96', rim: 0.3, rimColor: '#fff8c8' }, ink);
    // long leaf ears
    for (const side of [-1, 1]) {
      const p = this.addAppendage(this.headGroup, [side * 0.24, 1.08, -0.04], [-0.08, side * 0.1, -side * 0.64], {
        stiffness: 90,
        damping: 7,
        floppiness: 1.6,
        perkScale: 0.35,
      });
      this.leaf(
        p,
        { length: 0.66, width: 0.18, cup: 0.3, curl: -0.08, taper: 0.55 },
        { top: '#fff27e', bottom: '#ffdb48', inner: '#f8c436', vein: '#c98a0c', shade: '#f8dc96', rim: '#fff8c8' },
        ink,
      );
    }
    // flower crown — flat five-petal blooms like the reference
    const flowers: [string, string, string, number, [number, number, number], [number, number, number]][] = [
      ['#f48aa0', '#ffd84a', '#c8566e', 0.21, [-0.23, 1.31, -0.05], [-0.2, 0, 0.42]],
      ['#a983e0', '#ffd84a', '#6b49a8', 0.22, [0, 1.43, -0.09], [-0.25, 0, 0]],
      ['#7fd6f2', '#ffd84a', '#2e9cc8', 0.21, [0.23, 1.31, -0.05], [-0.2, 0, -0.42]],
      ['#fff6dc', '#ffd23a', '#c9a24a', 0.23, [0, 1.27, 0.15], [-0.36, 0, 0]],
    ];
    for (const [petal, center, inkColor, r, pos, rot] of flowers) {
      const p = this.addAppendage(this.headGroup, pos, rot, { stiffness: 170, floppiness: 0.6, perkScale: 0.15 });
      const mat = this.toon({ top: '#ffffff', yMax: 1, shade: '#d8c6d4', rim: 0.25, spec: 0.3, vertexColors: true, emissive: '#100808' });
      this.part(p, flowerGeometry(r, petal, center), mat, [[inkColor, 0.014]], 'flower');
    }
    this.addFace({
      y: 0.8,
      eyeX: 0.16,
      eyeW: 0.048,
      eyeH: 0.074,
      eyeColor: '#5a3509',
      highlight: true,
      mouthY: 0.685,
      mouthW: 0.042,
      mouthColor: '#5a3509',
      blushX: 0.3,
      blushY: 0.7,
      blushW: 0.06,
      blushColor: '#ff9a7a',
      blushBase: 0.4,
      arcTube: 0.012,
    });
    this.sparkles = createSparkleField({ count: 16, color: '#fff0a0', radius: 0.85, height: [0.3, 1.7], size: 0.07 });
    this.bodyGroup.add(this.sparkles.points);
    this.headTop.set(0, 1.3, 0.02);
  }

  private buildStarbloom() {
    this.body = this.chibiBody(1.02);
    this.height = 1.25 + 0.8;
    const bodyMat = this.toon({
      top: '#2a3c96',
      bottom: '#2d8bc2',
      yMax: 1.25,
      shade: '#7d86c8',
      rim: 0.6,
      rimColor: '#8fd8ff',
      spec: 0.45,
      gloss: 0.9,
      glossPos: [-0.42, 0.52],
      glossSize: [0.16, 0.09],
      pattern: 1,
      patternStrength: 1.15,
      emissive: '#030818',
    });
    const ink: [string, number][] = [
      ['#14402f', 0.018],
      ['#d9a426', 0.05],
    ];
    this.part(this.bodyGroup, this.body.geometry, bodyMat, ink, 'body');
    this.chibiLimbs({ top: '#2c6fb0', bottom: '#2d8bc2', shade: '#7d86c8', rim: 0.5, rimColor: '#8fd8ff', pattern: 1 }, ink);
    for (const side of [-1, 1]) {
      const p = this.addAppendage(this.headGroup, [side * 0.38, 1.06, -0.02], [-0.05, side * 0.2, -side * 1.1], {
        stiffness: 120,
        floppiness: 1.2,
      });
      this.leaf(
        p,
        { length: 0.46, width: 0.19, cup: 0.35, curl: 0.05, taper: 0.45 },
        { top: '#6cc05a', bottom: '#4fa84a', inner: '#3e9440', vein: '#256b2c' },
        ink,
      );
    }
    // crystal crown — tall central spire like the reference
    const crystals: [string, string, number, [number, number, number], number][] = [
      ['#b347d6', '#f0a0f6', 0.54, [-0.2, 1.1, -0.02], 0.36],
      ['#2c5ad6', '#88bcff', 0.82, [0, 1.13, -0.04], 0],
      ['#1fb2d6', '#a6f5f8', 0.54, [0.2, 1.1, -0.02], -0.36],
    ];
    for (const [bottom, top, h, pos, rz] of crystals) {
      const p = this.addAppendage(this.headGroup, pos, [0, 0, rz], { stiffness: 240, floppiness: 0.3, perkScale: 0.06 });
      const mat = this.toon({ top, bottom, yMax: h, shade: '#8a8ad0', rim: 0.55, rimColor: '#e8fbff', spec: 0.9, flat: true, emissive: bottom });
      mat.uniforms.uEmissive.value.multiplyScalar(0.18);
      this.part(p, crystalGeometry(h, h * 0.2), mat, ink, 'crystal');
    }
    this.addFace({
      y: 0.81,
      eyeX: 0.165,
      eyeW: 0.052,
      eyeH: 0.074,
      eyeColor: '#e8fbff',
      eyeGlow: true,
      iris: '#1a2766',
      highlight: true,
      mouthY: 0.69,
      mouthW: 0.042,
      mouthColor: '#c9f0ff',
      blushX: 0.31,
      blushY: 0.71,
      blushW: 0.06,
      blushColor: '#f59ac8',
      blushBase: 0.45,
      arcTube: 0.012,
    });
    this.sparkles = createSparkleField({ count: 26, color: '#cfefff', radius: 0.95, height: [0.4, 2.0], size: 0.075 });
    this.bodyGroup.add(this.sparkles.points);
    this.headTop.set(0, 1.2, 0.24);
  }

  private buildPrism() {
    this.body = this.chibiBody(1.04);
    this.height = 1.28 + 0.95;
    const bodyMat = this.toon({
      top: '#ffde66',
      bottom: '#f6b432',
      yMax: 1.28,
      shade: '#e8b070',
      rim: 0.55,
      rimColor: '#fff1c2',
      spec: 0.5,
      gloss: 0.95,
      glossPos: [-0.42, 0.52],
      glossSize: [0.16, 0.09],
      pattern: 2,
      patternStrength: 0.9,
      emissive: '#201000',
    });
    const ink: [string, number][] = [['#7a4a1a', 0.026]];
    this.part(this.bodyGroup, this.body.geometry, bodyMat, ink, 'body');
    this.chibiLimbs({ top: '#ffd856', bottom: '#f6b432', shade: '#e8b070', rim: 0.45, rimColor: '#fff1c2' }, ink);
    for (const side of [-1, 1]) {
      const p = this.addAppendage(this.headGroup, [side * 0.4, 1.08, -0.04], [-0.05, side * 0.2, -side * 1.06], {
        stiffness: 120,
        floppiness: 1.2,
      });
      this.leaf(
        p,
        { length: 0.5, width: 0.21, cup: 0.35, curl: 0.05, taper: 0.45 },
        { top: '#6fd0b0', bottom: '#2f9a7a', inner: '#2a8a86', vein: '#1d5e58', rim: '#e8fff6', emissive: '#02100c' },
        ink,
      );
    }
    // large translucent diamond halo behind the crystals (reference 4)
    const haloMat = this.toon({
      top: '#fbffe8',
      bottom: '#e8f4cc',
      yMin: -0.6,
      yMax: 0.6,
      shade: '#eef0dc',
      rim: 1.0,
      rimColor: '#ffffff',
      spec: 0.6,
      flat: true,
      opacity: 0.55,
      transparent: true,
      depthWrite: false,
      emissive: '#3a3a28',
    });
    const halo = new THREE.Mesh(this.geo(haloGeometry(0.8)), haloMat);
    halo.position.set(0, 1.62, -0.32);
    halo.renderOrder = -1;
    this.headGroup.add(halo);
    this.halo = halo;
    const crystals: [string, string, number, [number, number, number], number][] = [
      ['#f29a2a', '#ffd982', 0.5, [-0.21, 1.11, 0.0], 0.42],
      ['#ee86ab', '#cfa8f4', 0.76, [0, 1.15, -0.02], 0],
      ['#8c9cea', '#c4e2f8', 0.52, [0.21, 1.11, 0.0], -0.42],
    ];
    for (const [bottom, top, h, pos, rz] of crystals) {
      const p = this.addAppendage(this.headGroup, pos, [0, 0, rz], { stiffness: 240, floppiness: 0.3, perkScale: 0.06 });
      const mat = this.toon({ top, bottom, yMax: h, shade: '#d0a8a0', rim: 0.6, rimColor: '#fffdf0', spec: 1, flat: true, emissive: top });
      mat.uniforms.uEmissive.value.multiplyScalar(0.12);
      this.part(p, crystalGeometry(h, h * 0.28), mat, ink, 'crystal');
    }
    this.addFace({
      y: 0.83,
      eyeX: 0.17,
      eyeW: 0.052,
      eyeH: 0.074,
      eyeColor: '#4a2a12',
      highlight: true,
      mouthY: 0.71,
      mouthW: 0.044,
      mouthColor: '#4a2a12',
      blushX: 0.32,
      blushY: 0.73,
      blushW: 0.062,
      blushColor: '#f7a1a8',
      blushBase: 0.6,
      arcTube: 0.012,
    });
    this.sparkles = createSparkleField({ count: 34, color: '#fff6d8', radius: 1.0, height: [0.3, 2.2], size: 0.08, rainbow: true });
    this.bodyGroup.add(this.sparkles.points);
    this.headTop.set(0, 1.22, 0.26);
  }

  // ---------------------------------------------------------------- accessories
  setHat(id: string | null): void {
    this.hatId = id;
    if (this.hat) {
      this.headGroup.remove(this.hat);
      this.hat.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose());
        }
      });
      this.hat = null;
    }
    if (!id || this.stage === 0) return;
    const hat = buildHat(id, this.stage);
    if (!hat) return;
    hat.position.copy(this.headTop);
    this.headGroup.add(hat);
    this.hat = hat;
  }

  // ---------------------------------------------------------------- control
  setBase(base: BaseState): void {
    this.base = base;
  }

  getBase(): BaseState {
    return this.base;
  }

  setReducedMotion(v: boolean): void {
    this.reducedMotion = v;
  }

  play(name: PetAction): boolean {
    if (name === 'sleep') {
      this.setBase('sleep');
      return true;
    }
    if (name === 'focus') {
      this.setBase('focus');
      return true;
    }
    if (name === 'wake' && this.base === 'sleep') this.base = 'idle';
    const def = ACTIONS[name as keyof typeof ACTIONS];
    if (!def) return false;
    if (this.base === 'sleep' && name !== 'wake') return false;
    this.action = { def, name, start: this.time, fired: new Set() };
    return true;
  }

  get busy(): boolean {
    return this.action !== null;
  }

  setLook(x: number, y: number): void {
    this.lookTarget.set(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y)));
  }

  /** Evolution charge 0..1 (spin, float, glow). */
  setCharge(v: number): void {
    this.charge = v;
  }

  flash(v: number): void {
    // Capped so the reveal never becomes a flat white silhouette.
    this.flashV = Math.min(0.5, v);
  }

  setCrack(v: number): void {
    for (const m of this.toonMats) m.uniforms.uCrack.value = v;
  }

  // ---------------------------------------------------------------- update
  update(dt: number): void {
    const step = Math.min(dt, 1 / 20);
    this.time += step;
    const t = this.time;
    const p: Pose = {
      hop: 0,
      sx: 1,
      sy: 1,
      tiltX: 0,
      tiltZ: 0,
      yaw: 0,
      offsetX: 0,
      armL: 0,
      armR: 0,
      armFwd: 0,
      perk: 0,
      eyes: 'open',
      mouth: 'smile',
      mouthScale: 1,
      blush: this.blushBase,
      lookX: 0,
      lookY: 0,
      glow: 0,
      float: 0,
    };
    const calm = this.reducedMotion ? 0.35 : 1;

    // Base state
    if (this.base === 'sleep') {
      p.sy *= 1 + 0.035 * Math.sin(t * 1.25) * calm;
      p.tiltZ += 0.1;
      p.tiltX += 0.05;
      p.eyes = 'closed';
      p.mouth = 'small';
      p.perk -= 0.6;
      p.blush = Math.max(p.blush, 0.6);
      if (t > this.nextZ) {
        this.nextZ = t + 2.4;
        this.onEvent?.('zzz', this);
      }
    } else if (this.base === 'focus') {
      p.float += 0.14 + 0.035 * Math.sin(t * 1.3) * calm;
      p.sy *= 1 + 0.015 * Math.sin(t * 1.3);
      p.eyes = 'closed';
      p.mouth = 'smile';
      p.armFwd += 0.5;
      p.armL -= 0.2;
      p.armR -= 0.2;
      p.glow += 0.12 + 0.08 * Math.sin(t * 1.3);
    } else {
      p.sy *= 1 + 0.022 * Math.sin(t * 2.3) * calm;
      p.tiltZ += 0.028 * Math.sin(t * 0.85) * calm;
      p.armL += 0.1 * Math.sin(t * 1.7) * calm;
      p.armR += 0.1 * Math.sin(t * 1.7 + 1.3) * calm;
    }

    // Action clip
    if (this.action) {
      const a = this.action;
      const s = t - a.start;
      const k = Math.min(1, s / a.def.duration);
      for (const [at, name] of a.def.events ?? []) {
        if (k >= at && !a.fired.has(name)) {
          a.fired.add(name);
          this.onEvent?.(name, this);
        }
      }
      a.def.apply(k, s, p);
      if (k >= 1) this.action = null;
    } else if (this.base === 'idle' && t > this.nextIdle && !this.reducedMotion) {
      this.nextIdle = t + 7 + Math.random() * 8;
      const pick = Math.random();
      if (pick < 0.35) this.lookTarget.set((Math.random() - 0.5) * 1.6, (Math.random() - 0.3) * 0.8);
      else if (pick < 0.6) this.kickAppendages(2.5);
      else if (pick < 0.8) this.play('curious');
      else this.play('happy');
    }

    // Evolution charge (spin up + float + glow)
    if (this.charge > 0) {
      p.float += 0.35 * this.charge;
      p.yaw += t * 14 * this.charge * this.charge;
      // Modest body glow: the light should come from cracks/stardust, not a white blob.
      p.glow += (this.stage === 0 ? 0.25 : 0.55) * this.charge;
      p.eyes = 'closed';
      p.mouth = 'small';
      p.perk += 0.8 * this.charge;
    }

    // Blink
    if (p.eyes === 'open' || p.eyes === 'wide' || p.eyes === 'half') {
      if (this.blinkT < 0 && t > this.nextBlink) {
        this.blinkT = 0;
        this.nextBlink = t + 2 + Math.random() * 4 + (Math.random() < 0.2 ? -1.7 : 0);
      }
    }
    let lid = 1;
    if (this.blinkT >= 0) {
      this.blinkT += step;
      const b = this.blinkT / 0.14;
      lid = b < 0.5 ? 1 - b * 1.8 : 0.1 + (b - 0.5) * 1.8;
      if (b >= 1) {
        this.blinkT = -1;
        lid = 1;
      }
    }

    // Look-at smoothing
    const lt = this.lookTarget;
    this.look.x += (lt.x + p.lookX - this.look.x) * Math.min(1, step * 6);
    this.look.y += (lt.y + p.lookY - this.look.y) * Math.min(1, step * 6);
    if (this.base !== 'idle') this.look.multiplyScalar(0.9);

    // Apply transforms
    const sx = 1 / Math.sqrt(p.sy);
    this.hopGroup.position.set(p.offsetX, p.hop + p.float, 0);
    this.squashGroup.scale.set(sx * p.sx, p.sy, sx * p.sx);
    this.bodyGroup.rotation.set(p.tiltX - this.look.y * 0.08, 0, p.tiltZ);
    this.yawGroup.rotation.y = p.yaw + this.look.x * 0.28;
    this.faceGroup.position.set(this.look.x * 0.025, this.look.y * 0.02, 0);
    this.headGroup.rotation.z = -this.look.x * 0.03;

    if (this.armL && this.armR) {
      const rest = this.armRest;
      this.armL.rotation.set(-p.armFwd, 0, -rest - p.armL + p.armFwd * 0.6);
      this.armR.rotation.set(-p.armFwd, 0, rest + p.armR - p.armFwd * 0.6);
    }

    // Expression
    const eyes = p.eyes;
    for (const key of Object.keys(this.eyesBy) as EyeState[]) {
      for (const o of this.eyesBy[key]) o.visible = false;
    }
    const show = eyes === 'wide' || eyes === 'half' ? 'open' : eyes;
    for (const o of this.eyesBy[show]) o.visible = true;
    for (const o of this.openEyeMeshes) {
      const sc = eyes === 'wide' ? 1.18 : 1;
      o.scale.set(sc, sc * (eyes === 'half' ? 0.5 : 1) * lid, sc);
    }
    for (const key of Object.keys(this.mouthBy) as MouthState[]) {
      const m = this.mouthBy[key];
      if (m) m.visible = key === p.mouth;
    }
    const m = this.mouthBy[p.mouth];
    if (m && (p.mouth === 'o' || p.mouth === 'open')) m.scale.setScalar(p.mouthScale);
    for (const b of this.blushMeshes) {
      (b.material as THREE.MeshBasicMaterial).opacity = 0.2 + 0.65 * clamp01(p.blush);
    }

    // Glow + flash
    const flash = this.flashV;
    for (const mat of this.toonMats) {
      mat.uniforms.uFlash.value = flash;
      if (!mat.userData.baseEmissive) mat.userData.baseEmissive = (mat.uniforms.uEmissive.value as THREE.Color).clone();
      const be = mat.userData.baseEmissive as THREE.Color;
      (mat.uniforms.uEmissive.value as THREE.Color).setRGB(
        be.r + p.glow * 0.22,
        be.g + p.glow * 0.19,
        be.b + p.glow * 0.12,
      );
    }
    for (const o of this.outlineMats) o.uniforms.uFlash.value = flash;

    // Secondary motion springs
    const vHop = (p.hop + p.float - this.prev.hop) / step;
    const aHop = (vHop - this.prev.vHop) / step;
    const vTilt = (p.tiltZ - this.prev.tilt) / step;
    const aTilt = (vTilt - this.prev.vTilt) / step;
    const vYaw = (p.yaw - this.prev.yaw) / step;
    this.prev.hop = p.hop + p.float;
    this.prev.vHop = vHop;
    this.prev.tilt = p.tiltZ;
    this.prev.vTilt = vTilt;
    this.prev.yaw = p.yaw;
    this.prev.vYaw = vYaw;
    for (const ap of this.appendages) {
      const wind = 0.05 * Math.sin(t * 1.6 + ap.phase) * calm;
      const targetX = -p.perk * ap.perkScale;
      const fx = -ap.stiffness * (ap.x - targetX) - ap.damping * ap.vx + aHop * 0.012 * ap.floppiness;
      const fz = -ap.stiffness * (ap.z - wind) - ap.damping * ap.vz - aTilt * 0.02 * ap.floppiness - vYaw * 0.05 * ap.floppiness;
      ap.vx += fx * step;
      ap.vz += fz * step;
      ap.x += ap.vx * step;
      ap.z += ap.vz * step;
      ap.x = Math.max(-0.9, Math.min(0.9, ap.x));
      ap.z = Math.max(-0.9, Math.min(0.9, ap.z));
      const side = Math.sign(ap.rest.z) || 1;
      ap.pivot.rotation.set(ap.rest.x + ap.x, ap.rest.y, ap.rest.z + ap.z * side);
    }

    // Halo + sparkles
    if (this.halo) {
      this.halo.rotation.y = Math.sin(t * 0.55) * 0.32;
      this.halo.rotation.z = Math.sin(t * 0.4) * 0.05;
      this.halo.position.y = 1.62 + 0.035 * Math.sin(t * 1.4);
      const pulse = 1 + 0.03 * Math.sin(t * 2.1);
      this.halo.scale.setScalar(pulse);
    }
    this.sparkles?.update(t, 0.6 + p.glow * 0.8);

    // Contact shadow follows the hop
    const lift = p.hop + p.float;
    const ss = Math.max(0.45, 1 - lift * 0.9);
    const base = 0.62 + this.height * 0.5;
    this.shadow.scale.set(base * ss, base * 0.82 * ss, 1);
    this.shadow.position.x = p.offsetX;
    (this.shadow.material as THREE.MeshBasicMaterial).opacity = Math.max(0.25, 1 - lift * 1.2);
  }

  kickAppendages(strength: number): void {
    for (const ap of this.appendages) {
      ap.vz += (Math.random() - 0.5) * strength * 4;
      ap.vx += (Math.random() - 0.5) * strength * 2;
    }
  }

  dispose(): void {
    this.setHat(null);
    this.clear();
    this.shadow.geometry.dispose();
    (this.shadow.material as THREE.Material).dispose();
  }
}
