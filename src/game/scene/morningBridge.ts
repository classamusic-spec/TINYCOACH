/**
 * The morning reveal in the world (b7 morning; the reveal itself is features/home/moments/MorningReveal.tsx):
 * - where its spots are, for "Show me on the island" (islandFocus.ts kind `spot`): the pond, the mailbox, the lawn
 *   the newest flower, a visitor (`visitor:<id>`);
 * - the small change it shows while it frames one: dew or frost catching the light (a few glints on the lawn either
 *   side of the path, while the camera leans in: skyBeat.ts), the newest flower opening again;
 * - Mallow's small reactions to the weather: it looks up at the rain (and a rainbow), it sits to watch the sky on a
 *   night of shooting stars or an aurora — as the reveal's beat, and now and then by itself while it rests at home.
 * Every effect rides the VFX system's one Points draw; nothing new is drawn. No allocation per frame.
 */
import * as THREE from 'three';
import type { PetRig } from '@/game/pet/PetRig';
import type { VisitorId } from '@/game/rules/visitors';
import type { VfxSystem } from '@/game/vfx/VfxSystem';
import type { FlowerField } from '@/game/world/foliage';
import { groundHeight } from '@/game/world/island';
import { MAILBOX, pathDistance, POND } from '@/game/world/layout';
import type { WeatherWeights } from '@/game/world/weatherWorld';
import { registerFocusResolver, type FocusTarget } from './islandFocus';
import { useMorningBeat, type MorningReact } from './morningBeat';

/** The reveal's fixed spots (world x/z and how much ground around each to frame). */
export const MORNING_SPOTS = {
  pond: { x: POND.x, z: POND.z, r: 0.78 },
  mailbox: { x: MAILBOX.x, z: MAILBOX.z, r: 0.5 },
  /** The lawn between the pond and the path, in front of the companion's spot. */
  lawn: { x: -0.72, z: 1.5, r: 0.55 },
} as const;

/** Where the dew (or frost) catches the light: the lawn either side of the path in front of Mallow (in Home's view). */
const GLINT_PATCHES: readonly { x: number; z: number; r: number }[] = [
  { x: -0.8, z: 1.25, r: 0.55 },
  { x: 0.82, z: 1.1, r: 0.5 },
];

/** How long the reveal's reaction holds (s), and the quiet between Mallow's own weather reactions (s). */
const REACT_HOLD = 4.2;
const AMBIENT_GAP: readonly [number, number] = [28, 50];
/** A weather this strong (its weight) brings the reactions on by itself. */
const AMBIENT_FROM = 0.45;

export interface MorningFrame {
  pet: PetRig;
  view: string;
  reduced: boolean;
  lowStim: boolean;
  /** Mallow rests at home, awake, nothing else going on (the wander's rest, no cinematic, no step moment). */
  idle: boolean;
  weights: WeatherWeights;
  /** The season the island wears is winter (frost glints instead of dew). */
  winter: boolean;
}

export class MorningWorld {
  private n = -1;
  private beatT = 0;
  private popped = false;
  private glintAcc = 0;
  private ambient = AMBIENT_GAP[0];
  private lastReact: { react: MorningReact; at: number } = { react: null, at: 0 };
  private time = 0;
  private readonly v = new THREE.Vector3();
  private readonly flower = new THREE.Vector3();
  private readonly zero = new THREE.Vector3();
  private readonly drift = new THREE.Vector3();

  constructor(private deps: { vfx: VfxSystem; flowers: FlowerField; visitorAt: (id: VisitorId) => { x: number; z: number } | null }) {}

  /** Register the spots (the director that is actually drawn calls it: StrictMode builds a second one in dev). */
  install(): void {
    registerFocusResolver('spot', this.resolve);
  }

  private readonly resolve = (id: string): FocusTarget | null => {
    if (id === 'pond' || id === 'mailbox' || id === 'lawn') return { ...MORNING_SPOTS[id] };
    if (id === 'flower') {
      const p = this.deps.flowers.newest(this.flower);
      return p ? { x: p.x, z: p.z, r: 0.34 } : { ...MORNING_SPOTS.lawn };
    }
    if (id.startsWith('visitor:')) {
      const at = this.deps.visitorAt(id.slice(8) as VisitorId);
      return at ? { x: at.x, z: at.z, r: 0.48 } : null;
    }
    return null;
  };

  update(dt: number, f: MorningFrame): void {
    this.time += dt;
    const beat = useMorningBeat.getState();
    const now = Date.now();
    const on = beat.until > now && f.view === 'home';
    if (beat.n !== this.n) {
      this.n = beat.n;
      this.beatT = 0;
      this.popped = false;
      if (on && beat.react) this.react(f, beat.react, REACT_HOLD);
    }
    if (on) {
      this.beatT += dt;
      // the small change: dew (or frost) catching the light on the lawn, the newest flower opening again
      if (beat.detail === 'dew') this.glints(dt, f);
      if (beat.detail === 'flower' && !this.popped && this.beatT > 0.7) {
        this.popped = true;
        const p = this.deps.flowers.newest(this.flower);
        if (p) {
          if (!f.reduced) this.deps.flowers.pop();
          this.v.copy(p).add(this.drift.set(0, 0.16, 0));
          this.deps.vfx.burst('sparkle', this.v, { count: f.reduced ? 4 : 9, color: ['#fff6c8', '#ffd0e0', '#ffffff'], speed: f.reduced ? 0 : 1.1, size: 0.08, life: 1.1 });
          if (!f.reduced) this.deps.vfx.burst('petal', this.v, { count: 3, color: ['#ffb3c7', '#fff4e0'], speed: 0.7, size: 0.06, life: 1.2 });
        }
      }
    }
    // Mallow's own reactions now and then: rain (or a rainbow) → a look up; a night of stars → it sits and watches
    const w = f.weights;
    const wet = Math.max(w.rain, w.rainbow, w.snow);
    const stars = Math.max(w['shooting-stars'], w.aurora);
    if (on || (wet < AMBIENT_FROM && stars < AMBIENT_FROM)) return;
    this.ambient -= dt;
    if (this.ambient > 0 || !f.idle) return;
    this.ambient = AMBIENT_GAP[0] + (AMBIENT_GAP[1] - AMBIENT_GAP[0]) * Math.random();
    this.react(f, stars >= wet ? 'stargaze' : 'look-up', stars >= wet ? 6 : 3.2);
  }

  /** Play a reaction (only while awake and idle: the rig refuses otherwise). */
  private react(f: MorningFrame, r: MorningReact, hold: number): void {
    if (!r || f.pet.getBase() !== 'idle') return;
    if (f.pet.playActivity(r === 'stargaze' ? 'stargaze' : 'sky', hold)) this.lastReact = { react: r, at: this.time };
  }

  /** A few glints a moment on the lawn spot (fewer in Calm, still under reduced motion). */
  private glints(dt: number, f: MorningFrame): void {
    this.glintAcc += dt * (f.reduced ? 5 : 12);
    while (this.glintAcc >= 1) {
      this.glintAcc -= 1;
      const s = GLINT_PATCHES[Math.random() < 0.5 ? 0 : 1]!;
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * s.r;
      const x = s.x + Math.cos(a) * r;
      const z = s.z + Math.sin(a) * r;
      if (pathDistance(x, z) < 0.38) continue;
      this.v.set(x, groundHeight(x, z) + 0.05 + Math.random() * 0.05, z);
      this.deps.vfx.emit('sparkle', this.v, this.zero, { color: f.winter ? ['#e6f4ff', '#c9e6ff', '#ffffff'] : ['#ffffff', '#e8fbff', '#d8f5a8'], size: 0.065 + Math.random() * 0.05, life: 1 + Math.random() * 0.7 });
    }
  }

  /** Diagnostics: the beat now, and the last reaction Mallow played (and how long ago, s). */
  info() {
    const b = useMorningBeat.getState();
    return {
      beat: { on: b.until > Date.now(), sky: b.sky, react: b.react, detail: b.detail, n: b.n },
      lastReact: this.lastReact.react,
      reactedAgo: this.lastReact.react ? +(this.time - this.lastReact.at).toFixed(1) : null,
    };
  }
}
