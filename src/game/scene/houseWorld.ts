/**
 * Mallow's house in 3D (b10): the WorldDirector's side of going in and out of the cottage (pet/houseVisit.ts decides
 * when and how far; this moves things). It swings the cottage door on its hinge, warms the windows and the doorway,
 * puffs the chimney, places and squishes Mallow's rig through the doorway (or fades it under reduced motion), sends a
 * sleeping Mallow's "z"s out of the door it leaves ajar (b12: they came from the window, and a knock brought Mallow to
 * a crack in the door, where the leaf cut through it), answers a knock (`house:knock`, from a tap on the cottage or the app's Knock
 * button: scene/houseBridge.ts), turns a stroll's knock at the door into a short visit now and then, and tells the
 * camera where to rest while Mallow is inside (a little toward the house, never a jump).
 *
 * b11 (a peek inside, track "interior"): while someone looks inside (the lid lifted: scene/peekInside.ts), Mallow is
 * drawn in its house — curled in its bed if it sleeps there (with its sleep breathing; the quilt is the room's), or
 * sitting by the shelf on a visit — scaled to fit the room (it's a marshmallow), its tap target with it. This is the
 * only time it is drawn inside: with the roof back on it is hidden as before (`rigHidden`). A visit doesn't run out
 * while someone looks, and none starts.
 *
 * No allocation per frame; nothing here draws anything new except the doorway's glow sprite while the door stands
 * open in a lit house.
 */
import * as THREE from 'three';
import { HouseVisit, visitChance, type HouseFrame, type KnockAnswer } from '@/game/pet/houseVisit';
import type { PetRig } from '@/game/pet/PetRig';
import { groundHeight } from '@/game/world/island';
import { COTTAGE_DOOR, COTTAGE_SCALE, COTTAGE_YAW, doorAt, HOUSE } from '@/game/world/layout';
import { COTTAGE_DOOR_GLOW, COTTAGE_DOOR_HINGE, COTTAGE_WINDOW_GLOW } from '@/game/world/props';
import { MALLOW_AT, MALLOW_HALF_W, MALLOW_SIZE, mallowPlace, type MallowPlace } from '@/game/world/houseRoom';
import type { VfxSystem } from '@/game/vfx/VfxSystem';
import { sound } from '@/sound/soundEngine';

/** Where Mallow is once inside, out of sight (world units from the cottage's middle, along the way its door faces). */
export const INSIDE_D = 0.25;
/** Where the Home camera rests while Mallow is inside: on the door's line, a little toward the house from its spot. */
export const INSIDE_LOOK_D = 1.5;
/** b11: how far Mallow leans back against its pillow in bed (radians). */
export const BED_RECLINE = 0.72;
/** The doorway's middle (speech bubbles point here while Mallow is inside). */
const DOORWAY_Y = ((COTTAGE_DOOR.bottom + COTTAGE_DOOR.top) / 2) * COTTAGE_SCALE;
/**
 * Where a sleeping Mallow's "z"s start: just out of the doorway, a little above its middle (world units in front of
 * the cottage's middle, and up), and how they drift: out and up, so they clear the eaves (EAVE_R about 1.22 at about
 * 1.06 up) before they rise to them.
 */
export const DOOR_Z = { d: (COTTAGE_DOOR.wall + 0.08) * COTTAGE_SCALE, y: DOORWAY_Y + 0.12, out: 0.34, up: 0.26, every: 2.6 } as const;

export interface HouseContext {
  view: string;
  stage: number;
  /** The cottage stands in this place (walkMap.ts cottageShown). */
  cottage: boolean;
  sleepInside: boolean;
  reduced: boolean;
  lowStim: boolean;
  /** A hatch or evolution cinematic is starting or playing. */
  cinematic: boolean;
  /** Something a visit ends for, or that keeps one from starting (see `HouseInput.endVisit`). */
  busy: boolean;
  /**
   * Asleep where it doesn't sleep inside (the choice is outside, or no door here): a visit ends, even one QA asked for,
   * and none starts; it goes to bed at home as before.
   */
  bedtime: boolean;
  /** The first-run tour hasn't ended (no strolls, so no visits). */
  tour: boolean;
  rain: boolean;
  /** The first frames (the app just opened). */
  snap: boolean;
  /** 0 by day … 1 at night (the windows' light). */
  night: number;
  /** b11: the peek's lid lift (0: not looking … 1: the roof is off): Mallow is drawn inside while it is up. */
  peek?: number;
  /** b11: someone is looking inside (a visit doesn't run out, none starts). */
  peekOpen?: boolean;
}

export class HouseWorld {
  readonly visit = new HouseVisit((Math.random() * 0x7fffffff) | 0);
  private hinge: THREE.Object3D | null = null;
  private glowSprite: THREE.Sprite | null = null;
  private haloSprite: THREE.Sprite | null = null;
  private readonly inside = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private readonly zAt = new THREE.Vector3();
  private readonly zV = new THREE.Vector3();
  private squeezed = false;
  private fade = 1;
  private hidden = false;
  /** QA `house=in`: one visit asked for, whatever the dice say (it goes in even while something is going on). */
  private forced = false;
  private forcedIn = false;
  private zLeft = 2.4;
  private knocks = 0;
  private lastAnswer: KnockAnswer | null = null;
  private cottageNow = true;
  /** QA: the next knock at the door on a stroll stays a knock (a scripted walk there: WorldDirector.walkTo). */
  quietDoor = false;
  /** b11: where Mallow is drawn in the peek (bed, shelf) or 'none' (not drawn inside). */
  private place: MallowPlace = 'none';
  /** b11: its size in the peek (× its own), for the tap target. */
  private rigK = 1;
  private tilted = false;
  private readonly spot = new THREE.Vector3();
  private readonly tiltAxis = new THREE.Vector3();
  private sized = { stage: -1, place: 'none' as MallowPlace, k: 1 };

  constructor(
    private cottage: THREE.Group,
    private chimneyTop: THREE.Vector3,
  ) {
    const p = doorAt(INSIDE_D);
    this.inside.set(p.x, groundHeight(HOUSE.x, HOUSE.z), p.z);
    const l = doorAt(INSIDE_LOOK_D);
    this.look.set(l.x, groundHeight(l.x, l.z), l.z);
  }

  get frame(): HouseFrame {
    return this.visit.frame;
  }

  /** The rig is out of sight (inside), or the house sequence has it (squished): the face fade stands down. */
  get busy(): boolean {
    return this.visit.frame.phase !== 'out';
  }

  /** Mallow's rig isn't drawn now (inside, or faded out): its tap target is off and its "z"s come out of the door. */
  get rigHidden(): boolean {
    return this.hidden;
  }

  /** The cottage stands in this place now (the tap target is there only then). */
  get cottageHere(): boolean {
    return this.cottageNow;
  }

  /** b11: where Mallow is drawn in the peek ('none' when it isn't drawn inside). */
  get peekPlace(): MallowPlace {
    return this.place;
  }

  /** b11: Mallow's size in the peek (× its own size): the director scales its tap target with it. */
  get rigScale(): number {
    return this.rigK;
  }

  /** Where the Home camera's follow rests while Mallow is inside (null: it follows Mallow as usual). */
  followTarget(): THREE.Vector3 | null {
    return this.visit.frame.inside ? this.look : null;
  }

  /** The doorway, projected for speech bubbles (world). */
  doorway(out: THREE.Vector3): THREE.Vector3 {
    const p = doorAt((COTTAGE_DOOR.wall + 0.05) * COTTAGE_SCALE);
    return out.set(p.x, groundHeight(HOUSE.x, HOUSE.z) + DOORWAY_Y, p.z);
  }

  /** QA: "house=in" asks for a visit now, "out" ends one. */
  force(v: 'in' | 'out' | null): void {
    this.forced = v === 'in';
    this.forcedIn = false;
    if (v === 'in') this.visit.visit();
    if (v === 'out') this.visit.leave();
  }

  /** A knock on the cottage (a tap or the app's Knock button): the house's answer (houseVisit.ts `knock`). */
  knock(reduced: boolean): KnockAnswer {
    this.knocks += 1;
    this.lastAnswer = this.visit.knock(reduced);
    return this.lastAnswer;
  }

  /**
   * A stroll's knock at the door (the wander frame's `knock` activity at the `door` spot): now and then it becomes a
   * visit (houseVisit.ts `visitChance`: more often in the rain, less in Calm mode). True when it did.
   */
  maybeVisit(ctx: HouseContext): boolean {
    // (a scripted QA walk's knock stays a knock)
    if (this.quietDoor) {
      this.quietDoor = false;
      return false;
    }
    if (!this.mayStart(ctx)) return false;
    if (!this.visit.rollVisit(visitChance({ rain: ctx.rain, calm: ctx.lowStim }))) return false;
    this.visit.visit();
    return true;
  }

  private mayStart(ctx: HouseContext): boolean {
    return ctx.cottage && (ctx.view === 'home' || ctx.view === 'garden') && ctx.stage > 0 && !ctx.cinematic && !ctx.busy && !ctx.bedtime && !ctx.tour && !ctx.reduced && !ctx.peekOpen;
  }

  /** Before the wander brain moves: the timeline (it reads where the brain held Mallow last frame). */
  update(dt: number, ctx: HouseContext, atDoor: boolean): HouseFrame {
    const available = ctx.cottage && (ctx.view === 'home' || ctx.view === 'garden') && ctx.stage > 0;
    this.cottageNow = ctx.cottage;
    // (a QA visit counts as done once it has been in and come out again)
    if (this.forced && this.visit.frame.phase !== 'out') this.forcedIn = true;
    if (this.forced && this.forcedIn && this.visit.frame.phase === 'out') this.forced = false;
    return this.visit.update(dt, {
      available,
      sleepInside: ctx.sleepInside,
      outNow: ctx.cinematic || ctx.view === 'onboarding',
      endVisit: (ctx.busy && !this.forced) || ctx.bedtime,
      atDoor,
      reduced: ctx.reduced,
      calm: ctx.reduced || ctx.lowStim,
      snap: ctx.snap,
      stay: !!ctx.peekOpen,
    });
  }

  /**
   * After the wander brain has placed the rig (at its door spot while the house has it): move it through the doorway,
   * squish it, hide it inside, or fade it (reduced motion); swing the door; light the doorway; puff the chimney; send
   * the window's "z"s. `P` is the rig's root position (written), `door` the walk map's door spot.
   */
  apply(dt: number, pet: PetRig, P: THREE.Vector3, door: { x: number; z: number; face: number } | null, ctx: HouseContext, vfx: VfxSystem): void {
    const f = this.visit.frame;
    const r = f.rig;
    const moving = f.phase !== 'out';
    const reducedFade = ctx.reduced || (r.fade < 1 && r.travel === 0);
    if (moving && door && !reducedFade) {
      const t = r.travel;
      // along the way from its spot by the door to inside
      const x = door.x + (this.inside.x - door.x) * t;
      const z = door.z + (this.inside.z - door.z) * t;
      const y = t > 0.35 ? this.inside.y : groundHeight(x, z);
      P.set(x, y + r.hop, z);
      pet.setHeading(r.facingIn ? door.face : COTTAGE_YAW);
    }
    pet.setSqueeze(moving && !reducedFade ? r.sx : 1, moving && !reducedFade ? r.sy : 1, moving && !reducedFade ? r.sz : 1);
    this.squeezed = moving && !reducedFade;
    // drawn? (inside: no; a fade's last bit: no)
    const fade = r.visible ? r.fade : 0;
    this.hidden = !r.visible || fade <= 0.001;
    pet.root.visible = !this.hidden;
    if (Math.abs(fade - this.fade) > 1e-4) {
      this.fade = fade;
      if (r.visible) pet.setDissolve(Math.max(0.0001, fade));
    }
    if (!moving && this.fade !== 1) {
      this.fade = 1;
      pet.setDissolve(1);
    }
    // b11: someone is looking inside (the lid is up): Mallow is drawn in its house, in bed or by the shelf
    this.peekRig(pet, P, ctx);

    // the door on its hinge (the decor's repaint rebuilds the cottage: find it again then)
    if (!this.hinge || this.hinge.parent !== this.cottage) this.hinge = this.cottage.getObjectByName(COTTAGE_DOOR_HINGE) ?? null;
    if (!this.glowSprite || this.glowSprite.parent !== this.cottage) this.glowSprite = (this.cottage.getObjectByName(COTTAGE_DOOR_GLOW) as THREE.Sprite | undefined) ?? null;
    if (!this.haloSprite || this.haloSprite.parent !== this.cottage) this.haloSprite = (this.cottage.getObjectByName(COTTAGE_WINDOW_GLOW) as THREE.Sprite | undefined) ?? null;
    if (this.hinge) this.hinge.rotation.y = -(f.door * COTTAGE_DOOR.open + f.rattle);
    // the doorway's warm light while the door stands open, from dusk on (brighter with Mallow inside). b11: never by
    // day — over a sunlit doorstep the additive glow read as a grey smear, and it tinted Mallow as it came out
    if (this.glowSprite) {
      const dusk = THREE.MathUtils.smoothstep(ctx.night, 0.25, 0.6);
      const o = f.door * dusk * (0.45 + 0.55 * f.glow) * 0.8;
      this.glowSprite.visible = o > 0.01;
      (this.glowSprite.material as THREE.SpriteMaterial).opacity = o;
    }
    // the window's warm halo while Mallow is inside: soft by day, brighter at night
    if (this.haloSprite) {
      // (b11: not while the lid is up: from above it lay on the lawn, and the room's own lamp is the light then)
      const o = (ctx.peek ?? 0) > 0.02 ? 0 : f.glow * (0.3 + 0.6 * ctx.night);
      this.haloSprite.visible = o > 0.01;
      (this.haloSprite.material as THREE.SpriteMaterial).opacity = o;
    }
    // soft wooden clicks: the door opening and shutting, a knock's rattle (sound is never the only sign: it moves)
    if (f.opened || f.closed || f.rattled) sound.play('ui_tap_soft');
    if (f.popped && !ctx.reduced) pet.kickAppendages(3);
    if (f.wave) pet.play('wave');
    // a small puff from the chimney now and then while Mallow is inside (houseVisit: none when calm)
    if (f.puff && !(ctx.peek ?? 0)) vfx.burst('orb', this.chimneyTop, { count: 3, color: ['#f7f4ef', '#ece7df', '#ffffff'], speed: 0.12, up: 0.55, gravity: 0.14, drag: 0.7, size: 0.2, life: 2.4, spread: 0.12, radius: 0.04 });
    // asleep inside: a soft "z" out of the door it leaves ajar now and then, and a few more when someone knocks (none
    // under low stimulation; under reduced motion they stay where they appear and fade)
    if (f.inside && f.reason === 'sleep' && !ctx.lowStim && !(ctx.peek ?? 0)) {
      this.zLeft -= dt;
      if (f.dozed) {
        for (let k = 0; k < 3; k += 1) this.doorZ(vfx, ctx.reduced, k * 0.09, 0.15 + k * 0.03);
        this.zLeft = DOOR_Z.every;
      } else if (this.zLeft <= 0) {
        this.zLeft = DOOR_Z.every;
        this.doorZ(vfx, ctx.reduced, 0, 0.16);
      }
    }
  }

  /**
   * b11: Mallow in its house while the lid is up (scene/peekInside.ts): at its spot in the room (world/houseRoom.ts
   * MALLOW_AT), turned to face into the room, scaled to fit (its height and its width: a Prism's crystals as much as a
   * Sprout's leaves), drawn whole; in bed it leans back against the pillow. Otherwise nothing is changed (and a tilt
   * left from the peek is taken off).
   */
  private peekRig(pet: PetRig, P: THREE.Vector3, ctx: HouseContext): void {
    const f = this.visit.frame;
    const place: MallowPlace = (ctx.peek ?? 0) > 0.02 && f.phase === 'inside' ? mallowPlace({ inside: true, reason: f.reason }) : 'none';
    this.place = place;
    if (place === 'none') {
      this.rigK = 1;
      if (this.tilted) {
        pet.root.quaternion.identity();
        this.tilted = false;
      }
      return;
    }
    const at = MALLOW_AT[place];
    this.cottage.updateWorldMatrix(true, false);
    this.spot.set(at.x, at.y, at.z).applyMatrix4(this.cottage.matrixWorld);
    P.copy(this.spot);
    const heading = COTTAGE_YAW + at.face;
    pet.setHeading(heading);
    pet.setSqueeze(1, 1, 1);
    this.squeezed = false;
    this.hidden = false;
    pet.root.visible = true;
    if (this.fade !== 1) {
      this.fade = 1;
      pet.setDissolve(1);
    }
    // its size: its height and its widest part fit its place (the stage scale is already on the root this frame)
    const k = this.fitK(pet, place);
    this.rigK = k;
    pet.root.scale.multiplyScalar(k);
    if (place === 'bed') {
      // lean back toward the pillow: about the axis across the way it faces
      this.tiltAxis.set(Math.cos(heading), 0, -Math.sin(heading));
      pet.root.quaternion.setFromAxisAngle(this.tiltAxis, -BED_RECLINE);
      this.tilted = true;
    } else if (this.tilted) {
      pet.root.quaternion.identity();
      this.tilted = false;
    }
  }

  /** Mallow's size in its house (× its own), worked out once per form and place. */
  private fitK(pet: PetRig, place: Exclude<MallowPlace, 'none'>): number {
    const z = this.sized;
    if (z.stage === pet.stage && z.place === place) return z.k;
    const s = Math.max(0.05, pet.root.scale.x);
    const h = Math.max(0.3, pet.height);
    let w = 0.2;
    for (let i = 0; i <= 8; i += 1) w = Math.max(w, pet.body.radiusAt(h * (0.05 + (0.7 * i) / 8)));
    const byH = (MALLOW_SIZE[place] * COTTAGE_SCALE) / (h * s);
    const byW = (MALLOW_HALF_W[place] * COTTAGE_SCALE) / (w * s);
    this.sized = { stage: pet.stage, place, k: Math.min(byH, byW) };
    return this.sized.k;
  }

  /** One "z" out of the doorway: `lift` higher than the first, this big. */
  private doorZ(vfx: VfxSystem, reduced: boolean, lift: number, size: number): void {
    const p = doorAt(DOOR_Z.d, (Math.random() - 0.5) * 0.12);
    this.zAt.set(p.x, groundHeight(HOUSE.x, HOUSE.z) + DOOR_Z.y + lift, p.z);
    const out = reduced ? 0 : DOOR_Z.out * (0.85 + Math.random() * 0.3);
    this.zV.set(Math.sin(COTTAGE_YAW) * out, reduced ? 0 : DOOR_Z.up * (0.85 + Math.random() * 0.3), Math.cos(COTTAGE_YAW) * out);
    vfx.emit('z', this.zAt, this.zV, { color: '#fff3d6', size, life: 2.8 });
  }

  /** The rig's own "z" (its sleep clip's event): while hidden inside, the doorway's "z"s take its place. */
  swallowsZ(): boolean {
    return this.hidden;
  }

  /** QA diagnostics: the `house` block. */
  info() {
    const f = this.visit.frame;
    return {
      ...this.visit.info(),
      doorAngle: +(this.hinge ? -this.hinge.rotation.y : 0).toFixed(3),
      windowGlow: +f.glow.toFixed(3),
      rigHidden: this.hidden,
      squeezed: this.squeezed,
      knocks: this.knocks,
      lastAnswer: this.lastAnswer,
      peekPlace: this.place,
    };
  }
}
