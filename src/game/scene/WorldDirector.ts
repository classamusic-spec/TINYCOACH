/**
 * WorldDirector — imperative owner of the 3D experience.
 *
 * Builds the island world + companion once, then each frame:
 *  - resolves time of day / environment → palette → lights, sky, fog, pet toon lighting
 *  - updates foliage wind, clouds, ambient life, lanterns
 *  - drives the PetRig (base state, actions, look-at, its strolls around the island) and the VFX system
 *  - runs the evolution + hatch cinematics
 *  - frames the camera per view with UI-aware lens shift (on Home it follows the companion, with a dead-zone)
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PetRig } from '@/game/pet/PetRig';
import { PET_GLOBALS } from '@/game/pet/materials';
import { POINT_MAX, POINT_SCALE } from '@/game/pet/sparkles';
import { buildIsland, groundHeight } from '@/game/world/island';
import { buildBush, buildFlowers, buildGrass, buildMushrooms, WORLD_TIME, WIND, type FlowerField } from '@/game/world/foliage';
import { buildCottage, buildFence, buildPathStones, buildPond, ROOF_H, ROOF_R, ROOF_Y, type Lantern } from '@/game/world/props';
// trips: the mailbox whose flag stands up while a story waits (world/mailboxFlag.ts)
import { buildMailboxFlag3D, type MailboxFlag } from '@/game/world/mailboxFlag';
// care: the striped toy ball (play), the snacks (feed) and (b6) the watering can live in their own module (world/careProps.ts)
import { CareProps, Sunshine } from '@/game/world/careProps';
// (b6 care) the tuck-in quilt, pulled up to the chin while the companion sleeps on the island
import { TuckQuilt } from '@/game/world/tuckQuilt';
// b7 together: Mallow's small version of your task while you do it (the mimic clips and their props)
import { MimicKit } from '@/game/world/mimicProps';
import type { MimicWant } from '@/game/rules/together';
import { buildMeadowTrees, buildPlaces } from '@/game/world/places';
import { buildAtmosphere, buildWinterDressing, CLOUD_UNIFORMS, type Atmosphere, type WinterDressing } from '@/game/world/atmosphere';
import { createSky } from '@/game/world/sky';
import { createPalette, paletteAt, SEASON_UNIFORMS, type Palette } from '@/game/world/palette';
// (b4 light) the seasonal lighting model: the post grade, the first morning and its ease into the real hour
import { firstLightHold, firstLightHour, GRADE_POST, mainBand, stepFirstLight } from '@/game/world/grade';
// (b4/home: where every place's landmark stands, for the phone Home framing — b10: LANDMARK, the cottage's door side)
import { BUSHES, COTTAGE_SCALE, doorAt, HOUSE, LANDMARK, MAILBOX, SNOWMAN, TOADSTOOLS } from '@/game/world/layout';
import { DecorLayer, type DecorInput } from '@/game/world/decor';
import { LOW_STIM_SHARE, VfxSystem } from '@/game/vfx/VfxSystem';
import { batchStatic } from '@/game/world/batch';
// world (batch 4): the world material kit's canopy ink hiders
import { registerInkHiders } from '@/game/world/kit';
import { FaceFade } from '@/game/world/faceFade'; // world (b4 r2)
import { buildRealms, type Realm } from '@/game/world/realms';
import { buildWeeklyBed, inBedFootprint, type WeeklyBed } from '@/game/world/weeklyBed';
import { buildVisitors, visitorPlaces, type VisitorLayer } from '@/game/world/visitors';
// Islands (after Prism: islets; rooted habits: plants) — one layer, one update call, its walk-map input.
import { IslandsLayer, type IslandsInput } from '@/game/world/islandsLayer';
import { buildWalkMap, cottageShown, type Piece } from '@/game/world/walkMap';
import { measurePiece, measurePieces } from '@/game/world/walkMeasure';
import { ASIDE_PACE, WanderBrain, wanderWant, type WanderInput, type WanderWant, type WantContext } from '@/game/pet/wander';
import { gaitFor } from '@/game/pet/gait';
import type { Season } from '@/game/world/seasons';
// (seasons engineer) the island's seasons and dated moments live in their own modules
import { SeasonalWorld } from '@/game/world/seasonDressing';
import { DatedMoments, NO_MOMENTS, onGroveSpot, type DatedInput } from '@/game/world/datedMoments';
import type { VisitorId } from '@/game/rules/visitors';
import type { PetAction } from '@/game/core/events';
import type { StageView } from './stageStore';
// (opening) the first-run establishing shot and the returning settle bend the camera's framing
import { IntroCamera } from './introCamera';
// plants: "Show me on the island" — a page's request frames one spot on the island (focusCamera.ts)
import { DOCK_W, IslandFocusCamera, LOOK_RATE } from './focusCamera';
// flavor pass (watch): Watch mode's slow drift (watchCamera.ts) and the companion's pottering and naps (watchPotter.ts)
import { WatchCamera } from './watchCamera';
// (b7 marks) the monthly time-lapse frames the whole island while a month replays (timelapseCamera.ts)
import { TimelapseCamera } from './timelapseCamera';
import { WATCH_TEMPO, WatchPotter } from '@/game/pet/watchPotter';
// b7 energy: on a low day Mallow takes it slow (pet/slowDay.ts)
import { SLOW_TEMPO } from '@/game/pet/slowDay';
import type { WatchDoing } from '@/features/watch/watchStore';
// moment batch: the tiny-step moment — Mallow faces you for a glad beat and the habit's plant grows (stepMoment.ts)
import { StepMoment, type StepCameraInput } from './stepMoment';
// (b4 r3, moment) the lawn's close-up clearing (world/lawnClear.ts); the rocks a find is seen past (sightBounds.ts)
import { setLawnFocus } from '@/game/world/lawnClear';
import { sightRocks, type SightRock } from '@/game/world/sightBounds';
import { plantGrew, releasePlantHold } from './plantsBridge';
import {
  bandFocus,
  clampPitch,
  fitDistance,
  FOLLOW,
  FOLLOW_WIDE,
  followStep,
  minDistanceInBand,
  ONBOARDING_ZOOM,
  ONBOARDING_ZOOM_WIDE,
  onboardingZoom,
  PHONE_CARD,
  PHONE_HOME,
  phoneHomeDir,
  phoneHomeShot,
  tiltDown,
} from './cameraFit';
import { StudioFit } from '@/features/studio/studioFrame'; // (b4 r3, arc) the studio's framing
// (b7 morning) the island's weather in the world, and the morning reveal's sky beat, spots and Mallow's reactions
import { applyWeather, WeatherWorld } from '@/game/world/weatherWorld';
import type { IslandWeather } from '@/game/rules/weather';
import { SkyBeat } from './skyBeat';
import { MorningWorld } from './morningBridge';
// b10 (Mallow's house): going in and out of the cottage, the door, the windows' glow, the knock's answers
import { HouseWorld, type HouseContext } from './houseWorld';
import type { FormLook } from '@/game/rules/looks'; // b11 looks
import type { KnockAnswer } from '@/game/pet/houseVisit';
// b11 (Mallow's house, a peek inside): the camera above the cottage and its lid lifting off (scene/peekInside.ts)
import { PeekInside } from './peekInside';
import { COTTAGE_LID } from '@/game/world/props';

export interface DirectorInput {
  view: StageView;
  hour: number;
  environment: string;
  stage: number;
  hat: string | null;
  asleep: boolean;
  /**
   * b10 (Mallow's house): it sleeps inside its cottage (rules/house.ts `sleepsInside`: asleep, and the person chose
   * inside). Missing or false: it sleeps outside on the lawn under its quilt, as before.
   */
  sleepInside?: boolean;
  bloom: number;
  reduced: boolean;
  aspect: number;
  /** (b6 care) The view's height in CSS px: with the pet box, how big Mallow is on screen (the care props grow on phones). */
  viewH?: number;
  cinematic: null | { kind: 'evolve' | 'hatch'; from: number; to: number; startedAt: number };
  hatchProgress: number;
  /** (b4 r2 home: `card` while a card rests under the band on a phone's Home: stageStore.band) */
  band?: { top: number; bottom: number; left: number; right: number; card?: boolean; hud?: number } | null;
  /** Onboarding-only framing hint (see stageStore.CameraHint); superseded by `onboardingProgress` when set. */
  cameraHint?: 'wide' | 'medium' | 'close' | null;
  /** How far through onboarding (0 intro … 1 hatch), null outside it: the camera dollies in and the seed glows. */
  onboardingProgress?: number | null;
  /** Held breath on the hatch step (0..1): the seed swells and its cracks glow. */
  hatchBreath?: number;
  /** "Week in bloom": this week's days you showed up, Monday first (world/weeklyBed.ts). */
  week?: readonly boolean[];
  /** Garden visitors on the island today, ≤ 3 (rules/visitors.ts). */
  visitors?: readonly VisitorId[];
  /** The season the island wears (world/seasons.ts); null = seasons off on the island (the plain island). */
  season?: Season | null;
  /** Dated moments (world/datedMoments.ts): the solstice's lanterns, a full moon, the year trees. */
  moments?: DatedInput;
  /** The app lets the companion stroll (false until the first-run tour is done). Default true. */
  roam?: boolean;
  /** QA: strolls forced on or off ('on' still never strolls under reduced motion, asleep, in a cinematic, focus or onboarding). */
  wander?: 'on' | 'off' | null;
  /** Another form is being previewed (Garden): the companion stays home. */
  preview?: boolean;
  /** Trips: a story waits in the mailbox, so the island mailbox's flag stands up (world/mailboxFlag.ts). */
  mailboxFlag?: boolean;
  /** Island decor: the placed pieces, and the slot the Garden's Island shelf is looking at (world/decor.ts). */
  decor?: DecorInput;
  /** This person's islets and rooted plants (world/islandsLayer.ts; built by WorldCanvas from the islands store). */
  islands?: IslandsInput | null;
  /** calm: Calm mode's low stimulation (features/calm) — a third of the particles, no camera sway, a soft flash at most. */
  lowStim?: boolean;
  /**
   * Focus batch: a focus timer is running while Home shows (a quick timer from Today): the companion goes home and
   * keeps the Focus screen's calm focus pose, working alongside (no new clip). Never while asleep or in a cinematic.
   */
  focusAlong?: boolean;
  /** flavor pass (watch): Watch mode is on (features/watch): the camera drifts and the companion potters. */
  watching?: boolean;
  /**
   * b7 together: a "Do it together" session (features/together): Mallow goes home and does a small version of your
   * task (rules/together.ts `mimicWant`: null with no session, off Home, in Watch mode or the first-run tour).
   */
  together?: MimicWant | null;
  /** b7 energy: today's energy is low (stores/energyStore.ts): calmer idle and shorter strolls (pet/slowDay.ts). */
  lowEnergy?: boolean;
  /** (b7 morning) Today's island weather (rules/weather.ts; null or absent: clear). */
  weather?: IslandWeather | null;
  /**
   * b11 looks: the look the companion wears (rules/looks.ts `lookNow`: the person's choice, the night look, the island's
   * season, the Supporter pack; QA's `look=` or the studio can force one). Missing: classic.
   */
  look?: FormLook;
}

/** Focus batch: working alongside a timer on Home (awake). */
const alongHome = (input: DirectorInput) => !!input.focusAlong && input.view === 'home' && !input.asleep;
/** b7 together: doing something together on Home (awake); it takes the place of the focus pose. */
const togetherHome = (input: DirectorInput) => !!input.together && input.view === 'home' && !input.asleep;

const NO_WEEK: readonly boolean[] = [false, false, false, false, false, false, false];
const NO_VISITORS: readonly VisitorId[] = [];
/** Winter's frost lift on the lawn (× the hour's frost): a cool blue, so frosted grass reads icy, not grey (b4 light). */
const FROST = new THREE.Color('#2c3f73');
const WINDOW_WARM = new THREE.Color('#ff9a3c');

export type DirectorEvent =
  | { type: 'rig'; name: string }
  | { type: 'cinematic-phase'; phase: 'swap' | 'reveal' }
  | { type: 'woke' };

const STAGE_SCALE = [0.95, 0.92, 0.9, 0.86, 0.84, 0.82];
/** b4/home: the landmark's middle that the phone Home framing keeps in view (b10: layout.ts LANDMARK, the door side). */
const HOME_LANDMARK = LANDMARK;
/**
 * b10 (Mallow's house): wide screens' Home keeps the place's landmark (the bigger cottage, its roof's eave the widest of
 * it) clear of the care dock along the free band's right edge: the framing moves left of the band's middle as far as
 * that needs (`dockClear`), never more than this share of the screen. Where it is already clear, nothing moves.
 */
export const WIDE_DOCK_SHIFT_MAX = 0.12;
/** b10: the eave's ring (radius, height above the cottage's foot), world units, a hair past the shingles' tabs. */
const EAVE_R = (ROOF_R + 0.06) * COTTAGE_SCALE;
const EAVE_Y = (ROOF_Y - ROOF_H / 2) * COTTAGE_SCALE;
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const PHONE_DIR = new THREE.Vector3().copy(phoneHomeDir());
/** The camera never looks down less than this (degrees): the island's underside must not fill the frame. */
const MIN_PITCH = 9;
/** Onboarding on phones looks ~6° further down so the meadow, not the island's edge, fills the free band. */
const PHONE_ONBOARDING_TILT = 6;
/** Room for the reveal hop above a form's resting height (the leaves stay inside the frame at its peak). */
const JUMP_ROOM = 1.35;
/** The seed's glow grows with each onboarding step (≈15% of this per step of 8; full on the hatch step). */
const SEED_GLOW_MAX = 0.24;
/** Reduced motion: the hatch/evolution is a 400 ms crossfade, flash ≤ 0.2, six still sparkles. */
const CROSSFADE = 0.4;
const REDUCED_FLASH = 0.2;
/** Blossom's golden aura is softened in its own (already golden) realm: 0.42 → 0.2. */
const BLOSSOM_REALM_AURA = 0.2 / 0.42;
/** …and at night it glows at 60% (art audit: at full strength it read as a lamp). */
const NIGHT_AURA = 0.6;
/** The companion is lit like the owner's sticker art (key light from the upper left, in view space). */
const PET_STUDIO_LIGHT = new THREE.Vector3(-0.5, 0.72, 0.48).normalize();
const PET_WHITE = new THREE.Color(1, 1, 1);
const PET_AMBIENT_NEUTRAL = new THREE.Color('#eef0f6');
/** (b4 light) The warm light the companion basks in during Sunshine. */
const SUN_BASK = new THREE.Color('#ffd88a');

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

/** Nine wedge rays (uv.x across 0..1, uv.y along 0 = centre … 1 = tip), uneven widths, lengths and spacing. */
function sunburstGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const widths = [0.34, 0.18, 0.27, 0.14, 0.3, 0.2, 0.24, 0.15, 0.29];
  const lengths = [2.6, 2.2, 2.5, 2.0, 2.7, 2.3, 2.45, 2.1, 2.55];
  for (let i = 0; i < 9; i += 1) {
    const w = widths[i]!;
    const len = lengths[i]!;
    const g = new THREE.BufferGeometry();
    // a narrow root near the centre widening to the tip
    const pos = [-w * 0.08, 0, 0, w * 0.08, 0, 0, w / 2, len, 0, -w / 2, len, 0];
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.rotateZ((i / 9) * Math.PI * 2 + Math.sin(i * 2.3) * 0.12);
    parts.push(g);
  }
  const merged = mergeGeometries(parts)!;
  for (const g of parts) g.dispose();
  return merged;
}

/** Alpha falloff for the rays: soft across the width, fading in from the centre and out toward the tip. */
function rayFalloffTexture(): THREE.Texture {
  const W = 32;
  const H = 128;
  const data = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y += 1) {
    const v = y / (H - 1);
    const along = THREE.MathUtils.smoothstep(v, 0.02, 0.22) * Math.pow(1 - v, 1.7);
    for (let x = 0; x < W; x += 1) {
      const u = x / (W - 1);
      const across = Math.pow(Math.sin(Math.PI * u), 1.6);
      const a = Math.round(255 * along * across);
      data.set([a, a, a, 255], (y * W + x) * 4);
    }
  }
  const tex = new THREE.DataTexture(data, W, H);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export class WorldDirector {
  readonly root = new THREE.Group();
  readonly pet: PetRig;
  readonly vfx = new VfxSystem();
  readonly hitTarget: THREE.Mesh;
  /** Trips: the island mailbox (its flag, a wiggle, and a tap target the canvas registers). */
  readonly mailbox: MailboxFlag = buildMailboxFlag3D(MAILBOX.x, MAILBOX.z);
  onEvent: ((e: DirectorEvent) => void) | null = null;

  private palette: Palette = createPalette();
  private sky = createSky();
  private hemi = new THREE.HemisphereLight('#ffffff', '#88aa77', 0.9);
  private sun = new THREE.DirectionalLight('#ffffff', 1.3);
  private fill = new THREE.DirectionalLight('#cfe3ff', 0.35);
  /** (b4 light) A rim light from behind the island (grade.ts): tops of crowns and props catch it against the sky. */
  private rim = new THREE.DirectionalLight('#ffffff', 0);
  /** (b4 light) The first morning's weight (1 on onboarding, easing to 0 on day one's first Home); QA can force it. */
  private firstLight = 0;
  private firstLightForced: number | null = null;
  private readonly sunDir = new THREE.Vector3();
  private readonly faceV = new THREE.Vector3();
  /** world (b4 r2): kit props between the camera and the companion's face dither away (world/faceFade.ts). */
  readonly faceFade = new FaceFade();
  private faceR = 0;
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
  /** Care props: the toy ball the play clip throws, the snack a feed tosses, the watering can (world/careProps.ts). */
  readonly care: CareProps;
  /** (b6 care) The tuck-in quilt (world/tuckQuilt.ts): on the companion while it sleeps on the island. */
  readonly quilt = new TuckQuilt();
  /** b7 together: the mimic clips and their props (world/mimicProps.ts). */
  readonly mimic = new MimicKit();
  /** Islets and rooted plants (two merged meshes, never batched). */
  readonly islands: IslandsLayer;
  /** Winter: snow caps + snowman (one mesh), snowfall lives in the atmosphere. */
  private winter: WinterDressing;
  /** Island decor: the bench and lantern slots, the flower bed, the extras, the cottage's paint and frames. */
  private decor: DecorLayer;
  private winterK = 0;
  /** The other seasons' dressing and the season weights (seasonDressing.ts); the dated moments (datedMoments.ts). */
  private seasonal: SeasonalWorld;
  private dated: DatedMoments;
  private grassMat: THREE.MeshStandardMaterial;
  private groundMat: THREE.MeshStandardMaterial | null = null;
  private windowColor = new THREE.Color();
  private windowWarm = new THREE.Color();
  /** (b4 light) Sunshine: a leaning cone of light behind the companion and a warm pool at its feet (careProps.ts). */
  readonly sunshine = new Sunshine();
  private ring: THREE.Mesh;
  private rays: THREE.Mesh;
  private studioStage = -1;
  private ringAnim = -1;
  private time = 0;
  private hourSmoothed = -1;
  private currentStage = -1;
  private currentHat: string | null | undefined = undefined;
  private currentEnv = '';
  private camPos = new THREE.Vector3(0, 1.6, 5.4);
  private camTarget = new THREE.Vector3(0, 0.7, 0);
  private focus = new THREE.Vector2(0.5, 0.36);
  private cine = {
    active: false,
    kind: 'evolve' as 'evolve' | 'hatch',
    t: 0,
    swapped: false,
    /** The new form's greeting started (celebrate spin / hatch hop). */
    greeted: false,
    /** The reveal card may show: the form has landed facing the camera. */
    revealed: false,
    /** Cinematic time of the reveal (the camera reframes for the card once it has slid in). */
    revealT: 0,
    /** Reduced-motion cinematic (crossfade, no spin, jump or sunburst). */
    calm: false,
    web: 0,
    from: 0,
    to: 0,
    startedAt: 0,
  };
  /** Outgoing form during a reduced-motion crossfade. */
  private ghost: PetRig | null = null;
  private fadeT = -1;
  private lastHatch = 0;
  private orbit = false;
  /** Studio orbit controls (set by WorldCanvas) so framing can re-aim them per evolution. */
  controls: { target: THREE.Vector3; update: () => void } | null = null;
  private tmp = new THREE.Vector3();
  private tmp2 = new THREE.Vector3();
  private tmp3 = new THREE.Vector3();
  private offsetV = new THREE.Vector3();
  private focusV = new THREE.Vector2();
  /** (opening) The first-run descent from the clouds, or the returning settle (introCamera.ts). */
  readonly intro = new IntroCamera();
  /** plants: "Show me on the island" (focusCamera.ts): frames a plant or a find, holds, lets go. */
  readonly islandFocus = new IslandFocusCamera();
  /** "Show me where" (lead, flavor pass): the request whose find is sparkling, how long it has held, bursts given. */
  private sparkleFor: object | null = null;
  private sparkleT = 0;
  private sparkleN = 0;
  private readonly sparkleAt = new THREE.Vector3();
  /** flavor pass (watch): Watch mode's drift, and its pottering tempo and naps (seeded per session; QA reseeds). */
  readonly watchCam = new WatchCamera();
  readonly watchPotter = new WatchPotter((Math.random() * 0x7fffffff) | 0);
  /** (b7 marks) The monthly time-lapse's view of the whole island (scene/marksBridge.ts drives it). */
  readonly timelapse = new TimelapseCamera();
  private napping = false;
  private readonly watchLens = { x: 0.5, y: 0.5 };
  // ---- moment batch: the tiny-step moment (stepMoment.ts): its timeline, the last input it reads, and the follow
  // the camera adds on top (its glance aims in that frame)
  readonly step: StepMoment;
  private lastIn: DirectorInput | null = null;
  private readonly followNow = new THREE.Vector3();
  private readonly stepCam: StepCameraInput;
  // (moment, b4 r2: "Show me where" — the companion as the framing sees it, and the camera now; reused objects)
  private readonly focusPet = { x: 0, y: 0, z: 0, h: 1, r: 0.4, crown: 0.6, speed: 0.6 };
  private readonly focusFrom: { pos: THREE.Vector3; aim: THREE.Vector3; focus: { x: number; y: number } };
  /** The companion's strolls (wander.ts) on this place's walk map (walkMap.ts). */
  readonly wander: WanderBrain;
  private wanderIn: WanderInput = { want: 'snap', busy: false, faceHeading: 0, night: 0 };
  private wantCtx: WantContext = { stage: 0, view: 'hidden', reduced: false, cinematic: false, asleep: false };
  private wantNow: WanderWant = 'snap';
  private walkKey = '';
  /** (moment, b4 r2) strolls allowed last frame (the tour's end), and the phone's line of sight (reused). */
  private lastRoam: boolean | null = null;
  private readonly sightV = { dx: 0, dz: 1, rise: 0.4, face: 0.5 };
  /** (moment, b4 r2) the heading toward the Home camera, held while the step glance looks elsewhere. */
  private faceHome = 0;
  /** (b4 r3, moment) the island's small rocks, for "Show me where"'s line of sight (measured once). */
  private sightRocks: SightRock[] = [];
  /** Each place's own scenery (realm blooms, crystals, gems, pines, the greenhouse), measured before batching. */
  private envPieces: Record<string, Piece[]> = {};
  private treePieces: Piece[] = [];
  private cottagePieces: Piece[] = [];
  /** Where the Home camera frames: follows the companion with a dead-zone (x, ground y, z). */
  private follow = new THREE.Vector3();
  /** b10: the Home camera's pose for `dockClear` (never drawn with), and a point to project. */
  private readonly dockCam = new THREE.PerspectiveCamera(30, 1.6, 0.1, 200);
  private readonly dockV = new THREE.Vector3();
  private followW = 0;
  private followIdle = 0;
  private night = 0;
  /** b10 (Mallow's house): going in and out of the cottage (scene/houseWorld.ts, pet/houseVisit.ts). */
  readonly house: HouseWorld;
  private readonly houseCtx: HouseContext = { view: 'hidden', stage: 0, cottage: true, sleepInside: false, reduced: false, lowStim: false, cinematic: false, busy: false, bedtime: false, tour: false, rain: false, snap: true, night: 0, peek: 0, peekOpen: false };
  /**
   * b11 (Mallow's house, a peek inside): the camera eases above the cottage and its lid lifts off like a toy's
   * (scene/peekInside.ts; peekBridge.ts drives it from the peek's store and builds the room inside).
   */
  readonly peek = new PeekInside();
  private lid: THREE.Object3D | null = null;
  private lidUp = false;
  /** The winter dressing's scene (the place's), so the peek can take the roof's snow cap off with the lid. */
  private winterScene = { pines: false, trees: true, roof: true };
  /** (b7 morning) The island's weather (sky, light, fog, rain and snow), the reveal's sky beat, its spots and reactions. */
  readonly weather = new WeatherWorld();
  readonly skyBeat = new SkyBeat();
  readonly morning: MorningWorld;
  private readonly skyLens = { x: 0.5, y: 0.5 };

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
    this.root.add(this.hemi, this.sun, this.sun.target, this.fill, this.rim);

    // Island + world kit
    const island = buildIsland();
    this.rocks = island.rocks;
    this.root.add(island.group);
    // (the island-top material is reused by its static batch; winter frosts it a touch)
    this.groundMat = ((island.group.getObjectByName('islandTop') as THREE.Mesh | undefined)?.material as THREE.MeshStandardMaterial | undefined) ?? null;
    const grass = buildGrass();
    this.grassMat = grass.material as THREE.MeshStandardMaterial;
    // keep the few lawn blades at the cottage pad's edge out of the week bed's soil (and the year trees' patches)
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < grass.count; i += 1) {
      grass.getMatrixAt(i, m4);
      if (inBedFootprint(m4.elements[12]!, m4.elements[14]!) || onGroveSpot(m4.elements[12]!, m4.elements[14]!)) grass.setMatrixAt(i, m4.makeScale(0, 0, 0));
    }
    grass.instanceMatrix.needsUpdate = true;
    this.root.add(grass);
    // "Week in bloom": the soil + edging share the island top's look, so batching folds them into its draw.
    this.bed = buildWeeklyBed();
    this.root.add(this.bed.base, this.bed.flowers);
    this.flowers = buildFlowers();
    this.root.add(this.flowers.group);
    this.meadowTrees.add(...buildMeadowTrees());
    this.meadowTrees.userData.dynamic = true; // batched separately so realms can hide it
    this.root.add(this.meadowTrees);
    // (positions live in layout.ts, which the companion's walk map reads too)
    const bushLook: [string, string][] = [
      ['#5fae4e', '#ffffff'],
      ['#64b552', '#ffd0e0'],
      ['#5aa84c', '#ffe27a'],
      ['#5fae4e', '#c9b3f2'],
    ];
    BUSHES.forEach(([x, z, s], i) => {
      const [c, f] = bushLook[i % bushLook.length]!;
      const b = buildBush(30 + i, c, f);
      b.position.set(x, groundHeight(x, z), z);
      b.scale.setScalar(s);
      this.root.add(b);
    });
    const shrooms = buildMushrooms(5);
    shrooms.position.set(TOADSTOOLS.x, groundHeight(TOADSTOOLS.x, TOADSTOOLS.z), TOADSTOOLS.z);
    this.root.add(shrooms);
    this.root.add(buildPond(), buildPathStones(), buildFence());
    const cottage = buildCottage();
    this.cottageWindow = cottage.window;
    this.cottage = cottage.group;
    cottage.group.userData.dynamic = true; // batched separately so places can swap it
    this.root.add(cottage.group);
    // (the mailbox is its own small group, outside the batches, so its flag can move: trips)
    this.root.add(this.mailbox.group);
    // Island decor (world/decor.ts): the bench and the one lantern on the right of the path (garden bench and glass
    // lantern unless another style is placed), the flower bed and the extras, merged into one mesh of their own; it
    // also repaints the cottage and hangs framed sets on it. The lantern's glass and glow keep their night glow here.
    this.decor = new DecorLayer(this.cottage, this.cottageWindow, grass);
    this.lanterns.push(this.decor.lamp);
    this.root.add(this.decor.group);

    // Environment-specific dressing (places.ts): woodland pines + toadstools, moonlit toadstools, the greenhouse
    const places = buildPlaces();
    Object.assign(this.envGroups, places.groups);
    this.glowShrooms.push(...places.glow);
    const woodland = places.groups['env-woodland'];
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
      // world (batch 4): kit trunks and ink shells are vertex-coloured too, so the crowns are found by name
      if (m.isMesh && m.name === 'crown') crowns.push(m);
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
    // Spring, summer and autumn: crown colours (the puff tree's crown, then the blossom tree's) and their props;
    // the solstice's lanterns and the year trees.
    this.seasonal = new SeasonalWorld({ puffCrown: crowns[0] ?? null, blossomCrown: crowns[1] ?? null });
    this.dated = new DatedMoments(this.seasonal);
    this.root.add(this.seasonal.mesh, this.dated.group);

    // The companion's walk map needs the scenery's real shapes before batching merges them away: each place's own
    // pieces, the meadow's trees (canopies) and the cottage (eaves).
    for (const [id, g] of Object.entries(this.envGroups)) this.envPieces[id] = measurePieces(g, id);
    this.treePieces = measurePieces(this.meadowTrees, 'tree');
    const cottagePiece = measurePiece(this.cottage, 'cottage');
    this.cottagePieces = cottagePiece ? [cottagePiece] : [];

    // world (batch 4): canopies a close camera may stand inside drop their ink while it does (world/kit.ts)
    registerInkHiders(this.root);
    // Static batching: one draw per material look for all non-moving scenery.
    const dynamicMats = new Set<THREE.Material>([...this.lanterns.map((l) => l.pane), this.cottageWindow, ...this.glowShrooms, ...realmGlow]);
    for (const g of Object.values(this.envGroups)) g.userData.dynamic = true;
    this.batchStats = batchStatic(this.root, dynamicMats);
    for (const g of Object.values(this.envGroups)) batchStatic(g, dynamicMats);
    batchStatic(this.cottage, dynamicMats);
    batchStatic(this.meadowTrees, dynamicMats);
    // world (b4 r2): every kit mesh can fade from in front of the companion's face (later layers join on a rescan)
    this.faceFade.register(this.root);
    // (b4 r3, moment: the rim and stepping stones "Show me where" sees a find past, measured once — world/sightBounds.ts)
    this.sightRocks = sightRocks(this.root);

    this.atmosphere = buildAtmosphere(cottage.chimneyTop);
    this.root.add(this.atmosphere.group);
    // b10: the cottage's door, windows and chimney for Mallow's comings and goings
    this.house = new HouseWorld(this.cottage, cottage.chimneyTop.clone());
    this.windowColor.copy(this.cottageWindow.emissive);
    this.windowWarm.copy(this.windowColor).lerp(WINDOW_WARM, 0.6);

    // Garden visitors (today's ≤ 3, one merged mesh)
    this.visitors = buildVisitors();
    this.root.add(this.visitors.mesh);
    // (b7 morning) the morning reveal's spots, its small changes and Mallow's reactions to the weather
    this.morning = new MorningWorld({ vfx: this.vfx, flowers: this.flowers, visitorAt: (id) => this.visitors.where(id) });
    this.root.add(this.weather.rain);
    // Islets around the island and rooted plants on its rim (after batching: they rebuild when they grow)
    this.islands = new IslandsLayer(this.vfx);
    this.root.add(this.islands.group);

    // Companion
    this.pet = new PetRig(stage);
    this.pet.onEvent = (name) => this.onRigEvent(name);
    this.root.add(this.pet.root);
    this.currentStage = stage;
    // (seeded per session: every visit strolls a little differently; QA reseeds it)
    this.wander = new WanderBrain(buildWalkMap({ env: 'env-meadow', pieces: [...this.treePieces, ...this.cottagePieces], body: gaitFor(stage).body, crown: gaitFor(stage).crown }), stage, (Math.random() * 0x7fffffff) | 0);
    this.hitTarget = new THREE.Mesh(
      new THREE.SphereGeometry(0.75, 12, 10),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    this.hitTarget.position.set(0, 0.65, 0);
    // (b10: a tap finds it only while it is drawn — not while Mallow is inside the cottage)
    const hitRaycast = this.hitTarget.raycast.bind(this.hitTarget);
    this.hitTarget.raycast = (rc, hits) => {
      if (this.hitTarget.visible) hitRaycast(rc, hits);
    };
    this.root.add(this.hitTarget);

    // Care props / VFX
    this.root.add(this.sunshine.mesh);
    // Sunburst light rays behind the companion during hatch/evolution charges (one merged draw): nine soft wedges of
    // varied width and length, feathered across and along by an alpha falloff so no hard wedge edge shows.
    this.rays = new THREE.Mesh(
      sunburstGeometry(),
      new THREE.MeshBasicMaterial({
        color: '#fff0c4',
        alphaMap: rayFalloffTexture(),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    this.rays.visible = false;
    this.rays.renderOrder = -2;
    this.root.add(this.rays);
    this.root.add(this.intro.mesh);
    // Expanding shockwave ring for hatch/evolution reveals
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.86, 1, 64),
      new THREE.MeshBasicMaterial({ color: '#fff1c0', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.03;
    this.ring.visible = false;
    this.root.add(this.ring);
    // Care props (care batch): the striped toy ball (play) and the snack (feed), one merged draw each while shown
    this.care = new CareProps(camera);
    this.root.add(this.care.group);
    // (b6 care) how big Mallow is on screen, read as each prop starts: a phone's smaller Mallow grows the props
    this.care.measure = () => {
      const vh = this.lastIn?.viewH ?? 0;
      if (!(vh > 0)) return 0;
      const b = this.petBox();
      return (b.bottom - b.top) * vh;
    };
    this.root.add(this.vfx.points);
    // b7 together: the mimic props (a phone's smaller Mallow grows them a little, as for the care props)
    this.root.add(this.mimic.group);
    this.mimic.measure = () => this.care.measure?.() ?? 0;
    // moment batch: the tiny-step moment (its plant pops let plantsBridge's held stage go, and tell Home about it)
    this.step = new StepMoment(camera, { release: releasePlantHold, grew: (id, up) => plantGrew(this, id, up) });
    this.stepCam = { band: null, portrait: false, fov: 30, aspect: 1, follow: this.followNow, pet: this.pet.root.position, petHeight: 1, petRadius: 0.4, obstacles: [] };
    // (b4 r3, moment: Calm and reduced motion's cut dips through this veil — drawn only while it shows)
    this.root.add(this.step.veil);
    this.focusFrom = { pos: this.camPos, aim: this.camTarget, focus: this.focus };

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
    // care: the toy ball and the snack's toss, bites, gulp and hearts (world/careProps.ts)
    if (this.care.rigEvent(name, this.pet, this.vfx)) {
      this.onEvent?.({ type: 'rig', name });
      return;
    }
    // b7 together: the mimic clips' small effects (dew, notes, dust, a heart; no sounds)
    if (this.mimic.rigEvent(name, this.pet, this.vfx)) {
      this.onEvent?.({ type: 'rig', name });
      return;
    }
    const head = this.pet.root.localToWorld(this.tmp.set(0, this.pet.height * this.stageScale() * 0.85, 0)).clone();
    switch (name) {
      case 'burst':
        this.vfx.burst('sparkle', head, { count: 26, color: ['#fff6c8', '#ffe27a', '#ffffff', '#c9f0ff'], speed: 3.2, size: 0.16, life: 1.3 });
        this.vfx.burst('petal', head, { count: 12, color: ['#ffb3c7', '#fff4e0', '#ffe27a'], speed: 2.2, size: 0.12, life: 2.2 });
        break;
      case 'hearts':
        this.vfx.burst('heart', head, { count: 6, color: ['#ff8fb0', '#ffb3c7'], speed: 0.9, up: 1.2, gravity: 0.6, size: 0.16, life: 2.2, spread: 0.6 });
        break;
      case 'shake':
        this.vfx.burst('drop', head, { count: 16, color: ['#9fe0ff', '#c9f0ff'], speed: 2.6, up: 0.2, size: 0.09, life: 0.9, spread: 1.6 });
        break;
      case 'sun':
        this.sunshine.play();
        break;
      case 'chime':
        this.vfx.burst('sparkle', head, { count: 10, color: ['#fff6c8', '#d8f5a8', '#ffffff'], speed: 1.8, size: 0.1, life: 0.9 });
        break;
      case 'zzz': {
        // (b10: asleep inside the cottage, its "z"s come from the window instead: houseWorld.ts)
        if (this.house.swallowsZ()) break;
        const p = head.clone().add(new THREE.Vector3(0.25, 0.1, 0));
        this.vfx.burst('z', p, { count: 1, color: '#e8eeff', speed: 0.35, up: 2, gravity: 0.25, size: 0.15, life: 2.6, spread: 0.4, drag: 0.5 });
        break;
      }
      // ---- stroll activities (quiet: no sounds)
      case 'greet-hearts':
        this.vfx.burst('heart', head, { count: 4, color: ['#ff8fb0', '#ffb3c7'], speed: 0.7, up: 1.1, gravity: 0.6, size: 0.13, life: 1.9, spread: 0.5 });
        break;
      case 'ripple': {
        // a few drops where it peeks in: just in front of it, on the water
        const h = this.pet.getHeading();
        const p = this.tmp2.set(Math.sin(h) * 0.62, 0, Math.cos(h) * 0.62).add(this.pet.root.position);
        p.y = -0.02;
        this.vfx.burst('drop', p, { count: 6, color: ['#c9f0ff', '#9fe0ff', '#ffffff'], speed: 0.5, up: 0.9, gravity: -4, size: 0.06, life: 0.8, spread: 0.25 });
        break;
      }
      case 'twinkle':
        this.vfx.burst('sparkle', head.add(this.tmp2.set(0, 0.35, 0)), { count: 5, color: ['#fff6c8', '#ffffff', '#c9f0ff'], speed: 0.35, up: 0.6, gravity: 0.1, size: 0.09, life: 1.4, spread: 0.5 });
        break;
      default:
        break;
    }
    this.onEvent?.({ type: 'rig', name });
  }

  play(action: PetAction): void {
    // flavor pass (watch): a nap in Watch mode isn't broken by an idle trick (any tap leaves Watch mode first)
    if (this.napping && action !== 'wake' && action !== 'sleep') return;
    // moment batch: a checked habit — the tiny-step moment (it never wakes a sleeping companion: stepMoment.ts)
    if (action === 'step') {
      const i = this.lastIn;
      this.step.beat(this, { reduced: !!i?.reduced, lowStim: !!i?.lowStim, view: i?.view ?? 'hidden', watching: !!i?.watching, cinematic: !!i?.cinematic || this.cine.active });
      return;
    }
    // (b10: inside the cottage, out of sight, care and tricks wait — the app's "inside" cue says so; going to sleep
    // and waking still come through)
    if (this.house.rigHidden && action !== 'sleep' && action !== 'wake') return;
    // any reaction stops a stroll: it turns to you, acts where it stands, lingers, then carries on
    if (action !== 'sleep' && action !== 'focus') this.wander.interrupt();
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
    // (b10: inside the cottage, its doorway: a line from Mallow then points at the door)
    if (this.house.rigHidden) return this.house.doorway(out).project(this.camera);
    return this.pet.root.localToWorld(out.set(0, this.pet.height * 0.55, 0)).project(this.camera);
  }

  update(dt: number, input: DirectorInput): void {
    this.lastIn = input; // (moment batch: the tiny-step moment reads it when a step comes)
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
    this.pet.setSlowDay(!!input.lowEnergy);
    // b11 looks: the look worn (a soft cross-fade; a cut under reduced motion, and in the world's first half second, so
    // it is simply there when the app opens, night included) and the night look's glow (calm: half)
    this.pet.setFormLook(input.look ?? 'classic', this.time < 0.5);
    this.pet.setLowStim(!!input.lowStim);
    this.vfx.reduced = input.reduced;
    // calm: low stimulation — a third of the particles in bursts and in the sky (VfxSystem, atmosphere.ts)
    this.vfx.lowStim = !!input.lowStim;
    this.atmosphere.setDensity(input.lowStim ? LOW_STIM_SHARE : 1);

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
      this.atmosphere.setSmoke(this.cottage.visible && !this.lidUp);
      this.atmosphere.setFireflyBoost(input.environment === 'env-moonlight' || input.environment === 'env-woodland' ? 0.4 : 0);
      WIND.value = input.environment === 'env-greenhouse' ? 1.6 : 1;
      this.winterScene = { pines: input.environment === 'env-woodland', trees: this.meadowTrees.visible, roof: this.cottage.visible };
      this.winter.setScene({ ...this.winterScene, roof: this.winterScene.roof && !this.lidUp });
      this.seasonal.setScene({ realm: !!realm });
    }

    // ---- season (seasonDressing.ts): each season's light, colours and fall (snow, petals, leaves) fade in with its
    // weight; its props, like winter's snow caps and snowman, are simply there. (The rainy greenhouse keeps its rain.)
    const season = input.season ?? null;
    const sw = this.seasonal.update(dt, season, { reduced: input.reduced, fall: input.environment !== 'env-greenhouse', atmosphere: this.atmosphere });
    this.winterK = sw.winter;
    this.winter.mesh.visible = season === 'winter';
    // ---- dated moments (datedMoments.ts): lanterns from dusk on the longest night, a full moon, the year trees
    const planted = this.dated.update(dt, input.moments ?? NO_MOMENTS, { night: this.night, reduced: input.reduced, season, grove: !this.activeRealm?.hideCottage });
    if (planted && !input.reduced) {
      this.vfx.burst('sparkle', planted, { count: 12, color: ['#fff6c8', '#d8f5a8', '#ffffff'], speed: 1.2, size: 0.09, life: 1.1 });
      this.vfx.burst('leaf', planted, { count: 5, color: ['#9ad66c', '#c8f08a'], speed: 0.8, size: 0.07, life: 1.3 });
    }

    // ---- time of day
    // (b4 light) the first morning: onboarding and the hatch show a clear morning whatever the clock says, and day
    // one's first Home eases from it into the real hour, the day running forward through its own grades (grade.ts)
    // (b4 r2) the morning also holds while day one's Home tour runs (`roam` is false until it's done), then eases
    this.firstLight = this.firstLightForced ?? stepFirstLight(this.firstLight, dt, firstLightHold(input.view, this.firstLight, input.roam !== false));
    const shownHour = firstLightHour(input.hour, this.firstLight);
    if (this.hourSmoothed < 0) this.hourSmoothed = shownHour;
    let dh = shownHour - this.hourSmoothed;
    if (dh > 12) dh -= 24;
    if (dh < -12) dh += 24;
    this.hourSmoothed = (this.hourSmoothed + dh * Math.min(1, dt * 2.5) + 24) % 24;
    const pal = paletteAt(this.hourSmoothed, input.environment, this.palette, this.winterK, sw, this.dated.moon, this.firstLight);
    // ---- (b7 morning) the island's weather leans the hour's look and drives the rain, the snowfall's share and the
    // sky's rainbow, meteors and aurora (world/weatherWorld.ts); while the reveal frames the sky, the bow and the
    // meteors keep up with the camera
    const wx = this.weather.update(
      dt,
      { weather: input.weather ?? null, hour: this.hourSmoothed, night: pal.night, winter: this.winterK, reduced: input.reduced, lowStim: !!input.lowStim, camera: this.camera, hold: this.skyBeat.active },
      this.atmosphere,
    );
    applyWeather(pal, wx);
    this.applyPalette(pal, this.cinematicDim());
    this.activeRealm?.update(t, pal.night);
    this.night = pal.night;

    // ---- island decor for this place (rebuilt only when the placed pieces or the place change)
    this.decor.set(input.decor?.placed, input.environment, input.reduced);
    // ---- b11 (Mallow's house): a peek inside — the lid's lift (after the decor: a repaint rebuilds the cottage, lid and all)
    this.peek.update(dt);
    this.applyLid();

    // ---- garden visitors (who is here shapes the walk map) and the companion's strolls around the island.
    // Visitors never come while the seed is still waiting to hatch.
    this.visitors.set(input.view !== 'onboarding' && this.pet.stage > 0 ? (input.visitors ?? NO_VISITORS) : NO_VISITORS);
    this.visitors.setReducedMotion(input.reduced);
    // ---- islands: islets rise in, plants grow in; plant spots step around this place's own pieces (not in onboarding)
    this.islands.update(dt, {
      input: input.islands,
      env: input.environment,
      pieces: this.envPieces[input.environment],
      night: this.night,
      reduced: input.reduced,
      hidden: input.view === 'onboarding',
    });
    // flavor pass (watch): Watch mode's naps (pet/watchPotter.ts): it walks home and sleeps the way it does at bedtime
    this.napping = this.watchPotter.update(dt, {
      watching: !!input.watching && input.view === 'home',
      reduced: input.reduced,
      night: this.night,
      asleep: input.asleep,
      busy: !!input.cinematic || this.cine.active || alongHome(input),
    });
    // b10 (Mallow's house): the house's timeline first (it reads where the stroll held Mallow last frame), the stroll
    // (which walks it to the door and holds it there when the house wants it), then the house moves the rig
    this.updateHouse(dt, input);
    this.updateWander(dt, input);
    this.house.apply(dt, this.pet, this.pet.root.position, this.wander.doorSpot, this.houseCtx, this.vfx);
    // moment batch: the tiny-step moment (the wave toward the plant, its growth, the turn back)
    this.step.update(dt, this, input);
    // (b7 morning) the reveal's small change and reaction; Mallow looks up at the rain, sits to watch the stars
    const fr = this.wander.frame;
    this.morning.update(dt, {
      pet: this.pet,
      view: input.view,
      reduced: input.reduced,
      lowStim: !!input.lowStim,
      idle: input.view === 'home' && !input.asleep && !this.napping && !input.cinematic && !this.cine.active && !this.step.active && fr.atHome && fr.state === 'rest' && !this.pet.busy,
      weights: wx,
      winter: this.winterK > 0.5,
    });

    // ---- sleep: `input.asleep` is the app-wide answer (tucked in, or napping through the user's bedtime
    // unless woken recently — rules/care.ts `companionAsleep`), so the scene and the UI always agree. The seed
    // dozes on onboarding's intro and wakes on the "You" step (the onboarding override sets `asleep`).
    // Out on a stroll it walks home first, then settles (sleep, focus).
    // (flavor pass, watch: a Watch-mode nap sleeps the same way)
    const shouldSleep = !this.cine.active && input.view !== 'focus' && (input.asleep || this.napping) && (this.pet.stage > 0 || input.view === 'onboarding');
    const base = this.pet.getBase();
    const atHome = this.wander.frame.atHome;
    // (focus batch: a quick timer on Home keeps the focus pose too; b7: not while doing something together)
    if (input.view === 'focus' || (alongHome(input) && !togetherHome(input) && !this.cine.active)) {
      if (atHome && base !== 'focus') this.pet.setBase('focus');
      else if (!atHome && base !== 'idle') this.pet.setBase('idle');
    } else if (shouldSleep && this.house.frame.wantDoor && this.house.frame.phase !== 'inside') {
      // (b10: off to sleep inside the cottage, it walks to its door and squishes in awake, and settles once inside: no
      // quilt at home first, no sleepwalking; asleep outside when the choice turns to inside, it gets up and goes)
      if (base === 'sleep') this.pet.play('wake');
      if (base !== 'idle') this.pet.setBase('idle');
    } else if (shouldSleep && base !== 'sleep') {
      // (b10: asleep inside the cottage, it settles there, out of sight)
      if (!this.pet.busy && (atHome || this.house.frame.phase === 'inside')) this.pet.setBase('sleep');
      else if (base === 'focus') this.pet.setBase('idle');
    } else if (!shouldSleep && base !== 'idle') {
      if (base === 'sleep') this.pet.play('wake');
      this.pet.setBase('idle');
    }

    // ---- hatch progress (onboarding taps crack the seed: one golden crack per breath), the held breath, and a
    // glow that grows with each onboarding step
    const onboardingSeed = this.pet.stage === 0 && input.view === 'onboarding';
    this.pet.setGlowBoost(onboardingSeed && input.onboardingProgress != null ? SEED_GLOW_MAX * Math.min(1, Math.max(0, input.onboardingProgress)) : 0);
    this.pet.setBreath(onboardingSeed && !this.cine.active ? (input.hatchBreath ?? 0) : 0);
    // Blossom's aura is softened in its own golden realm, and at night (×0.6: it read as a lamp in the dark)
    const nightAura = 1 - (1 - NIGHT_AURA) * THREE.MathUtils.smoothstep(this.night, 0.4, 0.6);
    this.pet.setAuraScale((input.environment === 'env-blossom' ? BLOSSOM_REALM_AURA : 1) * nightAura);
    if (this.pet.stage === 0 && !this.cine.active) {
      this.pet.setCrack(0, Math.min(3, Math.max(0, input.hatchProgress)));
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

    // ---- companion (and the outgoing form while a reduced-motion crossfade runs)
    // b7 together: its small version of your task — at home, on the idle base, outside a cinematic and the tiny-step
    // moment (the props follow this frame's hands, after the rig's update)
    const mimicOk = togetherHome(input) && !this.cine.active && !this.step.active && this.wander.frame.atHome && this.pet.getBase() === 'idle';
    this.mimic.drive(dt, this.pet, togetherHome(input) ? input.together! : null, mimicOk);
    this.pet.update(dt);
    this.mimic.update(dt, this.pet, { idle: !this.cine.active && !input.cinematic, ground: groundHeight });
    this.updateCrossfade(dt);
    this.vfx.update(dt);
    // the tap target walks with it (b10: and is off while Mallow is inside the cottage, out of sight)
    const P = this.pet.root.position;
    // (b11: in its house during a peek it is drawn smaller, and its tap target with it)
    const rigK = this.house.rigScale;
    this.hitTarget.scale.setScalar(this.stageScale() * rigK * (0.75 + this.pet.height * 0.3));
    this.hitTarget.position.set(P.x, P.y + this.pet.height * this.stageScale() * rigK * 0.42, P.z);
    this.hitTarget.visible = !this.house.rigHidden;
    // (b4 light) falling snow, petals, leaves, rain and motes never cross the companion's face (atmosphere.ts)
    const fy = this.pet.faceY;
    const face = this.pet.root.localToWorld(this.faceV.set(0, fy, 0));
    this.atmosphere.setFace(face.x, face.y, face.z, Math.max(this.pet.body.radiusAt(fy), this.pet.headTop.y - fy) * this.stageScale() * 1.1);
    // world (b4 r2): the head's radius for the face fade (after the camera moves, below)
    this.faceR = Math.max(this.pet.body.radiusAt(fy), this.pet.headTop.y - fy) * this.stageScale();

    // ---- world motion
    const born = this.flowers.setBloom(input.bloom);
    for (const pos of born.slice(-4)) {
      this.vfx.burst('sparkle', pos.clone().add(new THREE.Vector3(0, 0.2, 0)), { count: 7, color: ['#fff6c8', '#ffd0e0', '#ffffff'], speed: 1.3, size: 0.09, life: 0.9 });
      this.vfx.burst('petal', pos.clone().add(new THREE.Vector3(0, 0.15, 0)), { count: 3, color: ['#ffb3c7', '#fff4e0'], speed: 0.8, size: 0.07, life: 1.2 });
    }
    this.flowers.update(dt);
    // trips: the mailbox flag stands up while a story waits
    this.mailbox.update(dt, !!input.mailboxFlag, input.reduced);
    // "Week in bloom": a day's flower grows in when the director first sees it (instant on first sight and
    // with reduced motion); a new week quietly returns every spot to soil.
    const sprouted = this.bed.set(input.week ?? NO_WEEK, !this.bedSeen || input.reduced);
    this.bedSeen = true;
    for (const s of sprouted) {
      this.vfx.burst('sparkle', s.position.clone().add(new THREE.Vector3(0, 0.24, 0)), { count: 9, color: [s.color, '#fff6c8', '#ffffff'], speed: 1.1, size: 0.08, life: 1.0 });
      this.vfx.burst('petal', s.position.clone().add(new THREE.Vector3(0, 0.2, 0)), { count: 3, color: [s.color, '#fff4e0'], speed: 0.7, size: 0.06, life: 1.2 });
    }
    this.bed.update(dt);
    // garden visitors get about a little (the owl watches the companion go by)
    this.visitors.update(dt, P.x, P.z);
    this.atmosphere.update(t, dt);
    for (const r of this.rocks) r.mesh.position.y = r.baseY + Math.sin(t * 0.6 + r.phase) * 0.12;
    this.updateCareProps(dt);
    // (b6 care) wide screens (640 px and wider) say Mallow's lines in a bubble up and to the left of its head: the can
    // pours from the right there
    this.care.canRight = input.aspect * (input.viewH ?? 0) >= 640;
    this.care.update(dt, this.pet, this.stageScale(), input.reduced, this.vfx);
    // (b6 care) the quilt while it sleeps on the island (tucked in, its bedtime, a Watch nap; never the seed's doze on
    // onboarding); on the first frames (already asleep at load) it is simply there
    this.quilt.update(dt, this.pet, {
      // (b10: asleep inside the cottage, no quilt)
      want: this.pet.getBase() === 'sleep' && this.pet.stage > 0 && input.view !== 'onboarding' && !this.house.busy,
      reduced: input.reduced,
      calm: input.reduced || !!input.lowStim,
      snap: this.time < 1.2,
      idle: !this.cine.active && !input.cinematic,
      vfx: this.vfx,
    });
    // (b4 light) Sunshine follows the companion; calm (reduced motion or low stimulation) holds its rays still
    this.sunshine.update(dt, P, this.stageScale() * (0.75 + this.pet.height * 0.3), this.night, input.reduced || !!input.lowStim, t, this.vfx);

    // ---- camera
    this.updateCamera(dt, input);
    // world (b4 r2): props between the camera and the companion's face dither away (world/faceFade.ts)
    this.camera.updateMatrixWorld();
    // (b10: not while Mallow squishes through the doorway or is inside: the cottage stands between its face and the camera)
    // (b11: nor while someone looks inside: the camera is above the house)
    this.faceFade.update(this.camera, this.faceV, (input.view === 'onboarding' && this.pet.stage === 0) || this.house.busy || this.peek.active ? 0 : this.faceR);
  }

  /**
   * b11 (Mallow's house, a peek inside): the lid where the peek has it (peekInside.ts `lidPose`, in the cottage's frame);
   * while it is up it casts no shadow into the room, the chimney's smoke stops and winter's snow cap on the roof goes
   * (it would float where the roof was). Found again by name after a decor repaint rebuilds the cottage.
   */
  /** b11: 0 by day … 1 at night, as the world shows it now (the peek's room lights its lamp from it). */
  get nightNow(): number {
    return this.night;
  }

  private applyLid(): void {
    let fresh = false;
    if (!this.lid || this.lid.parent !== this.cottage) {
      this.lid = this.cottage.getObjectByName(COTTAGE_LID) ?? null;
      fresh = true;
    }
    const lid = this.lid;
    const p = this.peek.lid;
    const up = this.peek.lift > 0.004;
    if (lid) {
      lid.position.set(p.x, ROOF_Y + p.y, p.z);
      if (p.tilt > 0) lid.quaternion.setFromAxisAngle(this.tmp3.set(Math.cos(p.dir), 0, -Math.sin(p.dir)), p.tilt);
      else lid.quaternion.identity();
    }
    if (up === this.lidUp && !(fresh && up)) return;
    this.lidUp = up;
    lid?.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = !up;
    });
    this.atmosphere.setSmoke(this.cottage.visible && !up);
    this.winter.setScene({ ...this.winterScene, roof: this.winterScene.roof && !up });
  }

  /**
   * b10 (Mallow's house): what the house's timeline needs this frame (houseWorld.ts `HouseContext`), and the timeline.
   * Asleep inside where the stroll has no door spot (a form or a crowd that leaves none) it sleeps outside, as before.
   */
  private updateHouse(dt: number, input: DirectorInput): void {
    const c = this.houseCtx;
    const env = input.environment;
    const door = this.wander.doorSpot;
    c.view = input.view;
    c.stage = this.pet.stage;
    c.cottage = cottageShown(env) && !this.realms[env]?.hideCottage;
    c.sleepInside = !!input.sleepInside && input.asleep && !!door && !this.napping;
    c.reduced = input.reduced;
    c.lowStim = !!input.lowStim;
    c.cinematic = !!input.cinematic || this.cine.active;
    c.busy = this.step.active || alongHome(input) || togetherHome(input) || this.napping || this.care.showing || this.sunshine.active;
    // (asleep where it doesn't sleep inside — the choice is outside, or no door here: a visit ends, it comes out and goes
    // to bed at home as before)
    c.bedtime = input.asleep && !c.sleepInside;
    c.tour = input.roam === false;
    c.rain = input.weather?.kind === 'rain';
    c.snap = this.time < 1.2;
    c.night = this.night;
    // (b11: someone looking inside: Mallow is drawn in its house while the lid is up; a visit waits for them)
    c.peek = this.peek.lift;
    c.peekOpen = this.peek.open;
    const f = this.house.update(dt, c, this.wander.frame.atDoor);
    // (inside already — the app opened with it asleep in there: it is simply at its door, out of sight)
    if (f.phase === 'inside' && !this.wander.frame.atDoor && !input.reduced) this.wander.placeAtDoor();
  }

  /** QA: reseed the strolls and (b10) the house's dice (a knock at the door becoming a visit), so a run repeats. */
  seedStrolls(seed: number): void {
    this.wander.seed(seed);
    this.house.visit.seed(seed);
  }

  /** QA: walk to a named spot now (wander.ts walkTo); b10: a scripted walk's knock at the door never becomes a visit. */
  walkTo(id: string): boolean {
    this.house.quietDoor = true;
    return this.wander.walkTo(id);
  }

  /**
   * b10 (Mallow's house): a knock on the cottage (a tap on it, or the app's Knock button: both emit `house:knock`;
   * scene/houseBridge.ts). On a visit Mallow comes out and waves; asleep inside, the door swings wider and a few "z"s drift out; outside,
   * the door rattles and Mallow turns to it.
   */
  knock(): KnockAnswer {
    const reduced = !!this.lastIn?.reduced;
    const answer = this.house.knock(reduced);
    if (answer === 'rattle' && !reduced && this.house.frame.phase === 'out') {
      const P = this.pet.root.position;
      const d = doorAt(0.9);
      this.wander.interrupt();
      this.wander.faceToward(Math.atan2(d.x - P.x, d.z - P.z));
    }
    return answer;
  }

  /** Rebuild the walk map when the place, season, year trees, visitors, form or bed change; run the brain; place the rig. */
  private updateWander(dt: number, input: DirectorInput) {
    const env = input.environment;
    // (realms keep their own look: only winter's snowman stands there; the year trees stand wherever the cottage pad shows)
    const season = this.realms[env] && input.season !== 'winter' ? null : (input.season ?? null);
    const grove = this.realms[env]?.hideCottage ? 0 : (input.moments?.grove.length ?? 0);
    const week = input.week ?? NO_WEEK;
    let blooms = 0;
    for (const d of week) if (d) blooms += 1;
    const stage = this.pet.stage;
    // flavor pass (watch): Watch mode adds a spot to sit and watch the snail from (walkMap.ts `watchSnail`)
    const watchSnail = !!input.watching && input.view === 'home' && this.visitors.shown.includes('snail');
    // (moment, b4 r2: on phones, spots are judged along the phone camera's own line of sight to the face — home's
    // phone shot turns a little left and looks down more steeply — so no prop stands in front of the face there)
    const sight = this.phoneSight(input.aspect < 0.95);
    const key = `${env}|${season}|${grove}|${this.visitors.shown.join('+')}|${stage}|${blooms > 0 ? 1 : 0}|${this.decor.walkKey}|${this.islands.walkKey}|${watchSnail ? 'w' : ''}|${sight ? `${sight.dx.toFixed(2)},${sight.face.toFixed(2)}` : ''}`;
    if (key !== this.walkKey) {
      this.walkKey = key;
      const g = gaitFor(stage);
      this.wander.setStage(stage);
      const pieces = [...(this.realms[env] ? [] : this.treePieces), ...(cottageShown(env) ? this.cottagePieces : []), ...(this.envPieces[env] ?? [])];
      this.wander.setMap(buildWalkMap({ env, season, grove, visitors: visitorPlaces(this.visitors.shown), pieces, bedBlooms: blooms, body: g.body, crown: g.crown, decor: this.decor.walk(env), ...this.islands.walkInput(), watchSnail, sight }));
    }
    const P = this.pet.root.position;
    const c = this.wantCtx;
    c.stage = stage;
    c.view = input.view;
    c.reduced = input.reduced;
    c.cinematic = !!input.cinematic || this.cine.active;
    // (flavor pass, watch: a Watch-mode nap goes home like bedtime)
    c.asleep = input.asleep || this.napping;
    // (focus batch: no strolls while it works alongside a quick timer: it walks home and stays; b7: nor while together)
    c.roam = alongHome(input) || togetherHome(input) ? false : input.roam;
    c.force = input.wander ?? null;
    c.preview = input.preview;
    const w = this.wanderIn;
    w.want = this.wantNow = wanderWant(c);
    // b10 (Mallow's house): going in, inside and coming out, it walks to the cottage door and holds there (a snap or a
    // cinematic's glide still come first; QA's "no strolls" isn't a snap for this: the door isn't a stroll)
    const qaStill = w.want === 'snap' && c.force === 'off' && !c.reduced && c.view !== 'onboarding' && c.stage > 0;
    if (this.house.frame.wantDoor && w.want !== 'glide' && (w.want !== 'snap' || qaStill)) w.want = this.wantNow = 'door';
    // (moment, b4 r2: day one — the first-run tour has just ended on Home: it stays home facing you a good while, and
    // strolls that keep facing you after that: wander.ts `welcome`)
    if (this.lastRoam === false && input.roam === true && input.view === 'home') this.wander.welcome();
    if (input.roam !== undefined) this.lastRoam = input.roam;
    // (moment, b4 r2: while "Show me where" holds a framing it stays where it is — no stroll into the shot)
    w.busy = this.pet.busy || this.islandFocus.active;
    w.night = this.night;
    // flavor pass (watch): it potters while watched (pet/watchPotter.ts): shorter rests, longer visits, its own picks
    // (b7 energy: on a low day it takes it slow on Home and in the Garden: longer rests, shorter visits, one spot at a time)
    w.tempo = input.watching && input.view === 'home' ? WATCH_TEMPO : input.lowEnergy && (input.view === 'home' || input.view === 'garden') ? SLOW_TEMPO : null;
    // it faces the viewer: the camera on Home and in the Garden, straight ahead elsewhere (the Studio orbits)
    const cam = this.camera.position;
    const face = input.view === 'home' || input.view === 'garden' ? Math.atan2(cam.x - P.x, cam.z - P.z) : 0;
    // (moment, b4 r2: the tiny-step moment's close glance at a plant isn't "you": it keeps facing where the Home
    // camera stands, so it turns back to you, not to the plant's side, when the glance returns)
    if (!this.step.glancing) this.faceHome = face;
    w.faceHeading = this.step.glancing ? this.faceHome : face;
    const f = this.wander.update(dt, w);
    P.set(f.x, groundHeight(f.x, f.z), f.z);
    // the contact shadow lies on the slope under it
    const e = 0.12;
    this.pet.setGroundNormal(groundHeight(f.x - e, f.z) - groundHeight(f.x + e, f.z), 2 * e, groundHeight(f.x, f.z - e) - groundHeight(f.x, f.z + e));
    this.pet.setHeading(f.heading);
    this.pet.setLocomotion(f.stepping, f.moving, f.phase, f.pace, f.turnRate);
    this.pet.setLookWeight(f.lookWeight);
    this.pet.setChatter(f.chatter);
    // (b10: now and then the knock at the cottage door becomes a short visit inside: houseWorld.ts maybeVisit)
    if (f.activity === 'knock' && f.spot === 'door' && this.house.maybeVisit(this.houseCtx)) this.wander.interrupt();
    else if (f.activity) this.pet.playActivity(f.activity, f.hold);
    if (f.greet) this.visitors.react(f.greet);
    // the cinematic's pull home leaves a faint trail of sparkles
    if (f.glide >= 0 && f.glide < 0.9 && !input.reduced && Math.random() < dt * 24) {
      const p = this.tmp2.set(P.x + (Math.random() - 0.5) * 0.4, P.y + 0.2 + Math.random() * this.pet.height * this.stageScale() * 0.6, P.z);
      this.vfx.emit('sparkle', p, this.tmp3.set(0, 0.3, 0), { color: ['#ffffff', '#fff1b8', '#c9f0ff'], size: 0.08, life: 0.7 });
    }
  }

  /**
   * QA: the companion's silhouette on screen (normalized 0..1, y down) — its feet, crown top and widest sides, from
   * its height, body radius and crown span (gait.ts), projected with the live camera. Computed on demand only.
   */
  petBox() {
    const P = this.pet.root.position;
    const g = gaitFor(this.pet.stage);
    const h = this.pet.height * this.stageScale();
    const right = this.tmp3.setFromMatrixColumn(this.camera.matrixWorld, 0).setY(0).normalize();
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;
    const levels: [number, number][] = [
      [0, g.body],
      [Math.min(h, 0.6), g.body],
      ...g.crown.map((r, j) => [Math.min(h, 0.75 + 0.25 * j + 0.125), r] as [number, number]),
      [h, 0.1],
    ];
    for (const [y, r] of levels) {
      for (const side of [-1, 1]) {
        const v = this.tmp2.copy(P).addScaledVector(right, side * r);
        v.y += y;
        v.project(this.camera);
        const sx = (v.x + 1) / 2;
        const sy = (1 - v.y) / 2;
        x0 = Math.min(x0, sx);
        x1 = Math.max(x1, sx);
        y0 = Math.min(y0, sy);
        y1 = Math.max(y1, sy);
      }
    }
    return { left: +x0.toFixed(4), right: +x1.toFixed(4), top: +y0.toFixed(4), bottom: +y1.toFixed(4) };
  }

  /** flavor pass (watch): what the companion is up to while watched (Watch mode's lines follow it; asleep = 'nap'). */
  watchDoing(): WatchDoing {
    if (this.napping || this.pet.getBase() === 'sleep') return 'nap';
    const f = this.wander.frame;
    if (f.state === 'walk') return 'walk';
    if (f.state === 'activity' && f.spot === 'pond') return 'pond';
    if (f.state === 'activity' && (f.spot === 'greet-snail' || f.spot === 'watch-snail')) return 'snail';
    const clip = this.pet.clip;
    return clip === 'sky' ? 'sky' : clip === 'sit' ? 'sit' : null;
  }

  /** flavor pass (watch): diagnostics for Watch mode — the drift, the follow, naps, and what it's doing. */
  watchInfo() {
    const p = this.camera.position;
    return {
      ...this.watchCam.info(),
      camera: { x: +p.x.toFixed(4), y: +p.y.toFixed(4), z: +p.z.toFixed(4) },
      followShare: +this.watchCam.followShare(this.camera.aspect < 0.95).toFixed(3),
      potter: this.watchPotter.info(),
      doing: this.watchDoing(),
    };
  }

  /** moment batch: a checked habit's plant grows in the tiny-step moment (plantsBridge, the frame after the check). */
  stepPlant(habitId: string, stageUp: boolean): boolean {
    const i = this.lastIn;
    if (!i || i.view !== 'home') return false;
    return this.step.plant(this, habitId, stageUp, { band: i.band ?? null, portrait: i.aspect < 0.95, tour: i.roam === false, reduced: i.reduced, lowStim: !!i.lowStim });
  }

  /** QA / diagnostics: the island decor standing in this place. */
  decorInfo() {
    return this.decor.info();
  }

  /** QA / diagnostics: what the companion is up to on its stroll. */
  wanderInfo() {
    const f = this.wander.frame;
    return {
      want: this.wantNow,
      state: f.state,
      spot: f.spot,
      x: +f.x.toFixed(3),
      z: +f.z.toFixed(3),
      heading: +f.heading.toFixed(3),
      atHome: f.atHome,
      clip: this.pet.clip,
      // (b7 energy: a slow day's tempo is in use)
      slow: this.wanderIn.tempo === SLOW_TEMPO,
      spots: this.wander.walkMap.spots.map((s) => s.id),
      follow: { x: +this.follow.x.toFixed(3), z: +this.follow.z.toFixed(3) },
      // (moment, b4 r2: day one's welcome after the tour — facing first, and the rest at home still to go)
      ...this.wander.welcomeInfo,
    };
  }

  /**
   * The cinematic's "magic hour": an evolution shifts the sky toward a deep violet twilight while it charges (0.4 of it
   * stays through the reveal). (b4 light) The hatch is the first impression, so it stays bright: half that while the
   * seed charges (the sparkles still read), clearing in 0.8 s after the swap.
   */
  private cinematicDim(): number {
    const c = this.cine;
    if (!c.active) return 0;
    if (c.kind === 'hatch') return c.swapped ? 0.5 * Math.max(0, 1 - (c.t - 1.5) / 0.8) : 0.5 * Math.min(1, c.t / 0.8);
    return Math.min(1, c.t / 0.8) * (c.greeted || c.revealed ? 0.4 : 1);
  }

  /** b11 looks: how dark the world is now (0 day … 1 night; the night look shows from rules/looks.ts NIGHT_LOOK_AT). */
  get nightNow(): number {
    return this.night;
  }

  /** (b4 r2, light) The hour the world shows (the first morning and its ease included): the greeting follows it. */
  get shownHour(): number {
    return this.hourSmoothed;
  }

  /** (b4 r2, light) Whether the first morning (or its ease into the real hour) is showing. */
  get firstLightActive(): boolean {
    return this.firstLight > 0;
  }

  /** (b4 light) QA: force the first morning on ('on'), off ('off'), or follow the view ('auto'). */
  forceFirstLight(v: string | undefined) {
    this.firstLightForced = v === 'on' || v === '1' ? 1 : v === 'off' || v === '0' ? 0 : null;
  }

  /** (b7 morning) Diagnostics: the day's weather and each kind's weight, the sky's share, the reveal's beat and reactions. */
  weatherInfo() {
    return { ...this.weather.info(), skyBeat: this.skyBeat.active, lawnBeat: this.skyBeat.lawn, morning: this.morning.info() };
  }

  /** (b4 light) Diagnostics: the grade this frame (first morning, hour shown, bands, post, lamps, frost, lights). */
  gradeInfo() {
    const p = this.palette;
    const r3 = (v: number) => +v.toFixed(3);
    return {
      firstLight: r3(this.firstLight),
      hour: r3(this.hourSmoothed),
      band: mainBand(p.bands),
      bands: { dawn: r3(p.bands.dawn), day: r3(p.bands.day), golden: r3(p.bands.golden), dusk: r3(p.bands.dusk), night: r3(p.bands.night) },
      saturation: r3(GRADE_POST.saturation),
      bloom: r3(GRADE_POST.bloom),
      lamps: r3(p.lamps),
      frost: r3(SEASON_UNIFORMS.uFrost.value),
      night: r3(p.night),
      key: { color: '#' + this.sun.color.getHexString(), intensity: r3(this.sun.intensity) },
      fill: { color: '#' + this.fill.color.getHexString(), intensity: r3(this.fill.intensity) },
      rim: { color: '#' + this.rim.color.getHexString(), intensity: r3(this.rim.intensity) },
      hemi: { sky: '#' + this.hemi.color.getHexString(), ground: '#' + this.hemi.groundColor.getHexString(), intensity: r3(this.hemi.intensity) },
      fog: { color: '#' + p.fog.getHexString(), near: r3(p.fogNear), far: r3(p.fogFar) },
      // (b4 r2) the sky dome's own colours and the far cloud banks' strength
      sky: { top: '#' + p.skyTop.getHexString(), horizon: '#' + p.skyHorizon.getHexString(), below: '#' + p.skyBelow.getHexString(), cloud: '#' + p.cloud.getHexString(), cloudShade: '#' + p.cloudShade.getHexString() },
      hero: { light: '#' + PET_GLOBALS.uLightColor.value.getHexString(), ambient: '#' + PET_GLOBALS.uAmbient.value.getHexString(), rim: '#' + PET_GLOBALS.uHeroRim.value.getHexString() },
    };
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
    // (one reused vector: no allocation per frame)
    const dir = this.sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el) * 0.6 + 0.4).normalize();
    // Sky disc sits behind the island so it reads in frame.
    u.uSunDir.value.set(dir.x * 0.6, Math.max(0.12, dir.y * 0.55), -1).normalize();
    this.sun.position.copy(dir).multiplyScalar(14);
    this.sun.target.position.set(0, 0, 0);
    this.sun.color.copy(p.sun);
    this.sun.intensity = p.sunIntensity * 1.8 * (1 - dim * 0.6);
    this.hemi.color.copy(p.hemiSky);
    this.hemi.groundColor.copy(p.hemiGround);
    this.hemi.intensity = p.hemiIntensity * 2.15 * (1 - dim * 0.55);
    // (b4 light) the grade's fill (cool against a warm key: shaded sides fall blue-violet, not grey) and a rim from
    // behind the island, a little to the sun's side (it follows the camera round, so it always backs the scene)
    this.fill.position.set(-dir.x * 8, 4, 8);
    this.fill.color.copy(p.fill);
    this.fill.intensity = p.fillIntensity * (1 - dim * 0.5);
    const fwd = this.camera.getWorldDirection(this.tmp3).setY(0);
    if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, -1);
    fwd.normalize();
    this.rim.position.set(fwd.x * 10 + dir.x * 3, 6.5, fwd.z * 10);
    this.rim.color.copy(p.rim);
    this.rim.intensity = p.rimIntensity * (1 - dim * 0.5);
    const scene = this.root.parent as THREE.Scene | null;
    if (scene) {
      if (!scene.fog) scene.fog = new THREE.Fog(p.fog.getHex(), 14, 46);
      const fog = scene.fog as THREE.Fog;
      fog.color.copy(p.fog);
      fog.near = p.fogNear;
      fog.far = p.fogFar;
    }
    // (b4 light) the post grade for this frame (WorldCanvas copies it into the post chain)
    GRADE_POST.saturation = p.saturation;
    GRADE_POST.bloom = p.bloom;
    CLOUD_UNIFORMS.uCloud.value.copy(p.cloud).multiplyScalar(1 - dim * 0.5);
    CLOUD_UNIFORMS.uCloudShade.value.copy(p.cloudShade).multiplyScalar(1 - dim * 0.5);
    this.atmosphere.setNight(p.night);
    // Pet toon lighting follows the same key light, in view space.
    PET_GLOBALS.uLightDirV.value.copy(dir).transformDirection(this.camera.matrixWorldInverse).lerp(PET_STUDIO_LIGHT, 0.75).normalize();
    // (b4 light) Mallow's hero light: its key and fill take only the grade's `heroTint` of the hour's colour (the rest
    // is neutral white), so its sticker colours stay true at every hour — the Sprout was olive at dusk when it took
    // 55–80% of the orange dusk light — and a soft rim of the hour's light keeps it part of the scene. It still dims a
    // little at night, where the shader's moonlight rim keeps its ink readable.
    const n = p.night;
    PET_GLOBALS.uLightColor.value
      .copy(PET_WHITE)
      .lerp(p.petLight, p.heroTint)
      .multiplyScalar((1 - 0.28 * n) * (1 - dim * 0.15));
    // basking in the Sunshine care moment: a warmer, brighter key while the beam shines
    const bask = this.sunshine.glow;
    if (bask > 0) PET_GLOBALS.uLightColor.value.lerp(SUN_BASK, 0.22 * bask).multiplyScalar(1 + 0.12 * bask);
    // (its shade side takes more of the moonlit blue at night: it sits in the night scene, the lit side keeps its hue)
    PET_GLOBALS.uAmbient.value.copy(PET_AMBIENT_NEUTRAL).lerp(p.petAmbient, Math.min(1, p.heroTint * 1.6 + 0.25 * n));
    PET_GLOBALS.uHeroRim.value.copy(p.heroRim).multiplyScalar(p.heroRimIntensity * (1 - dim * 0.5));
    PET_GLOBALS.uNight.value = n;
    // the glass form reflects this sky
    PET_GLOBALS.uSkyTop.value.copy(u.uTop.value);
    PET_GLOBALS.uSkyHorizon.value.copy(u.uHorizon.value);
    // Practical lights (b4 light: the grade lights them from dusk — winter's dusk is warm windows and a lit lantern)
    const lit = Math.max(THREE.MathUtils.smoothstep(p.night, 0.15, 0.7), p.lamps);
    for (const l of this.lanterns) {
      l.pane.emissiveIntensity = 0.25 + lit * 2.4;
      (l.glow.material as THREE.SpriteMaterial).opacity = lit * 0.7;
    }
    // Winter: the cottage window glows warm all day, and a light frost lifts the lawn (less at night).
    // b10 (Mallow's house): while Mallow is inside, a soft warm light by day and a brighter one at night (the bloom
    // catches it), easing in once it is through the door and out once it has gone (houseVisit.ts glow)
    const inside = this.house.frame.glow;
    this.cottageWindow.emissive.copy(this.windowColor).lerp(this.windowWarm, Math.max(this.winterK, inside));
    this.cottageWindow.emissiveIntensity = 0.15 + Math.max(lit, this.winterK * 0.42) * 2.2 + inside * (0.85 + 1.6 * lit);
    // (b4 light: by the hour's frost, about half by day, so the lawn stays green under frosted tips)
    const frost = SEASON_UNIFORMS.uFrost.value * (1 - p.night * 0.6);
    this.grassMat.emissive.copy(FROST).multiplyScalar(frost);
    this.groundMat?.emissive.copy(FROST).multiplyScalar(frost * 0.6);
    for (const m of this.glowShrooms) m.emissiveIntensity = 0.5 + lit * 1.6 + 0.2 * Math.sin(this.time * 2);
  }

  private updateCareProps(dt: number) {
    // every care prop and effect plays where the companion actually stands
    const P = this.pet.root.position;
    // Light rays follow the charge (billboarded behind the companion, turning ~6°/s); none under reduced motion
    const c = this.cine;
    const swapAt = c.kind === 'evolve' ? 3.25 : 1.5;
    const rayStrength = c.active && !c.calm ? (c.swapped ? Math.max(0, 1 - (c.t - swapAt) / 1.4) : Math.min(1, c.t / 1.6)) : 0;
    this.rays.visible = rayStrength > 0.01;
    if (this.rays.visible) {
      const hh = this.pet.height * this.stageScale();
      this.rays.position.set(P.x, P.y + hh * 0.5, P.z - 0.35);
      this.rays.quaternion.copy(this.camera.quaternion);
      this.rays.rotateZ(this.time * THREE.MathUtils.degToRad(6));
      this.rays.scale.setScalar(0.7 + rayStrength * 0.8);
      (this.rays.material as THREE.MeshBasicMaterial).opacity = rayStrength * 0.18;
    }
    if (this.ringAnim >= 0) {
      this.ringAnim += dt;
      const k = this.ringAnim / 0.9;
      this.ring.visible = k < 1;
      this.ring.position.set(P.x, P.y + 0.03, P.z);
      this.ring.scale.setScalar(0.3 + k * 2.6);
      (this.ring.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.75;
      if (k >= 1) this.ringAnim = -1;
    }
  }

  private updateCinematic(dt: number, input: DirectorInput) {
    const c = this.cine;
    if (input.cinematic && !c.active) {
      Object.assign(c, {
        active: true,
        kind: input.cinematic.kind,
        t: 0,
        swapped: false,
        greeted: false,
        revealed: false,
        revealT: 0,
        calm: input.reduced,
        web: 0,
        from: input.cinematic.from,
        to: input.cinematic.to,
        startedAt: input.cinematic.startedAt,
      });
      this.pet.setBase('idle');
      this.pet.setFlashCap(c.calm || input.lowStim ? REDUCED_FLASH : 1); // calm: low stimulation never flashes
    }
    if (!input.cinematic && c.active) {
      c.active = false;
      this.pet.setCharge(0);
      this.pet.flash(0);
      this.pet.setFlashCap(1);
      this.endCrossfade();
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
      if (c.kind === 'hatch') {
        c.web = 0.85 + k * 0.6;
        this.pet.setCrack(c.web, 3);
      }
      this.pet.flash(Math.max(0, (c.t - (T.charge - 0.6)) / 0.6) * 0.95);
      // Converging stardust (none under reduced motion)
      // (it converges on the companion wherever it is: it may still be floating home)
      if (!c.calm && Math.random() < dt * (c.kind === 'evolve' ? 40 : 20)) {
        const P = this.pet.root.position;
        const a = Math.random() * Math.PI * 2;
        const r = 1.4 + Math.random() * 0.8;
        const h = this.pet.height * this.stageScale() * 0.5 + P.y;
        const p = this.tmp2.set(P.x + Math.cos(a) * r, h + (Math.random() - 0.5) * 1.2, P.z + Math.sin(a) * r);
        const v = this.tmp3.set(P.x, h, P.z).sub(p).multiplyScalar(1.3);
        this.vfx.emit('sparkle', p, v, { color: ['#ffffff', '#fff1b8', '#c9f0ff'], size: 0.1, life: 0.75 });
      }
      if (c.t >= T.swap) {
        c.swapped = true;
        if (c.calm) this.beginCrossfade(c.from, c.web);
        this.pet.build(c.to);
        this.currentStage = c.to;
        this.currentHat = undefined;
        if (c.calm) this.pet.setDissolve(0);
        this.pet.setCharge(c.calm ? 0 : 0.2);
        this.pet.flash(1);
        const themes: Record<number, string[]> = {
          1: ['#d8f5a8', '#ffffff', '#9fd47a'],
          2: ['#d8f5a8', '#fbf6d4', '#f4d977', '#ffffff'],
          3: ['#ffe27a', '#ffb3c7', '#fff6dc', '#a983e0'],
          4: ['#c9f0ff', '#88bcff', '#f0a0f6', '#ffffff'],
          5: ['#ffe27a', '#ffb3cc', '#c4e2f8', '#ffffff', '#cfa8f4'],
        };
        const colors = themes[c.to] ?? ['#ffffff'];
        const scale = this.stageScale();
        const P = this.pet.root.position;
        if (c.calm) {
          // six still sparkles around the new form (no burst, no shockwave)
          for (let i = 0; i < 6; i += 1) {
            const a = (i / 6) * Math.PI * 2 + 0.3;
            const y = this.pet.height * scale * (0.35 + 0.45 * ((i * 0.37) % 1));
            const p = new THREE.Vector3(P.x + Math.cos(a) * 0.62, P.y + y, P.z + Math.sin(a) * 0.3 + 0.25);
            this.vfx.emit('sparkle', p, new THREE.Vector3(), { color: colors, size: 0.12, life: 1.8 });
          }
        } else {
          const head = new THREE.Vector3(P.x, P.y + this.pet.height * scale * 0.5, P.z);
          this.vfx.burst('sparkle', head, { count: 46, color: colors, speed: 4.2, size: 0.2, life: 1.6, up: 0.3 });
          this.vfx.burst(c.to === 3 ? 'petal' : c.to <= 2 ? 'leaf' : 'sparkle', head, { count: 22, color: colors, speed: 3, size: 0.14, life: 2.4 });
          if (c.kind === 'hatch') {
            // Shell shards fly out (cream + mint speckled shell)
            this.vfx.burst('petal', head, { count: 18, color: ['#f6fce6', '#e4f3cc', '#9ccf72'], speed: 3.6, up: 0.6, size: 0.13, life: 1.6, gravity: -4, drag: 0.8 });
          }
          this.ringAnim = 0;
          (this.ring.material as THREE.MeshBasicMaterial).color.set(colors[0] ?? '#fff1c0');
        }
        this.onEvent?.({ type: 'cinematic-phase', phase: 'swap' });
      }
    } else {
      const s = c.t - T.swap;
      this.pet.flash(Math.max(0, 1 - s / 0.7));
      this.pet.setCharge(c.calm ? 0 : Math.max(0, 0.2 - s * 0.4));
      if (c.calm) {
        // reduced motion: no jump or twirl; the card follows the crossfade
        if (!c.revealed && s > CROSSFADE + 0.35) this.reveal();
      } else if (c.kind === 'hatch') {
        // the first reveal: a front-facing double hop, then a wave as the card arrives — never a twirl
        if (!c.greeted && s > 0.6) {
          c.greeted = true;
          this.pet.play('happy');
        }
        if (c.greeted && !c.revealed && s > 0.6 + 1.15) {
          this.pet.play('wave');
          this.reveal();
        }
      } else {
        if (!c.greeted && s > 0.9) {
          c.greeted = true;
          this.pet.play('celebrate');
        }
        // the card waits until the celebrate spin has ended and the new form faces the camera again
        if (c.greeted && !c.revealed && s > 0.9 + 1.35) this.reveal();
      }
    }
  }

  private reveal() {
    this.cine.revealed = true;
    this.cine.revealT = this.cine.t;
    this.onEvent?.({ type: 'cinematic-phase', phase: 'reveal' });
  }

  /** Reduced motion: keep the outgoing form as a ghost and dissolve it into the new one over CROSSFADE seconds. */
  private beginCrossfade(from: number, web: number) {
    this.endCrossfade();
    const ghost = new PetRig(from);
    ghost.setReducedMotion(true);
    ghost.setFormLook(this.pet.formLook, true); // (b11 looks: the outgoing form in the look worn)
    if (from === 0) ghost.setCrack(web, 3);
    ghost.root.position.copy(this.pet.root.position);
    ghost.root.scale.setScalar(STAGE_SCALE[from] ?? 0.85);
    ghost.setDissolve(0, true);
    this.root.add(ghost.root);
    this.ghost = ghost;
    this.fadeT = 0;
  }

  private updateCrossfade(dt: number) {
    if (!this.ghost || this.fadeT < 0) return;
    this.fadeT += dt;
    const k = Math.min(1, this.fadeT / CROSSFADE);
    this.ghost.setDissolve(k, true);
    this.pet.setDissolve(k);
    this.ghost.update(dt);
    if (k >= 1) this.endCrossfade();
  }

  private endCrossfade() {
    if (this.ghost) {
      this.root.remove(this.ghost.root);
      this.ghost.dispose();
      this.ghost = null;
    }
    if (this.fadeT >= 0) this.pet.setDissolve(1);
    this.fadeT = -1;
  }

  private lastView: StageView = 'hidden';

  private applyLensShift() {
    const e = this.camera.projectionMatrix.elements;
    e[8] = 1 - 2 * this.focus.x;
    e[9] = -(1 - 2 * this.focus.y);
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
  }

  /**
   * "Show me where" (lead, flavor pass): a find is a few centimetres across, so while the camera holds on one a few soft
   * sparkles rise from it (one small burst about every 1.2 s, four in all) and the eye lands on it. Reduced motion: they
   * stay where they appear; low stimulation: a third of them (VfxSystem). Tied to the request, never per frame.
   */
  private findSparkle(dt: number, reduced: boolean): void {
    const req = this.islandFocus.heldRequest;
    const t = this.islandFocus.heldTarget;
    if (req?.kind !== 'find' || !t) {
      this.sparkleFor = null;
      return;
    }
    if (req !== this.sparkleFor) {
      this.sparkleFor = req;
      this.sparkleT = 0;
      this.sparkleN = 0;
    }
    this.sparkleT += dt;
    if (this.sparkleN >= 4 || this.sparkleT < 0.9 + this.sparkleN * 1.2) return;
    this.sparkleN += 1;
    this.sparkleAt.set(t.x, (t.y ?? groundHeight(t.x, t.z)) + 0.05, t.z);
    this.vfx.burst('sparkle', this.sparkleAt, {
      count: 7,
      color: ['#fff6c8', '#ffe27a', '#ffffff', '#c9f0ff'],
      speed: reduced ? 0 : 0.45,
      up: reduced ? 0 : 1.6,
      gravity: 0,
      drag: 0.8,
      size: 0.07,
      life: 1.5,
      spread: 0.6,
      radius: 0.08,
    });
  }

  /** (b4 r3, arc) the Design studio's framing in the band its panel leaves (features/studio/studioFrame.ts) */
  private readonly studioFit = new StudioFit();

  private updateCamera(dt: number, input: DirectorInput) {
    const shot = VIEW_SHOTS[input.view] ?? VIEW_SHOTS.home;
    // ---- (b4 r3, arc) the Design studio frames the whole form in the free band its panel leaves (StudioScreen
    // publishes it, as Home and onboarding do): the crown, a hop's room and the widest leaves stay inside it, so the
    // panel never covers the face. A new form (or a fresh visit) is placed from the studio's own angle; a changed band
    // is glided to from the angle the person orbited to. Worked out again only when the band, the screen or the form
    // changes; nothing is allocated per frame. (The orbit's zoom range is 2.2 … 26: WorldCanvas.)
    if (this.orbit && input.view === 'studio' && input.band && this.controls) {
      const fit = this.studioFit;
      const g = gaitFor(this.pet.stage);
      const halfWidth = Math.max(g.body, g.crown[0] ?? 0, g.crown[1] ?? 0, g.crown[2] ?? 0, g.crown[3] ?? 0);
      fit.update(input.band, input.aspect, shot.fov, Math.max(0.9, this.pet.height * this.stageScale()), halfWidth, 2.3, 25.5);
      // (refitStudio clears studioStage once the orbit controls are there, so a fresh visit is placed too)
      const fresh = this.lastView !== 'studio' || this.studioStage !== this.pet.stage;
      this.studioStage = this.pet.stage;
      if (fresh) this.camera.fov = shot.fov;
      if (fit.place(fresh, dt, input.reduced, this.camera.position, this.controls.target, shot.offset, !!input.lowStim)) this.controls.update();
      this.lastView = 'studio';
      this.focus.lerp(this.focusV.set(fit.shot.fx, fit.shot.fy), input.reduced ? 1 : 1 - Math.exp(-dt * 3));
      this.camera.updateProjectionMatrix();
      this.applyLensShift();
      return;
    }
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
      this.focus.lerp(this.focusV.set(0.5, portrait ? 0.4 : 0.36), 1 - Math.exp(-dt * 3));
      this.camera.updateProjectionMatrix();
      this.applyLensShift();
      return;
    }
    this.lastView = input.view;
    const portrait = input.aspect < 0.95;
    const fit = portrait ? Math.min(2.0, Math.pow(0.95 / Math.max(0.35, input.aspect), 0.62)) : 1;
    const target = this.tmp.set(shot.target[0], shot.target[1], shot.target[2]);
    const offset = this.offsetV.set(shot.offset[0], shot.offset[1], shot.offset[2]).multiplyScalar(fit);
    if (input.view === 'home' || input.view === 'studio' || input.view === 'focus') {
      // Bigger evolved forms get a touch more room.
      const grow = 1 + Math.max(0, this.pet.stage - 1) * 0.045;
      offset.multiplyScalar(grow);
      target.y *= grow;
    }
    // Focus point on screen (UI-aware): portrait keeps the pet above the sheet; wide screens leave room for the side panel.
    let fx = 0.5;
    let fy = 0.5;
    if (input.view === 'home' && portrait && input.band) {
      // ---- b4/home: the phone Home framing (cameraFit.ts phoneHomeShot). The free band now runs from under the
      // message lane to the Today sheet's one-row peek; the companion takes a modest share of it and the place's
      // landmark comes into view beside it (the companion a little left of centre, the camera turned a little left).
      const h = Math.max(0.8, this.pet.height * this.stageScale());
      const s = this.phoneHome(input.band, input.aspect, h, shot.fov);
      offset.copy(PHONE_DIR).applyAxisAngle(Y_AXIS, THREE.MathUtils.degToRad(s.yawDeg)).setLength(THREE.MathUtils.clamp(s.dist, 3.4, 24));
      target.y = h * 0.46;
      fx = s.fx;
      fy = s.fy;
    } else if ((input.view === 'home' || input.view === 'focus') && input.band) {
      // Fit the companion inside the free band the UI leaves (between HUD and sheet/panel).
      const b = input.band;
      fx = (b.left + b.right) / 2;
      fy = b.top + (b.bottom - b.top) * 0.56;
      const h = Math.max(0.8, this.pet.height * this.stageScale());
      // (b7 fix-layout: wide views never take more than 0.8 of the band: on a phone held sideways the band is a fifth of
      // the screen, and a third of the screen's height put Mallow's face behind the Today peek; a desktop's is unchanged)
      const frac = portrait ? Math.max(0.13, (b.bottom - b.top) * 0.46) : Math.min(0.3, (b.bottom - b.top) * 0.8);
      const dist = h / (2 * frac * Math.tan(THREE.MathUtils.degToRad(shot.fov / 2)));
      offset.setLength(THREE.MathUtils.clamp(dist, 3.4, 15));
      target.y = h * 0.46;
      // (b10: wide screens keep the bigger cottage's roof clear of the care dock: WIDE_DOCK_SHIFT_MAX)
      if (!portrait && input.view === 'home') fx -= this.dockClear(b.right, target, offset, shot.fov, input.aspect, fx);
    } else if (input.view === 'home') {
      fx = portrait ? 0.5 : 0.38;
      fy = portrait ? 0.37 : 0.52;
      if (portrait) offset.multiplyScalar(1.1);
    } else if (input.view === 'onboarding') {
      // One steady dolly toward the seed as onboarding goes on (the old per-step hints pumped medium → wide →
      // close); phones look a little further down so the meadow, not the island's edge, fills the free band.
      // Desktop docks the card on the right, so the seed sits left of centre.
      const hint = input.cameraHint ?? 'medium';
      const progress = input.onboardingProgress;
      fx = portrait ? 0.5 : 0.36;
      fy = portrait ? (hint === 'wide' ? 0.2 : hint === 'close' ? 0.26 : 0.31) : hint === 'wide' ? 0.42 : 0.45;
      if (progress != null) {
        // (wide screens stop the push-in further out: the close-up filled the foreground with props — art audit)
        offset.multiplyScalar(onboardingZoom(progress, portrait ? ONBOARDING_ZOOM : ONBOARDING_ZOOM_WIDE));
        fy = portrait ? 0.26 : 0.44;
      } else if (hint === 'wide') {
        offset.multiplyScalar(portrait ? 2.1 : 1.8);
        target.y += 0.15;
      } else if (hint === 'close') {
        offset.multiplyScalar(0.84);
      }
      if (portrait) tiltDown(offset, PHONE_ONBOARDING_TILT);
      if (input.band) {
        // The seed's face sits at ~55% of the free band above the card, and the whole seed always fits inside it.
        const scale = this.stageScale();
        const faceY = this.pet.faceY * scale;
        const topY = this.pet.height * scale;
        const f = bandFocus(input.band, 0.55);
        fx = f.x;
        fy = f.y;
        target.set(0, faceY, 0);
        const minDist = minDistanceInBand({ band: input.band, focusY: fy, aimY: faceY, topY, bottomY: 0, fovDeg: shot.fov, margin: 0.03 });
        if (offset.length() < minDist) offset.setLength(minDist);
      }
    } else if (input.view === 'focus') {
      fy = portrait ? 0.33 : 0.42;
    } else if (input.view === 'garden') {
      fx = portrait ? 0.5 : 0.36;
      fy = portrait ? 0.3 : 0.48;
      // Island decor: the shelf's slot fills the frame (world/decor.ts)
      this.decor.frame(input.decor?.focus, target, offset, fit);
    } else if (input.view === 'studio') {
      fy = portrait ? 0.3 : 0.36;
    }
    // Islands: while an islet's reveal card is up, Home looks at the new islet, then glides back (islandsLayer.ts)
    const islandShot = this.islands.frame(input.view, portrait, target, offset, fx, fy);
    fx = islandShot.x;
    fy = islandShot.y;
    // plants: "Show me on the island" — while a request holds, its spot is framed instead (focusCamera.ts)
    // (moment, b4 r2: it frames the thing from a view the companion doesn't stand in, and never glides close by it)
    const fp = this.focusPet;
    fp.x = this.pet.root.position.x;
    fp.y = this.pet.root.position.y;
    fp.z = this.pet.root.position.z;
    fp.h = this.pet.height * this.stageScale();
    const fg = gaitFor(this.pet.stage);
    fp.r = fg.body;
    fp.crown = Math.max(fg.crown[0] ?? 0, fg.crown[1] ?? 0, fg.crown[2] ?? 0, fg.crown[3] ?? 0);
    fp.speed = fg.speed * ASIDE_PACE;
    // (b4 r3, moment: `rocks` — a find is framed where its line of sight clears the rim and stepping stones)
    const shown = this.islandFocus.frame(dt, { view: input.view, portrait, band: input.band ?? null, fov: shot.fov, cinematic: !!input.cinematic || this.cine.active, tour: input.roam === false, aspect: input.aspect, pet: fp, from: this.focusFrom, obstacles: this.wander.walkMap.obstacles, rocks: this.sightRocks }, target, offset, fx, fy);
    fx = shown.x;
    fy = shown.y;
    // (b7 morning) the morning reveal's sky beat: the view tilts up and pulls back, Mallow lower in the band (skyBeat.ts)
    const sl = this.skyLens;
    sl.x = fx;
    sl.y = fy;
    this.skyBeat.shape({ view: input.view, reduced: input.reduced, lowStim: input.lowStim, cinematic: !!input.cinematic || this.cine.active, watching: input.watching, aspect: input.aspect }, offset, sl);
    fx = sl.x;
    fy = sl.y;
    // (moment, b4 r2: a stroll under way stops where it is — no walking into the shot; and if no view clears the
    // companion, it steps aside, out of the frame, and looks at the thing from there)
    if (this.islandFocus.takeStart()) this.wander.halt();
    const aside = this.islandFocus.takeAside(this.wander.walkMap, fp);
    if (aside && this.wantNow === 'roam' && this.wander.stepAside(aside.x, aside.z, aside.face)) this.pet.play('step-turn');
    // moment batch: the tiny-step moment's glance at a plant off to the side (stepMoment.ts): a two-shot, ≤ 1.5 s
    const sc = this.stepCam;
    sc.band = input.band ?? null;
    sc.portrait = portrait;
    sc.fov = shot.fov;
    sc.aspect = input.aspect;
    sc.petHeight = this.pet.height * this.stageScale();
    // (moment, b4 r2: the glance's close shot keeps its line of sight clear of props and of the companion)
    sc.petRadius = gaitFor(this.pet.stage).body;
    // (b7 fix-layout) the HUD's real height on wide screens, Mallow's crown, and "Do it together" on a wide screen: the
    // glance keeps Mallow whole in the frame (stepMoment.ts petCap)
    sc.hud = input.band?.hud ?? null;
    sc.petCrown = gaitFor(this.pet.stage).crown;
    sc.keepPet = !portrait && togetherHome(input);
    sc.obstacles = this.wander.walkMap.obstacles;
    // (b4 r3, moment: where the glide starts, so the glance picks a way there and back that keeps the face from the HUD)
    sc.from = this.focusFrom;
    const glance = this.step.shapeCamera(dt, sc, target, offset, fx, fy);
    fx = glance.x;
    fy = glance.y;
    this.findSparkle(dt, input.reduced);
    // flavor pass (watch): Watch mode's slow drift bends the Home framing (watchCamera.ts); a cinematic overrides it
    const lens = this.watchLens;
    lens.x = fx;
    lens.y = fy;
    this.watchCam.shape(dt, input, this.pet.height * this.stageScale(), target, offset, lens);
    // (b7 marks) while a month replays, the whole island instead (cuts in and out behind the time-lapse's veil)
    this.timelapse.shape(input, shot.fov, target, offset, lens);
    // b11 (Mallow's house): a peek inside — a calm three-quarter view above the cottage (peekInside.ts)
    this.peek.shape(input, shot.fov, target, offset, lens);
    fx = lens.x;
    fy = lens.y;
    if (this.cine.active) {
      const c = this.cine;
      // (phones ease in twice as fast: the Today sheet leaves at once, and a slow push showed the island's underside)
      const k = input.reduced ? 1 : Math.min(1, c.t / (portrait ? 0.6 : 1.2));
      const ease = k * k * (3 - 2 * k);
      const h = this.pet.height * this.stageScale();
      // The camera reframes for the reveal card only once it has slid in (the far framing above the card shows the
      // island's underside where the card will be), and by then the hop is over. Onboarding already knows where its
      // card will rest (the band), so the hatch reframes at once (audit 2026-12-02: on short phones the reveal card
      // sat on the new Sprout's mouth for half a second).
      // (b4 r2 home: the evolution's reveal card on a phone's Home publishes its band the same way, `band.card`)
      const cardShot = input.view === 'home' && portrait && !!input.band?.card;
      const bandShot = (input.view === 'onboarding' && !!input.band) || cardShot;
      const revealLift = c.revealed && (bandShot || c.t - c.revealT > 0.4) ? 1 : 0;
      // frame the hop's highest point, not just the resting form (the leaves stay inside the frame); after the reveal
      // only a little room for an idle hop is kept
      const H = Math.max(0.8, h * (revealLift ? 1.2 : JUMP_ROOM));
      // (aimed at the companion itself: it may still be floating home when the charge begins)
      const P = this.pet.root.position;
      target.lerp(this.tmp2.set(P.x, P.y + H * 0.5, P.z), ease);
      const orbitA = input.reduced ? 0 : c.t * 0.12;
      // (y 0.85: a low camera filled the frame with the island's underside)
      const close = this.tmp3.set(Math.sin(orbitA) * 0.8, 0.85, 2.9 + h * 1.05).multiplyScalar(fit);
      let cfx = !portrait && revealLift ? 0.36 : 0.5;
      let cfy = portrait ? 0.36 - revealLift * 0.1 : 0.47;
      if ((input.view === 'onboarding' || cardShot) && input.band) {
        // the hatch: fit the hop inside the free band above the onboarding card (b4 r2: and the reveal above its card)
        const b = input.band;
        const f = bandFocus(b, 0.5);
        cfx = f.x;
        cfy = f.y;
        close.setLength(Math.max(close.length(), fitDistance(H, Math.min(0.5, (b.bottom - b.top) * 0.82), shot.fov)));
        // wide screens: as far back as the onboarding dolly ends there (the close-up filled the foreground with props)
        if (!portrait) close.multiplyScalar(ONBOARDING_ZOOM_WIDE[ONBOARDING_ZOOM_WIDE.length - 1]! / ONBOARDING_ZOOM[ONBOARDING_ZOOM.length - 1]!);
      } else if (portrait) {
        // Phones: keep the whole form (crown and hop included) in frame — ~50% of the view height while
        // charging, ~36% above the reveal card once it slides up.
        close.setLength(Math.max(close.length(), fitDistance(H, revealLift ? 0.36 : 0.5, shot.fov)));
      } else {
        // Wide screens: the hop's peak stays inside the frame too (Prism's diamond was cut at the top)
        close.setLength(Math.max(close.length(), fitDistance(H, 0.8, shot.fov)));
      }
      offset.lerp(close, ease);
      // Phones: reveal cards sit at the bottom. Wide screens: both the hatch card (onboarding docks its cards
      // right) and the evolution card dock right, so the new form is framed left of centre.
      fy = THREE.MathUtils.lerp(fy, cfy, ease);
      fx = THREE.MathUtils.lerp(fx, cfx, ease);
    }
    // gentle breathing sway (none under reduced motion, nor low stimulation: calm)
    if (!input.reduced && !input.lowStim) {
      offset.x += Math.sin(this.time * 0.13) * 0.12;
      offset.y += Math.sin(this.time * 0.21) * 0.05;
    }
    clampPitch(offset, MIN_PITCH);
    // (opening) the first-run establishing shot, or the returning settle, bends this framing (introCamera.ts)
    const lead = this.intro.shape(dt, input, this.pet.root.position, target, offset, this.camera);
    const desiredPos = this.tmp2.copy(target).add(offset);
    // reduced motion: framings snap instead of gliding; the hatch's reveal glides quickly, so the card never sits on
    // the new face
    const revealGlide = this.cine.active && this.cine.revealed && (input.view === 'onboarding' || !!input.band?.card) && this.cine.t - this.cine.revealT < 1.5;
    // b4 r2 (home): a card coming to rest on a phone's Home reframes quickly too, so it never sits on the face (its
    // leaving glides back calmly)
    const cardGlide = this.cardGlide(dt, input.view === 'home' && portrait && input.band?.card ? input.band.bottom : 0);
    // (moment batch: the tiny-step moment's glance glides fast, out and back within 1.5 s; b4 r3: Calm and reduced
    // motion's cut never glides — `step.snap`)
    const k = input.reduced || this.step.snap || this.timelapse.snap || this.peek.snap ? 1 : lead >= 0 ? lead : 1 - Math.exp(-dt * (revealGlide || cardGlide ? 7 : this.step.glancing ? 9 : 2.2));
    this.camPos.lerp(desiredPos, k);
    // (moment, b4 r2: "Show me where" — the look leads the glide there and back, so the companion slips out of the
    // frame while it is still small, never sweeping past the lens or under the care dock: focusCamera.ts LEAD_S)
    const kLook = this.islandFocus.leading && !input.reduced && lead < 0 ? Math.max(k, 1 - Math.exp(-dt * LOOK_RATE)) : k;
    this.camTarget.lerp(target, kLook);
    this.focus.lerp(this.focusV.set(fx, fy), kLook);
    // Home (and Focus) frame the companion wherever it strolls: the follow anchor is added on top of the view's
    // framing, so switching views still glides calmly and the framing never re-centres on small steps.
    this.updateFollow(dt, input);
    // (flavor pass, watch: Watch mode takes only part of the follow, so the camera strolls along rather than chasing)
    // (b11: nor while a peek frames the house: it eases out and back)
    const fw = this.followW * this.watchCam.followShare(portrait) * this.timelapse.followShare() * this.peek.followShare();
    this.followNow.copy(this.follow).multiplyScalar(fw); // (moment batch: the glance aims in this frame)
    this.camera.position.copy(this.camPos).addScaledVector(this.follow, fw);
    this.camera.lookAt(this.tmp2.copy(this.camTarget).addScaledVector(this.follow, fw));
    if (Math.abs(this.camera.fov - shot.fov) > 0.01) {
      this.camera.fov += (shot.fov - this.camera.fov) * k;
    }
    this.camera.updateProjectionMatrix();
    // Off-axis lens shift so the companion lands on the UI's chosen focus point.
    this.applyLensShift();
    // (b4 r3, moment: the lawn makes room for a close-up — the step moment's plant, or "Show me where"'s thing)
    const lawn = this.step.lawn.w > 0 ? this.step.lawn : this.islandFocus.lawn(this.camera.position);
    setLawnFocus(lawn.x, lawn.y, lawn.z, lawn.w);
  }

  /**
   * moment (b4 r2): the phone Home camera's line of sight to the companion's face (walkMap.ts `Sight`): its turn (the
   * phone shot's), its pitch, the face's height. Null on wide screens (the walk map's own front view). Reused object.
   */
  private phoneSight(portrait: boolean): { dx: number; dz: number; rise: number; face: number } | null {
    if (!portrait) return null;
    const v = this.sightV;
    const yaw = THREE.MathUtils.degToRad(this.phoneShot.yawDeg);
    v.dx = Math.sin(yaw);
    v.dz = Math.cos(yaw);
    v.rise = Math.tan(THREE.MathUtils.degToRad(PHONE_HOME.pitch));
    v.face = this.pet.faceY * this.stageScale();
    return v;
  }

  /** b4/home: the phone Home shot, worked out again only when the layout or the form changes (never per frame). */
  private phoneShot = { dist: 10, yawDeg: 0, fx: 0.5, fy: 0.5 };
  private readonly phoneShotFor = { top: -1, bottom: -1, left: -1, right: -1, aspect: -1, h: -1, card: false };
  private phoneHome(band: { top: number; bottom: number; left: number; right: number; card?: boolean }, aspect: number, h: number, fov: number) {
    const k = this.phoneShotFor;
    const card = !!band.card;
    if (k.top !== band.top || k.bottom !== band.bottom || k.left !== band.left || k.right !== band.right || k.aspect !== aspect || k.h !== h || k.card !== card) {
      Object.assign(k, { top: band.top, bottom: band.bottom, left: band.left, right: band.right, aspect, h, card });
      // (b4 r2: while a card rests under the band, Mallow alone, centred and bigger: cameraFit.ts PHONE_CARD)
      this.phoneShot = phoneHomeShot({ band, aspect, fovDeg: fov, petH: h, aimY: h * 0.46, dir: PHONE_DIR, landmark: HOME_LANDMARK }, card ? PHONE_CARD : undefined);
    }
    return this.phoneShot;
  }

  /**
   * b4 r2 (home): seconds left of a quick glide, started whenever a card comes to rest under the band on a phone's Home
   * or its band moves (`key`: the band's bottom while a card rests, 0 without one). Leaving glides back calmly.
   */
  private cardGlideLeft = 0;
  private cardGlideKey = 0;
  private cardGlide(dt: number, key: number): boolean {
    if (Math.abs(key - this.cardGlideKey) > 0.004) {
      if (key > 0) this.cardGlideLeft = 0.9;
      else this.cardGlideLeft = 0;
      this.cardGlideKey = key;
    }
    this.cardGlideLeft = Math.max(0, this.cardGlideLeft - dt);
    return this.cardGlideLeft > 0;
  }

  /** b4/home QA: the phone Home shot in use (distance, turn, where the companion sits on screen); null when none is. */
  phoneShotInfo() {
    const s = this.phoneShot;
    return this.phoneShotFor.h < 0 ? null : { dist: +s.dist.toFixed(3), yawDeg: s.yawDeg, fx: +s.fx.toFixed(4), fy: +s.fy.toFixed(4) };
  }

  /**
   * The Home framing's anchor follows the companion (cameraFit.ts followStep): it only pans once the companion is
   * FOLLOW.deadZone away from it (so small steps never pan), keeps it near the edge of that zone while it walks, and
   * once it has stood still for a moment settles back onto it, slowly. It blends in on Home and Focus and out elsewhere (and for cinematics,
   * which aim at the companion directly). Reduced motion: no glide (the companion is always home then anyway).
   */
  private updateFollow(dt: number, input: DirectorInput) {
    const P = this.pet.root.position;
    const f = this.follow;
    // (plants: it steps aside while "Show me on the island" frames something else)
    const want = (input.view === 'home' || input.view === 'focus') && !this.cine.active && !this.islandFocus.active ? 1 : 0;
    if (input.reduced) {
      f.copy(P);
      this.followW = want;
      this.followIdle = 0;
      return;
    }
    this.followW += (want - this.followW) * (1 - Math.exp(-dt * 2.2));
    const fr = this.wander.frame;
    this.followIdle = fr.moving || fr.state === 'turn' || fr.state === 'glide' ? 0 : this.followIdle + dt;
    // (flavor pass, watch: a looser follow while Watch mode's framing shows: watchCamera.ts)
    const portrait = input.aspect < 0.95;
    // (b10: while Mallow is inside the cottage the framing eases a little toward the house — its door's line, between
    // Mallow's spot by the door and the doorstep — rather than resting on an empty lawn: houseWorld.ts INSIDE_LOOK_D)
    const T = this.house.followTarget() ?? P;
    followStep(f, T.x, T.z, this.followIdle, dt, this.watchCam.followTuning(portrait) ?? (portrait ? FOLLOW : FOLLOW_WIDE));
    f.y += (T.y - f.y) * (1 - Math.exp(-dt * 2));
  }

  /**
   * b10 (Mallow's house): how far left of where it would stand (`fx`) wide screens' Home framing moves so the
   * landmark's eave — every place has its landmark on the cottage's spot; the bigger cottage's roof is the widest —
   * lands left of the care dock along the free band's right edge (`bandRight`), seen from the Home camera's own pose
   * (the follow anchor, `target` and `offset`). 0 when it is clear already; never more than WIDE_DOCK_SHIFT_MAX. No
   * allocation (24 points round the eave).
   */
  private dockClear(bandRight: number, target: THREE.Vector3, offset: THREE.Vector3, fov: number, aspect: number, fx: number): number {
    const cam = this.dockCam;
    if (cam.fov !== fov || cam.aspect !== aspect) {
      cam.fov = fov;
      cam.aspect = aspect;
      cam.updateProjectionMatrix();
    }
    const F = this.follow;
    const w = this.followW;
    cam.position.set(target.x + offset.x + F.x * w, target.y + offset.y + F.y * w, target.z + offset.z + F.z * w);
    cam.lookAt(target.x + F.x * w, target.y + F.y * w, target.z + F.z * w);
    cam.updateMatrixWorld();
    const gy = groundHeight(HOUSE.x, HOUSE.z) + EAVE_Y;
    const v = this.dockV;
    let right = -Infinity;
    for (let k = 0; k < 24; k += 1) {
      const a = (k / 24) * Math.PI * 2;
      v.set(HOUSE.x + Math.cos(a) * EAVE_R, gy, HOUSE.z + Math.sin(a) * EAVE_R).project(cam);
      // (in front of the camera only; the lens shift moves every point by the same share: its screen x is fx + x/2)
      if (v.z > -1 && v.z < 1) right = Math.max(right, fx + v.x / 2);
    }
    if (right === -Infinity) return 0;
    const dockL = bandRight - DOCK_W - 0.01;
    return THREE.MathUtils.clamp(right - dockL, 0, WIDE_DOCK_SHIFT_MAX);
  }

  /** Point-sprite scale for sparkles/VFX: drawing-buffer height / (2·tan(fov/2)). */
  setViewport(bufferHeight: number) {
    POINT_SCALE.value = bufferHeight / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
    // no sprite may grow past a tenth of the screen height (sparkles flying past the close cinematic camera)
    POINT_MAX.value = Math.max(24, bufferHeight * 0.1);
  }

  dispose() {
    this.step.dispose(); // (moment batch)
    this.pet.dispose();
    this.intro.dispose();
    this.islands.dispose();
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
