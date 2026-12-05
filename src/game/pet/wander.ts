/**
 * Wander brain — the companion's own little strolls around the island. Pure and seeded (no three.js, no clock):
 * the WorldDirector feeds it dt and a `want` each frame and places the rig where it says; unit tests drive it the
 * same way.
 *
 * Rhythm: mostly home. It rests there for ~10–28 s (now and then stretching, sitting or looking at the sky), sets
 * off at a calm 0.3–0.45 units/s to a spot on the walk map, spends 4–9 s there (smells the flowers, peeks into the
 * pond, looks at the sky, sits by the bench, waves at a visitor…), then goes on to one more spot (1 in 4) or comes
 * back home. Over a long while it is home more than half the time.
 * When it arrives somewhere it sometimes turns to look at you first.
 *
 * The director decides `want` every frame:
 *  - 'roam'  strolls are allowed (Home and Garden, awake, hatched, after the first-run tour).
 *  - 'home'  walk back if away, then stay put (bedtime: it sleeps once home; focus; a form preview; anywhere
 *            strolling isn't allowed).
 *  - 'glide' a cinematic is starting: float home in under a second, turning to face front, so the charge gathers
 *            on it where the cinematic expects it.
 *  - 'snap'  be home right now and hold still (reduced motion, onboarding and the hatch, the seed).
 * `interrupt()` (a tap, care, any reaction): it stops where it stands, turns to you, lingers a few seconds, then
 * carries on. It never sets off while a one-shot clip is playing (`busy`).
 *
 * Stepping forms move by whole steps (gait.ts): every walk and every turn on the spot ends on a planted foot and the
 * feet never slide, even when a move starts mid-step (an interrupt finishes the step it is in). Floaters ease.
 */
import type { VisitorId } from '@/game/rules/visitors';
import { HOME, planPath, walkable, type Activity, type Spot, type WalkMap } from '@/game/world/walkMap';
import { advance, gaitFor, isStepping, lifted, stepProgress, stepsFor, type Gait } from './gait';

// (b10, Mallow's house: `door` — walk to the cottage door and hold there, facing it, while it goes in, stays in and
// comes out: pet/houseVisit.ts; the `door` state is that hold)
export type WanderWant = 'roam' | 'home' | 'glide' | 'snap' | 'door';
export type WanderState = 'rest' | 'turn' | 'walk' | 'arrive' | 'activity' | 'linger' | 'glide' | 'door';

export interface WanderInput {
  want: WanderWant;
  /** A one-shot clip is playing (care, a trick, its own activity): never set off mid-clip. */
  busy: boolean;
  /** The heading that faces the viewer (the camera on Home/Garden; straight ahead elsewhere). */
  faceHeading: number;
  /** 0 by day … 1 at night: looking at the stars gets likelier. */
  night: number;
  /** flavor pass (watch): Watch mode's pottering tempo (pet/watchPotter.ts); absent = WANDER's own. */
  tempo?: WanderTempo | null;
}

/**
 * flavor pass (watch): how often it strolls and what it does. WANDER is Home's tempo; Watch mode passes its own in
 * `WanderInput.tempo` (pet/watchPotter.ts): shorter rests, longer visits, more second spots, and its own picks of
 * what to do at a spot or at home (null keeps the usual one).
 */
export interface WanderTempo {
  rest: readonly [number, number];
  firstRest: readonly [number, number];
  activity: readonly [number, number];
  chainChance: number;
  homeActChance: number;
  homeAct: readonly [number, number];
  vary?: (spot: Spot, rng: () => number, night: number) => Activity | null;
  homeActivity?: (rng: () => number, night: number) => Activity | null;
}

export interface WanderFrame {
  x: number;
  z: number;
  /** Facing (radians about +y; 0 faces +z, toward the Home camera). */
  heading: number;
  /** The gait is engaged — walking, or stepping round on the spot — and its phase (in steps). */
  stepping: boolean;
  phase: number;
  /** Travelling (not only turning). */
  moving: boolean;
  /** Turn rate (rad/s, signed): floaters bank into it. */
  turnRate: number;
  /** Cruise fraction 0..1 (0 when stopped). */
  pace: number;
  /** One-shot: an activity starts this frame, for `hold` seconds. */
  activity: Activity | null;
  hold: number;
  /** One-shot: it waves at this visitor now (the visitor hops back). */
  greet: VisitorId | null;
  /** How much the pointer may steer its gaze (0 while walking or busy with something). */
  lookWeight: number;
  /** The rig may play its own idle bits (a look around, a hop) only while resting at home. */
  chatter: boolean;
  atHome: boolean;
  /** b10: it stands at the cottage door, facing it, holding there (the `door` want). */
  atDoor: boolean;
  state: WanderState;
  /** The spot it is heading for or at (null: home). */
  spot: string | null;
  /** Cinematic glide progress 0..1 (−1 when not gliding). */
  glide: number;
}

/** What the app knows this frame that decides whether it may stroll (see `wanderWant`). */
export interface WantContext {
  /** Form (0 = the seed). */
  stage: number;
  /** Which screen the world is showing (stageStore.StageView). */
  view: string;
  reduced: boolean;
  /** A hatch or evolution cinematic is starting or playing. */
  cinematic: boolean;
  /** Asleep: tucked in or bedtime (rules/care.ts companionAsleep). */
  asleep: boolean;
  /** The app allows strolls (false until the first-run tour is done; it spotlights the companion). Default true. */
  roam?: boolean;
  /** QA override ('on' never beats reduced motion, sleep, a cinematic, focus or onboarding). */
  force?: 'on' | 'off' | null;
  /** Another form is being previewed in the Garden. */
  preview?: boolean;
}

/**
 * When it may stroll:
 *  snap  — be home and still now: the seed, onboarding and the hatch, reduced motion, QA `wander=off`
 *  glide — a cinematic is starting: float home so the charge and stardust gather on it
 *  home  — walk home if away, then stay: asleep / bedtime, focus, a Garden form preview, before the first-run
 *          tour ends; the Studio holds it home and still (snap) unless QA forces strolls on
 *  roam  — Home and Garden
 */
export function wanderWant(c: WantContext): WanderWant {
  if (c.stage <= 0 || c.view === 'onboarding' || c.reduced || c.force === 'off') return 'snap';
  if (c.cinematic) return 'glide';
  if (c.view === 'focus' || c.asleep) return 'home';
  if (c.view === 'studio') return c.force === 'on' ? 'roam' : 'snap';
  if (c.view === 'home' || c.view === 'garden') {
    if (c.force === 'on') return 'roam';
    return c.roam === false || (c.view === 'garden' && c.preview) ? 'home' : 'roam';
  }
  return 'home';
}

/** Small, fast, seedable PRNG (mulberry32). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TAU = Math.PI * 2;
/** Wrap an angle to (−π, π]. */
export function wrapAngle(a: number): number {
  let x = a % TAU;
  if (x <= -Math.PI) x += TAU;
  else if (x > Math.PI) x -= TAU;
  return x;
}

/** Tunables (seconds unless noted). */
export const WANDER = {
  rest: [10, 28] as const,
  /** The first rest on arriving (or after a cinematic / reduced motion): a moment at home before any stroll. */
  firstRest: [8, 14] as const,
  activity: [4, 9] as const,
  linger: [3, 5] as const,
  glance: [1.2, 2.0] as const,
  /** Chance to glance at the viewer on arriving somewhere. */
  glanceChance: 0.35,
  /** Chance to visit a second spot before heading home. */
  chainChance: 0.25,
  /** Chance of a small activity during a rest at home, and how long it lasts. */
  homeActChance: 0.45,
  homeAct: [4, 7] as const,
  /** At home within this distance (world units). */
  homeEps: 0.03,
  /** Faces the viewer within this angle (rad) without bothering to turn. */
  faceSlack: 0.35,
  /** At a spot it turns at most this far (rad) from what it came for toward the viewer. */
  faceBias: 0.6,
};

const HOME_ACTS: readonly Activity[] = ['stretch', 'sit', 'look'];
/** Floaters brake over this last stretch of a walk (world units). */
const FLOAT_BRAKE = 0.2;
/**
 * moment batch: the tiny-step moment's quick turn (seconds), the same for every gait. It happens off the ground: the
 * moment's clip lifts the body as it starts (game/pet/stepClips.ts), so the feet never slide.
 */
export const FAST_TURN_S = 0.22;
/** moment (b4 r2): stepping aside for "Show me where" goes this much faster than a stroll. */
export const ASIDE_PACE = 2;
/**
 * moment (b4 r2): day one — when the first-run tour ends it stays home facing you this long (seconds) before its
 * first stroll (`welcome`), and from then on, that session, strolls only where it still faces you: an activity that
 * faces within FACE_FIRST of you (after it turns your way as usual) and a way there that doesn't walk off straight
 * away from you (within FACE_FIRST_WAY).
 */
export const WELCOME_REST = [60, 80] as const;
export const FACE_FIRST = 1.75;
export const FACE_FIRST_WAY = 2.0;

type Then = 'walk' | 'arrive' | 'activity' | 'rest' | 'linger' | 'door';

interface Turn {
  from: number;
  delta: number;
  /** Stepping: phase at its start and end (an integer: a planted foot). Floating: duration and elapsed time. */
  phi0: number;
  phi1: number;
  dur: number;
  t: number;
  /** A quick reaction turn (tap/care): a faster cadence and bigger steps. */
  quick: boolean;
  /** moment batch: the tiny-step moment's turn: eased over FAST_TURN_S, off the ground (no steps). */
  fast: boolean;
  then: Then;
}

export class WanderBrain {
  x: number = HOME.x;
  z: number = HOME.z;
  heading = 0;
  private map: WalkMap;
  private gait: Gait;
  private rng: () => number;
  private state: WanderState = 'rest';
  private phi = 0;
  private path: { x: number; z: number }[] = [];
  private seg = 0;
  private segFrom = { x: 0, z: 0 };
  private segTo = { x: 0, z: 0 };
  private segLen = 0;
  private segDir = 0;
  private segPhi0 = 0;
  private segPhi1 = 1;
  private segS = 0;
  private segT = 0;
  private turn: Turn = { from: 0, delta: 0, phi0: 0, phi1: 1, dur: 0, t: 0, quick: false, fast: false, then: 'rest' };
  private dest: Spot | null = null;
  private resume: Spot | null = null;
  private homeAsap = false;
  private lastSpot: string | null = null;
  private strollSpots = 0;
  private restLeft = 0;
  private homeActAt = -1;
  private homeActHold = 0;
  private homeActLeft = 0;
  private activityLeft = 0;
  private greetAt = -1;
  private lingerLeft = 0;
  private glanceLeft = 0;
  private glideFrom = { x: 0, z: 0 };
  private glideT = 0;
  private glideDur = 1;
  private pace = 0;
  private lastTurnRate = 0;
  private lastWant: WanderWant = 'snap';
  private faceHeading = 0;
  /** moment (b4 r2): strolls only where it still faces you (day one, after the tour: `welcome`). */
  private faceFirst = false;
  /** b10: the `door` want is in force this frame (arriving at the door spot holds there rather than starting its knock). */
  private wantDoor = false;
  /** flavor pass (watch): the tempo in use (WANDER, or Watch mode's) and the night it was last told. */
  private tempo: WanderTempo = WANDER;
  private night = 0;
  readonly frame: WanderFrame = {
    x: HOME.x,
    z: HOME.z,
    heading: 0,
    stepping: false,
    phase: 0,
    moving: false,
    turnRate: 0,
    pace: 0,
    activity: null,
    hold: 0,
    greet: null,
    lookWeight: 1,
    chatter: true,
    atHome: true,
    atDoor: false,
    state: 'rest',
    spot: null,
    glide: -1,
  };

  constructor(map: WalkMap, stage: number, seed = 1) {
    this.map = map;
    this.gait = gaitFor(stage);
    this.rng = mulberry32(seed);
    this.restLeft = this.range(WANDER.firstRest);
  }

  // ------------------------------------------------------------------ control

  seed(seed: number): void {
    this.rng = mulberry32(seed);
  }

  get gaitNow(): Gait {
    return this.gait;
  }

  get walkMap(): WalkMap {
    return this.map;
  }

  /** The form changed (its gait and clearances): a walk in progress re-plans from where it stands. */
  setStage(stage: number): void {
    const g = gaitFor(stage);
    if (g === this.gait) return;
    this.gait = g;
    if (this.state === 'walk' || this.state === 'turn') this.replan();
  }

  /** A new walk map (place, season, visitors, form): re-plan the way ahead, or come straight home if it's gone. */
  setMap(map: WalkMap): void {
    this.map = map;
    if (this.atHome() && (this.state === 'rest' || this.state === 'turn')) return;
    // (b10: held at the cottage door: at the new map's door spot, or home if this place has none)
    if (this.state === 'door') {
      if (!this.placeAtDoor()) this.snapHome();
      return;
    }
    if (!walkable(map, this.x, this.z, 0.02)) {
      // the ground changed under it (a new place): it is simply home in the new place
      this.snapHome();
      return;
    }
    // (plants: a visit's own spot isn't on any map; it holds while it stays walkable)
    if (this.dest) this.dest = map.spots.find((s) => s.id === this.dest!.id) ?? (this.dest === this.visiting && walkable(map, this.dest.x, this.dest.z) ? this.dest : null);
    if (this.state === 'walk' || this.state === 'turn') this.replan();
    else if (this.state !== 'linger' && !this.dest) this.goHome();
  }

  /**
   * A tap, care or any reaction: stop, turn to the viewer, linger, then carry on. moment batch: `fast` is the
   * tiny-step moment's quick turn (FAST_TURN_S, off the ground), so it faces you within a third of a second.
   */
  interrupt(fast = false): void {
    if (this.state === 'glide') return;
    if (this.state === 'rest' || (this.state === 'turn' && this.turn.then === 'rest')) {
      this.restLeft = Math.max(this.restLeft, 6);
      this.homeActAt = -1;
      this.homeActLeft = 0;
      this.turnTo(this.faceHeading, 'rest', true, fast);
      return;
    }
    // on the way somewhere: carry on there afterwards; elsewhere decide again after lingering
    const walking = this.state === 'walk' || (this.state === 'turn' && this.turn.then === 'walk');
    this.resume = walking ? this.dest : null;
    this.lingerLeft = this.range(WANDER.linger);
    this.greetAt = -1;
    this.turnTo(this.faceHeading, 'linger', true, fast);
  }

  /**
   * moment batch: turn (quickly, off the ground) to `heading` where it stands — toward a habit's plant in the
   * tiny-step moment — and keep resting or lingering there. Only after a reaction has stopped it (rest, linger).
   */
  faceToward(heading: number): void {
    const then: Then | null = this.state === 'rest' || this.state === 'linger' ? this.state : this.state === 'turn' && (this.turn.then === 'rest' || this.turn.then === 'linger') ? this.turn.then : null;
    if (then) this.turnTo(heading, then, true, true);
  }

  /** moment batch: back to facing the viewer, quickly (after turning toward a plant). */
  faceViewerQuick(): void {
    this.faceToward(this.faceHeading);
  }

  /** QA: walk to a named spot now (`pond`, `door`, `greet-bunny`, `home`…; a prefix matches too). */
  walkTo(id: string): boolean {
    if (id === 'home') {
      this.strollSpots = 2;
      this.goHome();
      return true;
    }
    const spot = this.map.spots.find((s) => s.id === id) ?? this.map.spots.find((s) => s.id.startsWith(id));
    if (!spot) return false;
    this.strollSpots = 1;
    this.resume = null;
    return this.planTo(spot);
  }

  // plants: walk to a spot that isn't on the walk map (Mallow tends a habit's plant: world/plantTend.ts,
  // scene/plantsBridge.ts). Like `walkTo`: one visit and its activity, then home (or one more spot now and then). The
  // map may be rebuilt on the way (visitors, the week bed, a plant growing): the visit's spot holds while walkable.
  private visiting: Spot | null = null;
  visit(spot: Spot): boolean {
    this.visiting = spot;
    this.strollSpots = 1;
    this.resume = null;
    return this.planTo(spot);
  }

  /**
   * moment (b4 r2): day one's tour just ended — a long rest at home facing you (WELCOME_REST) before the first stroll,
   * and strolls that keep facing you from then on (this session).
   */
  welcome(): void {
    this.faceFirst = true;
    this.restLeft = Math.max(this.restLeft, this.range(WELCOME_REST));
    this.homeActAt = -1;
  }

  /** moment (b4 r2, QA): facing first (day one, after the tour), and the rest at home still to go (seconds). */
  get welcomeInfo(): { faceFirst: boolean; restLeft: number } {
    return { faceFirst: this.faceFirst, restLeft: +this.restLeft.toFixed(1) };
  }

  /** moment (b4 r2): a stroll under way stops where it is (a framing starts: nothing walks into the shot). */
  halt(): void {
    const walking = this.state === 'walk' || (this.state === 'turn' && this.turn.then === 'walk');
    if (walking) this.interrupt();
  }

  /**
   * moment (b4 r2): "Show me where" frames something the companion stands in front of — it steps aside to (x, z), out
   * of the frame, and looks toward the thing from there (`face`); then home or on as usual.
   */
  stepAside(x: number, z: number, face: number): boolean {
    return this.visit({ id: 'aside', x, z, face, activity: 'look', weight: 0 });
  }

  /**
   * b10 (Mallow's house): be at the cottage door now, facing it, holding there (the app opened with Mallow asleep
   * inside: no walk). False when this place has no door spot.
   */
  placeAtDoor(): boolean {
    const spot = this.map.spots.find((s) => s.id === 'door');
    if (!spot) return false;
    this.x = spot.x;
    this.z = spot.z;
    this.heading = spot.face;
    this.path = [];
    this.pace = 0;
    this.phi = Math.ceil(this.phi - 1e-6);
    this.dest = spot;
    this.resume = null;
    this.state = 'door';
    this.writeFrame();
    return true;
  }

  /** b10: the cottage door's spot on this walk map (null where the cottage doesn't stand). */
  get doorSpot(): Spot | null {
    return this.map.spots.find((s) => s.id === 'door') ?? null;
  }

  // ------------------------------------------------------------------ update

  update(dt: number, input: WanderInput): WanderFrame {
    const f = this.frame;
    f.activity = null;
    f.greet = null;
    f.hold = 0;
    this.faceHeading = input.faceHeading;
    // flavor pass (watch): a new tempo (Watch mode starting or ending) shortens a rest already under way
    const tempo = input.tempo ?? WANDER;
    if (tempo !== this.tempo) {
      this.tempo = tempo;
      if (this.state === 'rest') this.restLeft = Math.min(this.restLeft, this.range(tempo.firstRest));
    }
    this.night = input.night;
    const want = input.want;
    const step = Math.max(0, Math.min(dt, 0.1));

    if (want === 'snap') {
      if (!this.atHome() || this.state !== 'rest') this.snapHome();
      else this.heading = input.faceHeading;
    } else if (want === 'glide' || this.state === 'glide') {
      this.updateGlide(step, want);
    } else if (want === 'door') {
      this.homeAsap = false;
      this.updateDoor(step, input);
    } else {
      if (this.lastWant === 'snap' || this.lastWant === 'glide') {
        // back from a snap or a cinematic: a fresh moment at home before any stroll
        this.restLeft = Math.max(this.restLeft, this.range(this.tempo.firstRest));
      }
      this.homeAsap = want !== 'roam';
      this.updateState(step, want, input);
    }
    this.lastWant = want;
    this.writeFrame();
    return f;
  }

  /**
   * b10: the `door` want — walk to the door spot (unless a one-shot clip is playing), face the doorway, then hold there
   * (`door` state) until the want ends. With no door spot (no cottage here) it simply stays where it is.
   */
  private updateDoor(dt: number, input: WanderInput) {
    this.wantDoor = true;
    const spot = this.doorSpot;
    if (this.state === 'door') return;
    if (this.state === 'walk') {
      if (this.dest?.id !== 'door' && spot) {
        // (on the way somewhere else: head for the door instead, at the next planted foot)
        if (!isStepping(this.gait.kind) || this.phi - Math.floor(this.phi + 1e-6) < 1e-3) this.planTo(spot);
      }
      this.updateWalk(dt);
      return;
    }
    if (this.state === 'turn') {
      this.updateTurn(dt);
      return;
    }
    if (!spot || input.busy) return;
    if (Math.hypot(this.x - spot.x, this.z - spot.z) < WANDER.homeEps) {
      this.dest = spot;
      this.turnTo(spot.face, 'door', false);
      return;
    }
    if (!this.planTo(spot)) {
      // (no way there from here: the map changed under it) — be there, as if it had walked
      this.placeAtDoor();
    }
  }

  private updateState(dt: number, want: WanderWant, input: WanderInput) {
    switch (this.state) {
      case 'rest': {
        if (!this.atHome()) {
          this.goHome();
          break;
        }
        if (this.homeActLeft > 0) this.homeActLeft -= dt;
        const off = wrapAngle(this.faceHeading - this.heading);
        if (Math.abs(off) > WANDER.faceSlack && !input.busy && this.homeActLeft <= 0) {
          this.faceViewer('rest', false);
          break;
        }
        if (want !== 'roam' || input.busy) break;
        this.restLeft -= dt;
        if (this.homeActAt >= 0 && this.restLeft <= this.homeActAt) {
          this.homeActAt = -1;
          this.homeActLeft = this.homeActHold;
          this.frame.activity = this.pickHomeActivity(input.night);
          this.frame.hold = this.homeActHold;
          this.restLeft = Math.max(this.restLeft, this.homeActHold + 1);
        }
        if (this.restLeft <= 0 && this.homeActLeft <= 0 && !this.beginStroll()) this.restLeft = 5 + this.rng() * 5;
        break;
      }
      case 'turn':
        this.updateTurn(dt);
        break;
      case 'walk':
        this.updateWalk(dt);
        break;
      case 'arrive':
        if (want !== 'roam') {
          this.goHome();
          break;
        }
        this.glanceLeft -= dt;
        if (this.glanceLeft <= 0 && !input.busy) this.turnTo(this.activityFacing(), 'activity', false);
        break;
      case 'activity':
        this.activityLeft -= dt;
        if (this.greetAt >= 0) {
          this.greetAt -= dt;
          if (this.greetAt < 0 && this.dest?.visitor) this.frame.greet = this.dest.visitor;
        }
        if (input.busy) break;
        if (want !== 'roam') this.goHome();
        else if (this.activityLeft <= 0) this.next();
        break;
      case 'door':
        // (b10: done at the door — back out of the cottage, or a visit called off: home)
        this.goHome();
        break;
      case 'linger':
        if (input.busy) break;
        this.lingerLeft -= dt;
        if (want !== 'roam') {
          this.goHome();
          break;
        }
        if (this.lingerLeft > 0) break;
        if (this.atHome()) {
          this.startRest(false);
          this.restLeft = Math.max(this.restLeft, 6);
        } else if (!(this.resume && this.planTo(this.resume))) {
          this.next();
        }
        this.resume = null;
        break;
      default:
        break;
    }
  }

  // ------------------------------------------------------------------ decisions

  private range(r: readonly [number, number]): number {
    return r[0] + (r[1] - r[0]) * this.rng();
  }

  private atHome(): boolean {
    return Math.hypot(this.x - HOME.x, this.z - HOME.z) < WANDER.homeEps;
  }

  private pickHomeActivity(night: number): Activity {
    const own = this.tempo.homeActivity?.(this.rng, night);
    if (own) return own;
    const r = this.rng();
    const sky = 0.25 + 0.35 * night;
    if (r < sky) return 'sky';
    return HOME_ACTS[Math.min(HOME_ACTS.length - 1, Math.floor(((r - sky) / (1 - sky)) * HOME_ACTS.length))]!;
  }

  /** Settle at home; a fresh rest draws a new timer and maybe a small activity part-way through it. */
  private startRest(fresh: boolean) {
    this.state = 'rest';
    this.dest = null;
    this.resume = null;
    if (!fresh) return;
    this.strollSpots = 0;
    this.restLeft = this.range(this.tempo.rest);
    this.homeActAt = -1;
    this.homeActLeft = 0;
    if (this.rng() < this.tempo.homeActChance) {
      this.homeActHold = this.range(this.tempo.homeAct);
      this.homeActAt = this.restLeft * (0.3 + 0.4 * this.rng());
    }
  }

  /** Off to a spot (not the one just visited). False if none is reachable. */
  private beginStroll(): boolean {
    const choices = this.map.spots.filter((s) => s.id !== this.lastSpot && Math.hypot(s.x - this.x, s.z - this.z) > 0.35 && this.facesYouThere(s));
    for (let attempt = 0; attempt < 4 && choices.length; attempt += 1) {
      const total = choices.reduce((a, s) => a + s.weight, 0);
      let pick = this.rng() * total;
      let i = 0;
      for (; i < choices.length - 1; i += 1) {
        pick -= choices[i]!.weight;
        if (pick <= 0) break;
      }
      if (this.planTo(choices[i]!)) return true;
      choices.splice(i, 1);
    }
    return false;
  }

  /**
   * moment (b4 r2): facing first (`welcome`), a spot is fine when its activity still faces you once it has turned your
   * way as usual (`activityFacing`), and the way there doesn't walk off straight away from you. Always fine otherwise.
   */
  private facesYouThere(s: Spot): boolean {
    if (!this.faceFirst) return true;
    const toViewer = wrapAngle(this.faceHeading - s.face);
    const facing = s.face + Math.max(-WANDER.faceBias, Math.min(WANDER.faceBias, toViewer * 0.35));
    if (Math.abs(wrapAngle(facing - this.faceHeading)) > FACE_FIRST) return false;
    const way = Math.atan2(s.x - this.x, s.z - this.z);
    return Math.abs(wrapAngle(way - this.faceHeading)) <= FACE_FIRST_WAY;
  }

  /** After an activity: one more spot now and then, otherwise home. */
  private next() {
    if (this.strollSpots < 2 && this.rng() < this.tempo.chainChance && this.beginStroll()) return;
    this.goHome();
  }

  private goHome() {
    this.resume = null;
    if (this.atHome()) {
      this.x = HOME.x;
      this.z = HOME.z;
      this.startRest(true);
      this.faceViewer('rest', false);
      return;
    }
    if (!this.planTo(null)) {
      // (only if the map changed around it) — walk straight home rather than get stuck
      this.dest = null;
      this.path = [{ x: HOME.x, z: HOME.z }];
      this.seg = 0;
      this.beginSegment();
    }
  }

  /** Plan a path to `spot` (null: home) and set off. */
  private planTo(spot: Spot | null): boolean {
    const target = spot ?? HOME;
    const path = planPath(this.map, { x: this.x, z: this.z }, target);
    if (!path || !path.length) return false;
    this.dest = spot;
    this.path = path;
    this.seg = 0;
    this.beginSegment();
    return true;
  }

  /** Re-plan to the current destination from where it stands (or home). */
  private replan() {
    if (!this.planTo(this.dest)) this.goHome();
  }

  // ------------------------------------------------------------------ motion

  private beginSegment() {
    const to = this.path[this.seg]!;
    this.segFrom.x = this.x;
    this.segFrom.z = this.z;
    this.segTo.x = to.x;
    this.segTo.z = to.z;
    this.segLen = Math.hypot(to.x - this.x, to.z - this.z);
    if (this.segLen < 1e-4) {
      this.endSegment();
      return;
    }
    this.segDir = Math.atan2(to.x - this.x, to.z - this.z);
    // (moment, b4 r2: stepping aside for "Show me where" turns at once — off the ground, the director plays the
    // little lift with it — and walks briskly)
    const aside = this.dest?.id === 'aside' && this.seg === 0;
    if (Math.abs(wrapAngle(this.segDir - this.heading)) > this.gait.turnOnSpot) this.turnTo(this.segDir, 'walk', aside, aside);
    else this.startWalk();
  }

  /**
   * Phase where a move that needs `steps` steps from the current phase ends (always a planted foot). A step it is
   * already part-way through counts only if its lifted part is still ahead; one that has already landed doesn't.
   */
  private endPhase(steps: number): number {
    const start = this.phi;
    const whole = Math.floor(start + 1e-6);
    const frac = start - whole;
    if (frac <= 1e-6) return whole + steps;
    const kind = this.gait.kind;
    return advance(kind, frac) < 1 - 1e-6 ? whole + steps : whole + 1 + steps;
  }

  private startWalk() {
    this.state = 'walk';
    this.segPhi0 = this.phi;
    this.segPhi1 = this.endPhase(stepsFor(this.gait, this.segLen));
    this.segS = 0;
    this.segT = 0;
  }

  private updateWalk(dt: number) {
    const g = this.gait;
    let k: number;
    const before = Math.floor(this.phi + 1e-6);
    // (moment, b4 r2: stepping aside for "Show me where" is brisk)
    const brisk = this.dest?.id === 'aside' ? ASIDE_PACE : 1;
    if (isStepping(g.kind)) {
      // the first step or so is a little slower: it leans into the start
      const ease = this.seg === 0 ? Math.min(1, 0.6 + 0.4 * (this.phi - this.segPhi0)) : 1;
      this.phi = Math.min(this.segPhi1, this.phi + g.cadence * brisk * ease * dt);
      const p0 = stepProgress(g.kind, this.segPhi0);
      k = (stepProgress(g.kind, this.phi) - p0) / Math.max(1e-6, stepProgress(g.kind, this.segPhi1) - p0);
      this.pace = ease;
    } else {
      // floaters ease in from rest, cruise, and brake gently (constant deceleration) over the last stretch
      this.segT += dt;
      const remain = this.segLen - this.segS;
      const last = this.seg === this.path.length - 1;
      const easeIn = this.seg === 0 ? Math.min(1, 0.25 + this.segT / 0.7) : 1;
      const easeOut = last ? Math.min(1, Math.sqrt(Math.max(0, remain) / FLOAT_BRAKE)) : 1;
      this.segS = Math.min(this.segLen, this.segS + Math.max(0.04, g.speed * brisk * Math.min(easeIn, easeOut)) * dt);
      this.phi += g.cadence * brisk * dt;
      k = this.segS / this.segLen;
      this.pace = Math.min(easeIn, easeOut);
    }
    this.x = this.segFrom.x + (this.segTo.x - this.segFrom.x) * k;
    this.z = this.segFrom.z + (this.segTo.z - this.segFrom.z) * k;
    // turn smoothly into the way it's going (the big turns already happened on the spot); a stepping form only
    // turns while it is off the ground, so a planted foot never twists
    const off = wrapAngle(this.segDir - this.heading);
    const maxTurn = isStepping(g.kind) && !lifted(g.kind, this.phi) ? 0 : g.turnRate * dt;
    const turn = Math.max(-maxTurn, Math.min(maxTurn, off * Math.min(1, dt * 6)));
    this.heading = wrapAngle(this.heading + turn);
    this.lastTurnRate = dt > 0 ? turn / dt : 0;
    if (k >= 1 - 1e-9) {
      this.endSegment();
      return;
    }
    // told to head home on the way to a spot: turn back at the next planted foot (floaters at once)
    if (this.homeAsap && this.dest && (!isStepping(g.kind) || Math.floor(this.phi + 1e-6) > before)) this.planTo(null);
  }

  private endSegment() {
    this.x = this.segTo.x;
    this.z = this.segTo.z;
    this.seg += 1;
    if (this.seg < this.path.length) {
      this.beginSegment();
      return;
    }
    this.pace = 0;
    this.arrive();
  }

  private arrive() {
    // (b10: at the cottage door for the house: face the doorway and hold)
    if (this.wantDoor && this.dest?.id === 'door') {
      this.turnTo(this.dest.face, 'door', false);
      return;
    }
    if (!this.dest) {
      // home again: turn to face you, then rest
      this.x = HOME.x;
      this.z = HOME.z;
      this.startRest(true);
      this.faceViewer('rest', false);
      return;
    }
    this.strollSpots += 1;
    this.lastSpot = this.dest.id;
    if (this.homeAsap) {
      this.goHome();
      return;
    }
    if (this.rng() < WANDER.glanceChance) {
      this.glanceLeft = this.range(WANDER.glance);
      this.faceViewer('arrive', false);
    } else {
      this.turnTo(this.activityFacing(), 'activity', false);
    }
  }

  /** Face what it came for, turned a little toward the viewer so its face still shows (a three-quarter view). */
  private activityFacing(): number {
    if (!this.dest) return this.faceHeading;
    const toViewer = wrapAngle(this.faceHeading - this.dest.face);
    return wrapAngle(this.dest.face + Math.max(-WANDER.faceBias, Math.min(WANDER.faceBias, toViewer * 0.35)));
  }

  private startActivity() {
    this.state = 'activity';
    this.activityLeft = this.range(this.tempo.activity);
    const act = this.dest ? (this.tempo.vary?.(this.dest, this.rng, this.night) ?? this.dest.activity) : 'look';
    this.frame.activity = act;
    this.frame.hold = this.activityLeft;
    // (a visitor's spot waves at it; Watch mode may sit and watch it instead)
    this.greetAt = this.dest?.visitor && act === 'greet' ? 0.9 : -1;
  }

  private faceViewer(then: Then, quick: boolean) {
    this.turnTo(this.faceHeading, then, quick);
  }

  /**
   * Turn on the spot to `target`, then carry on with `then` (stepped for stepping forms, eased for floaters).
   * moment batch: `fast` eases every gait over FAST_TURN_S, off the ground (a planted foot first, no steps).
   */
  private turnTo(target: number, then: Then, quick: boolean, fast = false) {
    const delta = wrapAngle(target - this.heading);
    const g = this.gait;
    if (Math.abs(delta) < 0.04 || g.kind === 'still') {
      this.heading = wrapAngle(target);
      this.afterTurn(then);
      return;
    }
    const t = this.turn;
    t.from = this.heading;
    t.delta = delta;
    t.then = then;
    t.quick = quick;
    t.fast = fast;
    t.t = 0;
    if (fast) {
      this.phi = Math.ceil(this.phi - 1e-6);
      this.pace = 0;
      t.dur = FAST_TURN_S;
    }
    t.phi0 = this.phi;
    if (fast) t.phi1 = this.phi;
    else if (isStepping(g.kind)) t.phi1 = this.endPhase(Math.max(1, Math.ceil(Math.abs(delta) / (g.turnStep * (quick ? 2 : 1)))));
    else t.dur = Math.max(0.35, Math.abs(delta) / (g.turnStep * (quick ? 2.2 : 1)));
    this.state = 'turn';
  }

  private updateTurn(dt: number) {
    const t = this.turn;
    const g = this.gait;
    let k: number;
    if (t.fast) {
      // moment batch: the quick turn: eased in time, no steps (the clip's little lift carries it)
      t.t += dt;
      const u = Math.min(1, t.t / t.dur);
      k = u * u * (3 - 2 * u);
    } else if (isStepping(g.kind)) {
      this.phi = Math.min(t.phi1, this.phi + g.cadence * (t.quick ? 1.6 : 1) * dt);
      const p0 = stepProgress(g.kind, t.phi0);
      k = (stepProgress(g.kind, this.phi) - p0) / Math.max(1e-6, stepProgress(g.kind, t.phi1) - p0);
    } else {
      t.t += dt;
      const u = Math.min(1, t.t / t.dur);
      k = u * u * (3 - 2 * u);
      this.phi += g.cadence * dt;
    }
    const before = this.heading;
    this.heading = wrapAngle(t.from + t.delta * k);
    this.lastTurnRate = dt > 0 ? wrapAngle(this.heading - before) / dt : 0;
    if (k >= 1 - 1e-9) {
      this.heading = wrapAngle(t.from + t.delta);
      this.afterTurn(t.then);
    }
  }

  private afterTurn(then: Then) {
    this.lastTurnRate = 0;
    switch (then) {
      case 'walk':
        this.startWalk();
        break;
      case 'arrive':
        this.state = 'arrive';
        break;
      case 'activity':
        this.startActivity();
        break;
      case 'linger':
        this.state = 'linger';
        break;
      case 'door':
        this.state = 'door';
        break;
      default:
        this.state = 'rest';
    }
  }

  private snapHome() {
    this.x = HOME.x;
    this.z = HOME.z;
    this.heading = this.faceHeading;
    this.path = [];
    this.pace = 0;
    this.phi = Math.ceil(this.phi - 1e-6);
    this.startRest(true);
  }

  private updateGlide(dt: number, want: WanderWant) {
    if (this.state !== 'glide') {
      if (this.atHome()) {
        // already home: face front, briskly (the cinematic is framed around a companion facing straight ahead)
        this.heading = wrapAngle(this.heading - this.heading * Math.min(1, dt * 8));
        if (this.state !== 'rest') this.startRest(true);
        return;
      }
      this.state = 'glide';
      this.glideFrom.x = this.x;
      this.glideFrom.z = this.z;
      this.glideT = 0;
      this.glideDur = Math.min(1.0, Math.max(0.5, 0.35 + Math.hypot(this.x - HOME.x, this.z - HOME.z) * 0.3));
      this.path = [];
      this.dest = null;
      this.resume = null;
    }
    this.glideT += dt;
    const u = Math.min(1, this.glideT / this.glideDur);
    const k = u * u * u * (u * (u * 6 - 15) + 10);
    this.x = this.glideFrom.x + (HOME.x - this.glideFrom.x) * k;
    this.z = this.glideFrom.z + (HOME.z - this.glideFrom.z) * k;
    this.heading = wrapAngle(this.heading - wrapAngle(this.heading) * Math.min(1, dt * 7));
    this.phi = Math.ceil(this.phi - 1e-6);
    this.pace = 0;
    if (u >= 1 || want !== 'glide') {
      this.x = HOME.x;
      this.z = HOME.z;
      this.startRest(true);
    }
  }

  private writeFrame() {
    const f = this.frame;
    const s = this.state;
    f.x = this.x;
    f.z = this.z;
    f.heading = this.heading;
    f.phase = this.phi;
    f.moving = s === 'walk';
    // (moment batch: the quick turn takes no steps and doesn't bank)
    const fastTurn = s === 'turn' && this.turn.fast;
    f.stepping = (s === 'walk' || s === 'turn') && !fastTurn && this.gait.kind !== 'still';
    f.turnRate = (s === 'walk' || s === 'turn') && !fastTurn ? this.lastTurnRate : 0;
    f.pace = s === 'walk' ? this.pace : 0;
    f.atHome = this.atHome() && s !== 'glide' && s !== 'door';
    f.atDoor = s === 'door';
    f.state = s;
    f.spot = this.dest ? this.dest.id : null;
    f.glide = s === 'glide' ? Math.min(1, this.glideT / this.glideDur) : -1;
    f.chatter = s === 'rest' && this.homeActLeft <= 0;
    f.lookWeight = s === 'rest' ? (this.homeActLeft > 0 ? 0 : 1) : s === 'linger' ? 1 : s === 'arrive' ? 0.5 : 0;
    this.wantDoor = false;
  }
}
