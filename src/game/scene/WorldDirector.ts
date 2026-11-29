/**
 * WorldDirector — imperative owner of the 3D experience.
 *
 * Builds the island world + companion once, then each frame:
 *  - resolves time of day / environment → palette → lights, sky, fog, pet toon lighting
 *  - updates foliage wind, clouds, ambient life, lanterns
 *  - drives the PetRig (base state, actions, look-at) and the VFX system
 *  - runs the evolution + hatch cinematics
 *  - frames the camera per view with UI-aware lens shift
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PetRig } from '@/game/pet/PetRig';
import { PET_GLOBALS } from '@/game/pet/materials';
import { POINT_SCALE } from '@/game/pet/sparkles';
import { buildIsland, groundHeight } from '@/game/world/island';
import { buildBush, buildFlowers, buildGrass, buildMushrooms, buildTree, WORLD_TIME, WIND, type FlowerField } from '@/game/world/foliage';
import { buildBench, buildCottage, buildFence, buildGreenhouse, buildLantern, buildMailbox, buildPathStones, buildPond, buildPuddles, buildWateringCan, type Lantern } from '@/game/world/props';
import { buildAtmosphere, buildWinterDressing, CLOUD_UNIFORMS, type Atmosphere, type WinterDressing } from '@/game/world/atmosphere';
import { createSky } from '@/game/world/sky';
import { createPalette, paletteAt, type Palette } from '@/game/world/palette';
import { HOUSE, TREE_A, TREE_B } from '@/game/world/layout';
import { VfxSystem } from '@/game/vfx/VfxSystem';
import { batchStatic } from '@/game/world/batch';
import { buildRealms, type Realm } from '@/game/world/realms';
import { buildWeeklyBed, inBedFootprint, type WeeklyBed } from '@/game/world/weeklyBed';
import { buildVisitors, type VisitorLayer } from '@/game/world/visitors';
import type { Season } from '@/game/world/seasons';
import type { VisitorId } from '@/game/rules/visitors';
import type { PetAction } from '@/game/core/events';
import type { StageView } from './stageStore';

export interface DirectorInput {
  view: StageView;
  hour: number;
  environment: string;
  stage: number;
  hat: string | null;
  asleep: boolean;
  bloom: number;
  reduced: boolean;
  aspect: number;
  cinematic: null | { kind: 'evolve' | 'hatch'; from: number; to: number; startedAt: number };
  hatchProgress: number;
  band?: { top: number; bottom: number; left: number; right: number } | null;
  /** Onboarding-only framing hint (see stageStore.CameraHint). */
  cameraHint?: 'wide' | 'medium' | 'close' | null;
  /** "Week in bloom": this week's days you showed up, Monday first (world/weeklyBed.ts). */
  week?: readonly boolean[];
  /** Garden visitors on the island today, ≤ 3 (rules/visitors.ts). */
  visitors?: readonly VisitorId[];
  /** Seasonal dressing (world/seasons.ts). */
  season?: Season;
}

const NO_WEEK: readonly boolean[] = [false, false, false, false, false, false, false];
const NO_VISITORS: readonly VisitorId[] = [];
/** Snowman stands beside the cottage door (left of the bed, clear of the door → companion path). */
const SNOWMAN = { x: HOUSE.x - 0.67, z: HOUSE.z + 0.53, yaw: -0.45 };
const FROST = new THREE.Color('#3a4859');
const WINDOW_WARM = new THREE.Color('#ff9a3c');

export type DirectorEvent =
  | { type: 'rig'; name: string }
  | { type: 'cinematic-phase'; phase: 'swap' | 'reveal' }
  | { type: 'woke' };

const STAGE_SCALE = [0.95, 0.92, 0.9, 0.86, 0.84, 0.82];
/** The companion is lit like the owner's sticker art (key light from the upper left, in view space). */
const PET_STUDIO_LIGHT = new THREE.Vector3(-0.5, 0.72, 0.48).normalize();
const PET_WHITE = new THREE.Color(1, 1, 1);
const PET_AMBIENT_NEUTRAL = new THREE.Color('#eef0f6');

const MAGIC = {
  top: new THREE.Color('#1d1a46'),
  horizon: new THREE.Color('#7c5cae'),
  below: new THREE.Color('#3a2c68'),
  hemi: new THREE.Color('#9a86e0'),
  fog: new THREE.Color('#4b3c80'),
  cloud: new THREE.Color('#b8a6e8'),
};

/** Diorama framing: elevated, gently looking down so the floating island reads. */
const VIEW_SHOTS: Record<StageView, { target: [number, number, number]; offset: [number, number, number]; fov: number }> = {
  hidden: { target: [0, 0.7, 0], offset: [0, 1.7, 6.2], fov: 30 },
  home: { target: [0, 0.62, 0], offset: [0, 1.75, 6.1], fov: 30 },
  garden: { target: [0.2, 0.35, -0.3], offset: [3.4, 4.2, 9.4], fov: 32 },
  onboarding: { target: [0, 0.45, 0], offset: [0, 0.95, 4.4], fov: 30 },
  focus: { target: [0, 0.85, 0], offset: [0, 1.2, 5.2], fov: 30 },
  studio: { target: [0, 0.66, 0], offset: [0, 1.3, 5.4], fov: 30 },
};

export class WorldDirector {
  readonly root = new THREE.Group();
  readonly pet: PetRig;
  readonly vfx = new VfxSystem();
  readonly hitTarget: THREE.Mesh;
  onEvent: ((e: DirectorEvent) => void) | null = null;

  private palette: Palette = createPalette();
  private sky = createSky();
  private hemi = new THREE.HemisphereLight('#ffffff', '#88aa77', 0.9);
  private sun = new THREE.DirectionalLight('#ffffff', 1.3);
  private fill = new THREE.DirectionalLight('#cfe3ff', 0.35);
  private flowers: FlowerField;
  private atmosphere: Atmosphere;
  private lanterns: Lantern[] = [];
  private cottageWindow: THREE.MeshStandardMaterial;
  private rocks: ReturnType<typeof buildIsland>['rocks'];
  private envGroups: Record<string, THREE.Group> = {};
  /** The meadow's two trees (realms swap them for their own pieces). */
  private meadowTrees = new THREE.Group();
  private realms: Record<string, Realm> = {};
  private activeRealm: Realm | null = null;
  private glowShrooms: THREE.MeshStandardMaterial[] = [];
  batchStats = { before: 0, after: 0 };
  private cottage!: THREE.Group;
  /** "Week in bloom" bed by the cottage. */
  private bed: WeeklyBed;
  private bedSeen = false;
  /** Garden visitors (one merged mesh). */
  readonly visitors: VisitorLayer;
  /** Winter: snow caps + snowman (one mesh), snowfall lives in the atmosphere. */
  private winter: WinterDressing;
  private winterK = -1;
  private grassMat: THREE.MeshStandardMaterial;
  private groundMat: THREE.MeshStandardMaterial | null = null;
  private windowColor = new THREE.Color();
  private windowWarm = new THREE.Color();
  private can = buildWateringCan();
  private canAnim = -1;
  private sunbeam: THREE.Mesh;
  private sunbeamAnim = -1;
  private ball: THREE.Mesh;
  private ring: THREE.Mesh;
  private rays: THREE.Mesh;
  private studioStage = -1;
  private ringAnim = -1;
  private ballAnim = -1;
  private time = 0;
  private hourSmoothed = -1;
  private currentStage = -1;
  private currentHat: string | null | undefined = undefined;
  private currentEnv = '';
  private camPos = new THREE.Vector3(0, 1.6, 5.4);
  private camTarget = new THREE.Vector3(0, 0.7, 0);
  private focus = new THREE.Vector2(0.5, 0.36);
  private cine = { active: false, kind: 'evolve' as 'evolve' | 'hatch', t: 0, swapped: false, revealed: false, from: 0, to: 0, startedAt: 0 };
  private lastHatch = 0;
  private orbit = false;
  /** Studio orbit controls (set by WorldCanvas) so framing can re-aim them per evolution. */
  controls: { target: THREE.Vector3; update: () => void } | null = null;
  private tmp = new THREE.Vector3();

  constructor(private camera: THREE.PerspectiveCamera, stage: number) {
    // Sky & lights
    this.root.add(this.sky.mesh);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -4.2;
    sc.right = 4.2;
    sc.top = 4.2;
    sc.bottom = -4.2;
    sc.near = 0.5;
    sc.far = 30;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.025;
    this.sun.shadow.radius = 4;
    this.root.add(this.hemi, this.sun, this.sun.target, this.fill);

    // Island + world kit
    const island = buildIsland();
    this.rocks = island.rocks;
    this.root.add(island.group);
    // (the island-top material is reused by its static batch; winter frosts it a touch)
    this.groundMat = ((island.group.getObjectByName('islandTop') as THREE.Mesh | undefined)?.material as THREE.MeshStandardMaterial | undefined) ?? null;
    const grass = buildGrass();
    this.grassMat = grass.material as THREE.MeshStandardMaterial;
    // keep the few lawn blades at the cottage pad's edge out of the week bed's soil
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < grass.count; i += 1) {
      grass.getMatrixAt(i, m4);
      if (inBedFootprint(m4.elements[12]!, m4.elements[14]!)) grass.setMatrixAt(i, m4.makeScale(0, 0, 0));
    }
    grass.instanceMatrix.needsUpdate = true;
    this.root.add(grass);
    // "Week in bloom": the soil + edging share the island top's look, so batching folds them into its draw.
    this.bed = buildWeeklyBed();
    this.root.add(this.bed.base, this.bed.flowers);
    this.flowers = buildFlowers();
    this.root.add(this.flowers.group);
    const treeA = buildTree('puff', 4, 1.15);
    treeA.position.set(TREE_A.x, groundHeight(TREE_A.x, TREE_A.z), TREE_A.z);
    const treeB = buildTree('blossom', 9, 0.95);
    treeB.position.set(TREE_B.x, groundHeight(TREE_B.x, TREE_B.z), TREE_B.z);
    this.meadowTrees.add(treeA, treeB);
    this.meadowTrees.userData.dynamic = true; // batched separately so realms can hide it
    this.root.add(this.meadowTrees);
    const bushes: [number, number, string, string][] = [
      [-2.7, 0.6, '#5fae4e', '#ffffff'],
      [2.75, 1.25, '#64b552', '#ffd0e0'],
      [-0.9, -2.6, '#5aa84c', '#ffe27a'],
      [2.95, -0.5, '#5fae4e', '#c9b3f2'],
    ];
    bushes.forEach(([x, z, c, f], i) => {
      const b = buildBush(30 + i, c, f);
      b.position.set(x, groundHeight(x, z), z);
      // (the right-hand bush is a little smaller so it frames the week bed instead of hiding its weekend)
      b.scale.setScalar(i === 3 ? 0.86 : 0.85 + (i % 2) * 0.25);
      this.root.add(b);
    });
    const shrooms = buildMushrooms(5);
    shrooms.position.set(-1.25, groundHeight(-1.25, -1.05), -1.05);
    this.root.add(shrooms);
    this.root.add(buildPond(), buildPathStones(), buildFence());
    const cottage = buildCottage();
    this.cottageWindow = cottage.window;
    this.cottage = cottage.group;
    cottage.group.userData.dynamic = true; // batched separately so places can swap it
    this.root.add(cottage.group);
    this.root.add(buildMailbox(1.25, 1.75), buildBench(-1.05, -2.15, 0.5));
    // One lantern on the right of the path (the owner asked for the left one by the pond to go).
    for (const [x, z] of [[0.78, 2.35]] as [number, number][]) {
      const l = buildLantern(x, z);
      if (x > 0) l.group.rotation.y = Math.PI;
      this.lanterns.push(l);
      this.root.add(l.group);
    }

    // Environment-specific dressing
    const woodland = new THREE.Group();
    for (const [x, z, s] of [
      [-2.4, -0.9, 1.1],
      [2.6, 0.2, 0.9],
      [-0.2, -2.95, 1.2],
      [-2.9, 1.5, 0.8],
    ] as [number, number, number][]) {
      const p = buildTree('pine', 40 + x, s);
      p.position.set(x, groundHeight(x, z), z);
      woodland.add(p);
    }
    for (const [x, z, seed] of [
      [1.6, 0.7, 1.6],
      [-0.9, 2.2, -0.9],
      // (stood on the week bed's front edge; moved onto the right lawn, same look)
      [1.75, 0.15, 2.2],
    ] as [number, number, number][]) {
      const m = buildMushrooms(70 + seed * 10, true);
      m.position.set(x, groundHeight(x, z), z);
      m.scale.setScalar(1.6);
      m.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh && (mesh.material as THREE.MeshStandardMaterial).emissiveIntensity > 0) {
          this.glowShrooms.push(mesh.material as THREE.MeshStandardMaterial);
        }
      });
      woodland.add(m);
    }
    this.envGroups['env-woodland'] = woodland;
    const moon = new THREE.Group();
    for (const [x, z] of [
      [0.9, 0.9],
      [-1.0, 0.5],
      [1.9, 1.9],
      [-2.2, -0.4],
    ] as [number, number][]) {
      const m = buildMushrooms(90 + x * 7, true);
      m.position.set(x, groundHeight(x, z), z);
      moon.add(m);
      m.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh && (mesh.material as THREE.MeshStandardMaterial).emissiveIntensity > 0) {
          this.glowShrooms.push(mesh.material as THREE.MeshStandardMaterial);
        }
      });
    }
    this.envGroups['env-moonlight'] = moon;
    const greenhouse = new THREE.Group();
    greenhouse.add(buildGreenhouse(), buildPuddles());
    this.envGroups['env-greenhouse'] = greenhouse;
    // Evolution realms (Blossom, Starbloom, Prism): each a whole place of its own.
    const realmGlow: THREE.Material[] = [];
    for (const r of buildRealms()) {
      this.realms[r.id] = r;
      this.envGroups[r.id] = r.group;
      realmGlow.push(...r.glowMats);
    }
    for (const g of Object.values(this.envGroups)) {
      g.visible = false;
      this.root.add(g);
    }

    // Winter dressing, cut from the real crowns / pine tiers / roof before batching merges them away.
    this.root.updateMatrixWorld(true);
    const crowns: THREE.Mesh[] = [];
    this.meadowTrees.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && (m.material as THREE.MeshStandardMaterial).vertexColors) crowns.push(m);
    });
    const pineTiers: THREE.Mesh[] = [];
    woodland.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.geometry.type === 'ConeGeometry') pineTiers.push(m);
    });
    let roof: THREE.Mesh | null = null;
    this.cottage.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.geometry.type === 'ConeGeometry') roof = m;
    });
    this.winter = buildWinterDressing({ crowns, pineTiers, roof, snowman: SNOWMAN });
    this.root.add(this.winter.mesh);

    // Static batching: one draw per material look for all non-moving scenery.
    const dynamicMats = new Set<THREE.Material>([...this.lanterns.map((l) => l.pane), this.cottageWindow, ...this.glowShrooms, ...realmGlow]);
    for (const g of Object.values(this.envGroups)) g.userData.dynamic = true;
    this.batchStats = batchStatic(this.root, dynamicMats);
    for (const g of Object.values(this.envGroups)) batchStatic(g, dynamicMats);
    batchStatic(this.cottage, dynamicMats);
    batchStatic(this.meadowTrees, dynamicMats);

    this.atmosphere = buildAtmosphere(cottage.chimneyTop);
    this.root.add(this.atmosphere.group);
    this.windowColor.copy(this.cottageWindow.emissive);
    this.windowWarm.copy(this.windowColor).lerp(WINDOW_WARM, 0.6);

    // Garden visitors (today's ≤ 3, one merged mesh)
    this.visitors = buildVisitors();
    this.root.add(this.visitors.mesh);

    // Companion
    this.pet = new PetRig(stage);
    this.pet.onEvent = (name) => this.onRigEvent(name);
    this.root.add(this.pet.root);
    this.currentStage = stage;
    this.hitTarget = new THREE.Mesh(
      new THREE.SphereGeometry(0.75, 12, 10),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    this.hitTarget.position.set(0, 0.65, 0);
    this.root.add(this.hitTarget);

    // Care props / VFX
    this.can.group.scale.setScalar(1.15);
    this.root.add(this.can.group);
    const beamMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { uOpacity: { value: 0 }, uTime: WORLD_TIME },
      vertexShader: /* glsl */ `
        varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */ `
        uniform float uOpacity; uniform float uTime;
        varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){
          float edge = pow(abs(dot(normalize(vN), normalize(vV))), 3.0);
          float v = smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.45, vUv.y);
          float rays = 0.7 + 0.3 * sin(vUv.x * 46.0 + uTime * 1.6) * sin(vUv.x * 13.0 - uTime * 0.7);
          gl_FragColor = vec4(vec3(1.0, 0.84, 0.52) * 1.1, uOpacity * edge * v * rays);
          #include <colorspace_fragment>
        }`,
    });
    this.sunbeam = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.72, 6, 40, 1, true), beamMat);
    this.sunbeam.position.set(0, 3.2, -0.38);
    this.sunbeam.visible = false;
    this.root.add(this.sunbeam);
    // Sunburst light rays behind the companion during hatch/evolution charges (one merged draw)
    const rayParts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 12; i += 1) {
      const pl = new THREE.PlaneGeometry(0.16, 2.6);
      pl.translate(0, 1.3, 0);
      pl.rotateZ((i / 12) * Math.PI * 2);
      rayParts.push(pl);
    }
    this.rays = new THREE.Mesh(
      mergeGeometries(rayParts)!,
      new THREE.MeshBasicMaterial({ color: '#fff0c4', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    );
    this.rays.visible = false;
    this.rays.renderOrder = -2;
    this.root.add(this.rays);
    // Expanding shockwave ring for hatch/evolution reveals
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.86, 1, 64),
      new THREE.MeshBasicMaterial({ color: '#fff1c0', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.03;
    this.ring.visible = false;
    this.root.add(this.ring);
    // Striped play ball (care: Play)
    const ballGeo = new THREE.SphereGeometry(0.13, 28, 20);
    const bc = new Float32Array(ballGeo.getAttribute('position').count * 3);
    const bp = ballGeo.getAttribute('position');
    const stripe = [new THREE.Color('#ff8f7a'), new THREE.Color('#fff6e8'), new THREE.Color('#ffd23f'), new THREE.Color('#7fd6f2')];
    for (let i = 0; i < bp.count; i += 1) {
      const a = Math.atan2(bp.getZ(i), bp.getX(i));
      const col = stripe[(Math.floor(((a + Math.PI) / (Math.PI * 2)) * 6) % 4)]!;
      bc.set([col.r, col.g, col.b], i * 3);
    }
    ballGeo.setAttribute('color', new THREE.BufferAttribute(bc, 3));
    this.ball = new THREE.Mesh(ballGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 }));
    this.ball.castShadow = true;
    this.ball.visible = false;
    this.root.add(this.ball);
    this.root.add(this.vfx.points);

    camera.near = 0.1;
    camera.far = 200;
  }

  /** Forget the studio framing so the next studio frame re-places camera + orbit target. */
  refitStudio() {
    this.studioStage = -1;
  }

  setOrbit(v: boolean) {
    this.orbit = v;
  }

  /** Map a rig event (from an action clip) to VFX + sounds. */
  private onRigEvent(name: string) {
    const head = this.pet.root.localToWorld(this.tmp.set(0, this.pet.height * this.stageScale() * 0.85, 0)).clone();
    switch (name) {
      case 'burst':
        this.vfx.burst('sparkle', head, { count: 26, color: ['#fff6c8', '#ffe27a', '#ffffff', '#c9f0ff'], speed: 3.2, size: 0.16, life: 1.3 });
        this.vfx.burst('petal', head, { count: 12, color: ['#ffb3c7', '#fff4e0', '#ffe27a'], speed: 2.2, size: 0.12, life: 2.2 });
        break;
      case 'hearts':
        this.vfx.burst('heart', head, { count: 6, color: ['#ff8fb0', '#ffb3c7'], speed: 0.9, up: 1.2, gravity: 0.6, size: 0.16, life: 2.2, spread: 0.6 });
        break;
      case 'water':
        this.canAnim = 0;
        break;
      case 'shake':
        this.vfx.burst('drop', head, { count: 16, color: ['#9fe0ff', '#c9f0ff'], speed: 2.6, up: 0.2, size: 0.09, life: 0.9, spread: 1.6 });
        break;
      case 'sun':
        this.sunbeamAnim = 0;
        break;
      case 'ball':
        this.ballAnim = 0;
        break;
      case 'chime':
        this.vfx.burst('sparkle', head, { count: 10, color: ['#fff6c8', '#d8f5a8', '#ffffff'], speed: 1.8, size: 0.1, life: 0.9 });
        break;
      case 'zzz': {
        const p = head.clone().add(new THREE.Vector3(0.25, 0.1, 0));
        this.vfx.burst('z', p, { count: 1, color: '#e8eeff', speed: 0.35, up: 2, gravity: 0.25, size: 0.15, life: 2.6, spread: 0.4, drag: 0.5 });
        break;
      }
      default:
        break;
    }
    this.onEvent?.({ type: 'rig', name });
  }

  play(action: PetAction): void {
    if (this.pet.getBase() === 'sleep' && action !== 'wake' && action !== 'sleep') {
      this.pet.setBase('idle');
      this.pet.play('wake');
      this.onEvent?.({ type: 'woke' });
      return;
    }
    this.pet.play(action);
  }

  private stageScale() {
    return STAGE_SCALE[this.pet.stage] ?? 0.85;
  }

  /** Project the companion's head to normalized device coords (for UI anchoring / look-at). */
  petScreen(out = new THREE.Vector3()): THREE.Vector3 {
    return this.pet.root.localToWorld(out.set(0, this.pet.height * 0.55, 0)).project(this.camera);
  }

  update(dt: number, input: DirectorInput): void {
    this.time += dt;
    const t = this.time;
    WORLD_TIME.value = t;
    PET_GLOBALS.uTime.value = t;

    // ---- stage / hat changes (outside cinematics)
    if (!this.cine.active && input.stage !== this.currentStage) {
      this.pet.build(input.stage);
      this.currentStage = input.stage;
      this.currentHat = undefined;
    }
    if (input.hat !== this.currentHat) {
      this.pet.setHat(input.hat);
      this.currentHat = input.hat;
    }
    this.pet.root.scale.setScalar(this.stageScale());
    this.pet.setReducedMotion(input.reduced);
    this.vfx.reduced = input.reduced;

    // ---- environment
    if (input.environment !== this.currentEnv) {
      this.currentEnv = input.environment;
      for (const [id, g] of Object.entries(this.envGroups)) g.visible = id === input.environment;
      const realm = this.realms[input.environment] ?? null;
      this.activeRealm = realm;
      this.meadowTrees.visible = !realm;
      this.atmosphere.setIslets(!realm);
      this.sky.uniforms.uAurora.value = input.environment === 'env-starbloom' ? 1 : 0;
      this.atmosphere.setRain(input.environment === 'env-greenhouse');
      this.cottage.visible = input.environment !== 'env-greenhouse' && !realm?.hideCottage;
      this.atmosphere.setSmoke(this.cottage.visible);
      this.atmosphere.setFireflyBoost(input.environment === 'env-moonlight' || input.environment === 'env-woodland' ? 0.4 : 0);
      WIND.value = input.environment === 'env-greenhouse' ? 1.6 : 1;
      this.winter.setScene({ pines: input.environment === 'env-woodland', trees: this.meadowTrees.visible, roof: this.cottage.visible });
    }

    // ---- season: winter's light and snowfall fade in; the snow caps and the snowman are simply there
    const winterOn = input.season === 'winter';
    if (this.winterK < 0) this.winterK = winterOn ? 1 : 0;
    this.winterK = THREE.MathUtils.clamp(this.winterK + (winterOn ? dt : -dt) / 1.6, 0, 1);
    this.winter.mesh.visible = winterOn;
    // (the rainy greenhouse keeps its rain)
    this.atmosphere.setSnow(input.environment === 'env-greenhouse' ? 0 : this.winterK, input.reduced);

    // ---- time of day
    if (this.hourSmoothed < 0) this.hourSmoothed = input.hour;
    let dh = input.hour - this.hourSmoothed;
    if (dh > 12) dh -= 24;
    if (dh < -12) dh += 24;
    this.hourSmoothed = (this.hourSmoothed + dh * Math.min(1, dt * 2.5) + 24) % 24;
    const pal = paletteAt(this.hourSmoothed, input.environment, this.palette, this.winterK);
    const dim = this.cine.active ? Math.min(1, this.cine.t / 0.8) * (this.cine.revealed ? 0.4 : 1) : 0;
    this.applyPalette(pal, dim);
    this.activeRealm?.update(t, pal.night);

    // ---- sleep: `input.asleep` is the app-wide answer (tucked in, or napping through the user's bedtime
    // unless woken recently — rules/care.ts `companionAsleep`), so the scene and the UI always agree.
    const shouldSleep = !this.cine.active && input.view !== 'focus' && input.asleep && this.pet.stage > 0;
    const base = this.pet.getBase();
    if (input.view === 'focus') {
      if (base !== 'focus') this.pet.setBase('focus');
    } else if (shouldSleep && base !== 'sleep') {
      if (!this.pet.busy) this.pet.setBase('sleep');
    } else if (!shouldSleep && base !== 'idle') {
      if (base === 'sleep') this.pet.play('wake');
      this.pet.setBase('idle');
    }

    // ---- hatch progress (onboarding taps crack the seed)
    if (this.pet.stage === 0 && !this.cine.active) {
      this.pet.setCrack(Math.min(1, input.hatchProgress / 3) * 0.85);
      if (input.hatchProgress > this.lastHatch) {
        this.pet.play('tap');
        this.pet.kickAppendages(4);
        const p = this.pet.root.localToWorld(this.tmp.set(0, 0.55, 0.3)).clone();
        this.vfx.burst('sparkle', p, { count: 8, color: ['#fff6c8', '#ffe27a'], speed: 1.6, size: 0.1, life: 0.8 });
      }
    }
    this.lastHatch = input.hatchProgress;

    // ---- cinematics
    this.updateCinematic(dt, input);

    // ---- companion
    this.pet.update(dt);
    this.vfx.update(dt);
    this.hitTarget.scale.setScalar(this.stageScale() * (0.75 + this.pet.height * 0.3));
    this.hitTarget.position.y = this.pet.height * this.stageScale() * 0.42;

    // ---- world motion
    const born = this.flowers.setBloom(input.bloom);
    for (const pos of born.slice(-4)) {
      this.vfx.burst('sparkle', pos.clone().add(new THREE.Vector3(0, 0.2, 0)), { count: 7, color: ['#fff6c8', '#ffd0e0', '#ffffff'], speed: 1.3, size: 0.09, life: 0.9 });
      this.vfx.burst('petal', pos.clone().add(new THREE.Vector3(0, 0.15, 0)), { count: 3, color: ['#ffb3c7', '#fff4e0'], speed: 0.8, size: 0.07, life: 1.2 });
    }
    this.flowers.update(dt);
    // "Week in bloom": a day's flower grows in when the director first sees it (instant on first sight and
    // with reduced motion); a new week quietly returns every spot to soil.
    const sprouted = this.bed.set(input.week ?? NO_WEEK, !this.bedSeen || input.reduced);
    this.bedSeen = true;
    for (const s of sprouted) {
      this.vfx.burst('sparkle', s.position.clone().add(new THREE.Vector3(0, 0.24, 0)), { count: 9, color: [s.color, '#fff6c8', '#ffffff'], speed: 1.1, size: 0.08, life: 1.0 });
      this.vfx.burst('petal', s.position.clone().add(new THREE.Vector3(0, 0.2, 0)), { count: 3, color: [s.color, '#fff4e0'], speed: 0.7, size: 0.06, life: 1.2 });
    }
    this.bed.update(dt);
    // Garden visitors: never while the seed is still waiting to hatch.
    this.visitors.set(input.view !== 'onboarding' && this.pet.stage > 0 ? (input.visitors ?? NO_VISITORS) : NO_VISITORS);
    this.visitors.setReducedMotion(input.reduced);
    this.atmosphere.update(t, dt);
    for (const r of this.rocks) r.mesh.position.y = r.baseY + Math.sin(t * 0.6 + r.phase) * 0.12;
    this.updateCareProps(dt);

    // ---- camera
    this.updateCamera(dt, input);
  }

  private applyPalette(p: Palette, dim: number) {
    const u = this.sky.uniforms;
    u.uTop.value.copy(p.skyTop);
    u.uHorizon.value.copy(p.skyHorizon);
    u.uBelow.value.copy(p.skyBelow);
    if (dim > 0) {
      // Cinematic "magic hour": shift toward a deep violet twilight instead of dimming to grey.
      u.uTop.value.lerp(MAGIC.top, dim * 0.85);
      u.uHorizon.value.lerp(MAGIC.horizon, dim * 0.8);
      u.uBelow.value.lerp(MAGIC.below, dim * 0.8);
      p.hemiSky.lerp(MAGIC.hemi, dim * 0.6);
      p.fog.lerp(MAGIC.fog, dim * 0.7);
      p.cloud.lerp(MAGIC.cloud, dim * 0.6);
      p.cloudShade.lerp(MAGIC.top, dim * 0.5);
    }
    u.uSunColor.value.copy(p.sun);
    u.uStars.value = p.stars;
    u.uNight.value = p.night;
    u.uTime.value = this.time;
    u.uDim.value = dim * 0.25;
    const el = THREE.MathUtils.degToRad(p.sunElevation);
    const az = THREE.MathUtils.degToRad(p.sunAzimuth);
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el) * 0.6 + 0.4).normalize();
    // Sky disc sits behind the island so it reads in frame.
    u.uSunDir.value.set(dir.x * 0.6, Math.max(0.12, dir.y * 0.55), -1).normalize();
    this.sun.position.copy(dir).multiplyScalar(14);
    this.sun.target.position.set(0, 0, 0);
    this.sun.color.copy(p.sun);
    this.sun.intensity = p.sunIntensity * 1.8 * (1 - dim * 0.6);
    this.hemi.color.copy(p.hemiSky);
    this.hemi.groundColor.copy(p.hemiGround);
    this.hemi.intensity = p.hemiIntensity * 2.15 * (1 - dim * 0.55);
    this.fill.position.set(-dir.x * 8, 4, 8);
    this.fill.color.copy(p.hemiSky);
    this.fill.intensity = 0.45 * (1 - dim * 0.5);
    const scene = this.root.parent as THREE.Scene | null;
    if (scene) {
      if (!scene.fog) scene.fog = new THREE.Fog(p.fog.getHex(), 14, 46);
      (scene.fog as THREE.Fog).color.copy(p.fog);
    }
    CLOUD_UNIFORMS.uCloud.value.copy(p.cloud).multiplyScalar(1 - dim * 0.5);
    CLOUD_UNIFORMS.uCloudShade.value.copy(p.cloudShade).multiplyScalar(1 - dim * 0.5);
    this.atmosphere.setNight(p.night);
    // Pet toon lighting follows the same key light, in view space.
    PET_GLOBALS.uLightDirV.value.copy(dir).transformDirection(this.camera.matrixWorldInverse).lerp(PET_STUDIO_LIGHT, 0.75).normalize();
    // Character light: the companion keeps its sticker colours (owner refs) and only takes a tint of the hour.
    PET_GLOBALS.uLightColor.value.copy(p.petLight).lerp(PET_WHITE, 0.45).multiplyScalar(1 - dim * 0.15);
    PET_GLOBALS.uAmbient.value.copy(p.petAmbient).lerp(PET_AMBIENT_NEUTRAL, 0.45);
    PET_GLOBALS.uNight.value = p.night;
    // Practical lights
    const lit = THREE.MathUtils.smoothstep(p.night, 0.15, 0.7);
    for (const l of this.lanterns) {
      l.pane.emissiveIntensity = 0.25 + lit * 2.4;
      (l.glow.material as THREE.SpriteMaterial).opacity = lit * 0.7;
    }
    // Winter: the cottage window glows warm all day, and a light frost lifts the lawn (less at night).
    this.cottageWindow.emissive.copy(this.windowColor).lerp(this.windowWarm, this.winterK);
    this.cottageWindow.emissiveIntensity = 0.15 + Math.max(lit, this.winterK * 0.42) * 2.2;
    const frost = this.winterK * (1 - p.night * 0.6);
    this.grassMat.emissive.copy(FROST).multiplyScalar(frost);
    this.groundMat?.emissive.copy(FROST).multiplyScalar(frost * 0.6);
    for (const m of this.glowShrooms) m.emissiveIntensity = 0.5 + lit * 1.6 + 0.2 * Math.sin(this.time * 2);
  }

  private updateCareProps(dt: number) {
    if (this.canAnim >= 0) {
      this.canAnim += dt;
      const k = this.canAnim / 2.0;
      const g = this.can.group;
      g.visible = k < 1;
      const appear = Math.min(1, k / 0.15);
      const leave = k > 0.85 ? (k - 0.85) / 0.15 : 0;
      const h = this.pet.height * this.stageScale();
      g.position.set(-0.6 + 0.06 * Math.sin(k * 6), h + 0.18 + (1 - appear) * 0.4 + leave * 0.5, 0.42);
      g.rotation.z = -0.15 - 0.6 * Math.min(1, Math.max(0, (k - 0.15) / 0.15)) * (1 - leave);
      g.scale.setScalar(1.15 * appear * (1 - leave * 0.5));
      if (k > 0.22 && k < 0.84 && Math.random() < dt * 60) {
        const nozzle = g.localToWorld(this.tmp.copy(this.can.nozzle)).clone();
        this.vfx.burst('drop', nozzle, { count: 2, color: ['#9fe0ff', '#c9f0ff', '#ffffff'], speed: 0.6, up: -0.4, size: 0.07, life: 0.8, spread: 0.4, gravity: -5 });
      }
      if (k >= 1) {
        this.canAnim = -1;
        g.visible = false;
      }
    }
    // Light rays follow the charge (billboarded behind the companion)
    const rayStrength = this.cine.active ? (this.cine.swapped ? Math.max(0, 1 - (this.cine.t - 3.2) / 1.2) : Math.min(1, this.cine.t / 1.6)) : 0;
    this.rays.visible = rayStrength > 0.01;
    if (this.rays.visible) {
      const hh = this.pet.height * this.stageScale();
      this.rays.position.set(0, hh * 0.5, -0.35);
      this.rays.quaternion.copy(this.camera.quaternion);
      this.rays.rotateZ(this.time * 0.35);
      this.rays.scale.setScalar(0.7 + rayStrength * 0.8);
      (this.rays.material as THREE.MeshBasicMaterial).opacity = rayStrength * 0.28;
    }
    if (this.ringAnim >= 0) {
      this.ringAnim += dt;
      const k = this.ringAnim / 0.9;
      this.ring.visible = k < 1;
      this.ring.scale.setScalar(0.3 + k * 2.6);
      (this.ring.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.75;
      if (k >= 1) this.ringAnim = -1;
    }
    if (this.ballAnim >= 0) {
      this.ballAnim += dt;
      const k = this.ballAnim / 2.4;
      const h = this.pet.height * this.stageScale();
      this.ball.visible = k < 1;
      if (k < 0.85) {
        const phase = k * Math.PI * 4;
        this.ball.position.set(0.62 * Math.cos(phase), h * 0.95 + 0.42 * Math.abs(Math.sin(phase)), 0.38);
      } else {
        const f = (k - 0.85) / 0.15;
        this.ball.position.set(0.62 + f * 0.9, Math.max(0.13, h * 0.95 * (1 - f * f)), 0.38 + f * 0.4);
        this.ball.scale.setScalar(1 - f * 0.6);
      }
      this.ball.rotation.z -= dt * 9;
      if (k >= 1) {
        this.ballAnim = -1;
        this.ball.visible = false;
        this.ball.scale.setScalar(1);
      }
    }
    if (this.sunbeamAnim >= 0) {
      this.sunbeamAnim += dt;
      const k = this.sunbeamAnim / 2.6;
      this.sunbeam.visible = k < 1;
      (this.sunbeam.material as THREE.ShaderMaterial).uniforms.uOpacity!.value = Math.sin(Math.min(1, k) * Math.PI) * 0.42;
      this.sunbeam.rotation.y += dt * 0.3;
      if (Math.random() < dt * 10) {
        const p = new THREE.Vector3((Math.random() - 0.5) * 0.9, 0.3 + Math.random() * 1.4, (Math.random() - 0.5) * 0.9);
        this.vfx.burst('sparkle', p, { count: 1, color: ['#fff1b8', '#ffe27a'], speed: 0.3, up: 1, gravity: 0.2, size: 0.09, life: 1.2 });
      }
      if (k >= 1) {
        this.sunbeamAnim = -1;
        this.sunbeam.visible = false;
      }
    }
  }

  private updateCinematic(dt: number, input: DirectorInput) {
    const c = this.cine;
    if (input.cinematic && !c.active) {
      Object.assign(c, { active: true, kind: input.cinematic.kind, t: 0, swapped: false, revealed: false, from: input.cinematic.from, to: input.cinematic.to, startedAt: input.cinematic.startedAt });
      this.pet.setBase('idle');
    }
    if (!input.cinematic && c.active) {
      c.active = false;
      this.pet.setCharge(0);
      this.pet.flash(0);
      if (this.pet.stage !== input.stage) {
        this.pet.build(input.stage);
        this.currentStage = input.stage;
        this.currentHat = undefined;
      }
      return;
    }
    if (!c.active) return;
    c.t += dt;
    const T = c.kind === 'evolve' ? { charge: 3.0, swap: 3.25 } : { charge: 1.3, swap: 1.5 };
    if (!c.swapped) {
      const k = Math.min(1, c.t / T.charge);
      this.pet.setCharge(c.kind === 'evolve' ? k * k : k * 0.6);
      if (c.kind === 'hatch') this.pet.setCrack(0.85 + k * 0.6);
      this.pet.flash(Math.max(0, (c.t - (T.charge - 0.6)) / 0.6) * 0.95);
      // Converging stardust
      if (Math.random() < dt * (c.kind === 'evolve' ? 40 : 20)) {
        const a = Math.random() * Math.PI * 2;
        const r = 1.4 + Math.random() * 0.8;
        const h = this.pet.height * this.stageScale() * 0.5 + this.pet.root.position.y;
        const p = new THREE.Vector3(Math.cos(a) * r, h + (Math.random() - 0.5) * 1.2, Math.sin(a) * r);
        const v = p.clone().sub(new THREE.Vector3(0, h, 0)).multiplyScalar(-1.3);
        this.vfx.emit('sparkle', p, v, { color: ['#ffffff', '#fff1b8', '#c9f0ff'], size: 0.1, life: 0.75 });
      }
      if (c.t >= T.swap) {
        c.swapped = true;
        this.pet.build(c.to);
        this.currentStage = c.to;
        this.currentHat = undefined;
        this.pet.setCharge(0.2);
        this.pet.flash(1);
        const head = new THREE.Vector3(0, this.pet.height * 0.5, 0);
        const themes: Record<number, string[]> = {
          1: ['#d8f5a8', '#ffffff', '#9fd47a'],
          2: ['#ffe27a', '#ffb3c7', '#fff6dc', '#a983e0'],
          3: ['#c9f0ff', '#88bcff', '#f0a0f6', '#ffffff'],
          4: ['#ffe27a', '#ffb3cc', '#c4e2f8', '#ffffff', '#cfa8f4'],
        };
        const colors = themes[c.to] ?? ['#ffffff'];
        this.vfx.burst('sparkle', head, { count: 46, color: colors, speed: 4.2, size: 0.2, life: 1.6, up: 0.3 });
        this.vfx.burst(c.to === 2 ? 'petal' : c.to === 1 ? 'leaf' : 'sparkle', head, { count: 22, color: colors, speed: 3, size: 0.14, life: 2.4 });
        if (c.kind === 'hatch') {
          // Shell shards fly out (cream + mint speckled shell)
          this.vfx.burst('petal', head, { count: 18, color: ['#f6fce6', '#e4f3cc', '#9ccf72'], speed: 3.6, up: 0.6, size: 0.13, life: 1.6, gravity: -4, drag: 0.8 });
        }
        this.ringAnim = 0;
        (this.ring.material as THREE.MeshBasicMaterial).color.set(colors[0] ?? '#fff1c0');
        this.onEvent?.({ type: 'cinematic-phase', phase: 'swap' });
      }
    } else {
      const s = c.t - T.swap;
      this.pet.flash(Math.max(0, 1 - s / 0.7));
      this.pet.setCharge(Math.max(0, 0.2 - s * 0.4));
      if (!c.revealed && s > 0.9) {
        c.revealed = true;
        this.pet.play('celebrate');
        this.onEvent?.({ type: 'cinematic-phase', phase: 'reveal' });
      }
    }
  }

  private lastView: StageView = 'hidden';

  private applyLensShift() {
    const e = this.camera.projectionMatrix.elements;
    e[8] = 1 - 2 * this.focus.x;
    e[9] = -(1 - 2 * this.focus.y);
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
  }

  private updateCamera(dt: number, input: DirectorInput) {
    const shot = VIEW_SHOTS[input.view] ?? VIEW_SHOTS.home;
    if (this.orbit && input.view === 'studio') {
      // OrbitControls owns position/rotation; we place it once and keep the UI-aware lens shift.
      const portrait = input.aspect < 0.95;
      if (this.lastView !== 'studio' || this.studioStage !== this.pet.stage) {
        this.studioStage = this.pet.stage;
        const fit = portrait ? Math.min(2.0, Math.pow(0.95 / Math.max(0.35, input.aspect), 0.62)) : 1;
        // Fit the whole silhouette (crowns included) into about half the view height.
        const h = Math.max(0.9, this.pet.height * this.stageScale());
        const ty = h * 0.5;
        const dist = (h / (2 * 0.5 * Math.tan(THREE.MathUtils.degToRad(shot.fov / 2)))) * fit;
        const dir = new THREE.Vector3(...shot.offset).normalize();
        this.camera.position.set(0, ty, 0).addScaledVector(dir, dist);
        this.camera.fov = shot.fov;
        if (this.controls) {
          this.controls.target.set(0, ty, 0);
          this.controls.update();
        }
      }
      this.lastView = 'studio';
      this.focus.lerp(new THREE.Vector2(0.5, portrait ? 0.4 : 0.36), 1 - Math.exp(-dt * 3));
      this.camera.updateProjectionMatrix();
      this.applyLensShift();
      return;
    }
    this.lastView = input.view;
    const portrait = input.aspect < 0.95;
    const fit = portrait ? Math.min(2.0, Math.pow(0.95 / Math.max(0.35, input.aspect), 0.62)) : 1;
    const target = this.tmp.set(...shot.target);
    const offset = new THREE.Vector3(...shot.offset).multiplyScalar(fit);
    if (input.view === 'home' || input.view === 'studio' || input.view === 'focus') {
      // Bigger evolved forms get a touch more room.
      const grow = 1 + Math.max(0, this.pet.stage - 1) * 0.045;
      offset.multiplyScalar(grow);
      target.y *= grow;
    }
    // Focus point on screen (UI-aware): portrait keeps the pet above the sheet; wide screens leave room for the side panel.
    let fx = 0.5;
    let fy = 0.5;
    if ((input.view === 'home' || input.view === 'focus') && input.band) {
      // Fit the companion inside the free band the UI leaves (between HUD and sheet/panel).
      const b = input.band;
      fx = (b.left + b.right) / 2;
      fy = b.top + (b.bottom - b.top) * 0.56;
      const h = Math.max(0.8, this.pet.height * this.stageScale());
      const frac = portrait ? Math.max(0.13, (b.bottom - b.top) * 0.46) : 0.3;
      const dist = h / (2 * frac * Math.tan(THREE.MathUtils.degToRad(shot.fov / 2)));
      offset.setLength(THREE.MathUtils.clamp(dist, 3.4, 15));
      target.y = h * 0.46;
    } else if (input.view === 'home') {
      fx = portrait ? 0.5 : 0.38;
      fy = portrait ? 0.37 : 0.52;
      if (portrait) offset.multiplyScalar(1.1);
    } else if (input.view === 'onboarding') {
      // Per-step hint from the onboarding flow. Desktop docks the card on the right, so the seed sits left of centre.
      const hint = input.cameraHint ?? 'medium';
      fx = portrait ? 0.5 : 0.36;
      fy = portrait ? (hint === 'wide' ? 0.2 : hint === 'close' ? 0.26 : 0.31) : hint === 'wide' ? 0.42 : 0.45;
      if (hint === 'wide') {
        offset.multiplyScalar(portrait ? 2.1 : 1.8);
        target.y += 0.15;
      } else if (hint === 'close') {
        offset.multiplyScalar(0.84);
      }
    } else if (input.view === 'focus') {
      fy = portrait ? 0.33 : 0.42;
    } else if (input.view === 'garden') {
      fx = portrait ? 0.5 : 0.36;
      fy = portrait ? 0.3 : 0.48;
    } else if (input.view === 'studio') {
      fy = portrait ? 0.3 : 0.36;
    }
    if (this.cine.active) {
      const k = Math.min(1, this.cine.t / 1.2);
      const ease = k * k * (3 - 2 * k);
      const h = this.pet.height * this.stageScale();
      target.lerp(new THREE.Vector3(0, h * 0.55, 0), ease);
      const orbitA = this.cine.t * 0.12;
      const close = new THREE.Vector3(Math.sin(orbitA) * 0.8, 0.45, 2.9 + h * 1.05).multiplyScalar(fit);
      const revealLift = this.cine.revealed ? 1 : 0;
      if (portrait) {
        // Phones: keep the whole form (crown included) in frame — ~50% of the view height while charging,
        // ~36% above the reveal card once it slides up. Tall forms (Blossom's ears, Starbloom's spire,
        // Prism's diamond, the hatch burst's leaves) used to lose their tops.
        const frac = revealLift ? 0.36 : 0.5;
        const fitDist = Math.max(0.8, h) / (2 * frac * Math.tan(THREE.MathUtils.degToRad(shot.fov / 2)));
        close.setLength(Math.max(close.length(), fitDist));
      }
      offset.lerp(close, ease);
      // Phones: reveal cards sit at the bottom. Wide screens: both the hatch card (onboarding docks its cards
      // right) and the evolution card dock right, so the new form is framed left of centre.
      fy = THREE.MathUtils.lerp(fy, portrait ? 0.36 - revealLift * 0.1 : 0.47, ease);
      fx = THREE.MathUtils.lerp(fx, !portrait && revealLift ? 0.36 : 0.5, ease);
    }
    // gentle breathing sway
    offset.x += Math.sin(this.time * 0.13) * 0.12;
    offset.y += Math.sin(this.time * 0.21) * 0.05;
    const desiredPos = target.clone().add(offset);
    const k = 1 - Math.exp(-dt * 2.2);
    this.camPos.lerp(desiredPos, k);
    this.camTarget.lerp(target, k);
    this.focus.lerp(new THREE.Vector2(fx, fy), k);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
    if (Math.abs(this.camera.fov - shot.fov) > 0.01) {
      this.camera.fov += (shot.fov - this.camera.fov) * k;
    }
    this.camera.updateProjectionMatrix();
    // Off-axis lens shift so the companion lands on the UI's chosen focus point.
    this.applyLensShift();
  }

  /** Point-sprite scale for sparkles/VFX: drawing-buffer height / (2·tan(fov/2)). */
  setViewport(bufferHeight: number) {
    POINT_SCALE.value = bufferHeight / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
  }

  dispose() {
    this.pet.dispose();
    this.visitors.mesh.customDepthMaterial?.dispose();
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh || (o as THREE.Points).isPoints) {
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((x) => x?.dispose());
      }
    });
  }
}
