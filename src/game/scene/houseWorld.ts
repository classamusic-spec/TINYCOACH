/**
 * Mallow's house in 3D (b10): the WorldDirector's side of going in and out of the cottage (pet/houseVisit.ts decides
 * when and how far; this moves things). It swings the cottage door on its hinge, warms the windows and the doorway,
 * puffs the chimney, places and squishes Mallow's rig through the doorway (or fades it under reduced motion), sends a
 * sleeping Mallow's "z" out of the window, answers a knock (`house:knock`, from a tap on the cottage or the app's Knock
 * button: scene/houseBridge.ts), turns a stroll's knock at the door into a short visit now and then, and tells the
 * camera where to rest while Mallow is inside (a little toward the house, never a jump).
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
import type { VfxSystem } from '@/game/vfx/VfxSystem';
import { sound } from '@/sound/soundEngine';

/** Where Mallow is once inside, out of sight (world units from the cottage's middle, along the way its door faces). */
export const INSIDE_D = 0.25;
/** Where the Home camera rests while Mallow is inside: on the door's line, a little toward the house from its spot. */
export const INSIDE_LOOK_D = 1.5;
/** The doorway's middle (the window "z"s and speech bubbles point here while Mallow is inside). */
const DOORWAY_Y = ((COTTAGE_DOOR.bottom + COTTAGE_DOOR.top) / 2) * COTTAGE_SCALE;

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
}

export class HouseWorld {
  readonly visit = new HouseVisit((Math.random() * 0x7fffffff) | 0);
  private hinge: THREE.Object3D | null = null;
  private glowSprite: THREE.Sprite | null = null;
  private haloSprite: THREE.Sprite | null = null;
  private readonly tmp = new THREE.Vector3();
  private readonly inside = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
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

  constructor(
    private cottage: THREE.Group,
    private chimneyTop: THREE.Vector3,
    private windowAt: THREE.Vector3,
  ) {
    const p = doorAt(INSIDE_D);
    this.inside.set(p.x, groundHeight(HOUSE.x, HOUSE.z), p.z);
    const l = doorAt(INSIDE_LOOK_D);
    this.look.set(l.x, groundHeight(l.x, l.z), l.z);
  }

  get frame(): HouseFrame {
    return this.visit.frame;
  }

  /** The rig is out of sight (inside), or the house sequence has it (squished, peeking): the face fade stands down. */
  get busy(): boolean {
    return this.visit.frame.phase !== 'out' || this.visit.frame.peeking;
  }

  /** Mallow's rig isn't drawn now (inside, or faded out): its tap target is off and its "z"s come from the window. */
  get rigHidden(): boolean {
    return this.hidden;
  }

  /** The cottage stands in this place now (the tap target is there only then). */
  get cottageHere(): boolean {
    return this.cottageNow;
  }

  /** Where the Home camera's follow rests while Mallow is inside (null: it follows Mallow as usual). */
  followTarget(): THREE.Vector3 | null {
    return this.visit.frame.inside ? this.look : null;
  }

  /** The doorway, projected for speech bubbles and the window's "z"s (world). */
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
    return ctx.cottage && (ctx.view === 'home' || ctx.view === 'garden') && ctx.stage > 0 && !ctx.cinematic && !ctx.busy && !ctx.bedtime && !ctx.tour && !ctx.reduced;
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
    const moving = f.phase !== 'out' || f.peeking;
    const reducedFade = ctx.reduced || (r.fade < 1 && r.travel === 0);
    if (moving && door && !reducedFade) {
      const t = r.travel;
      // along the way from its spot by the door to inside, a little toward the door's free edge for a peek
      const sx = Math.cos(COTTAGE_YAW);
      const sz = -Math.sin(COTTAGE_YAW);
      const x = door.x + (this.inside.x - door.x) * t + sx * r.side;
      const z = door.z + (this.inside.z - door.z) * t + sz * r.side;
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
      const o = f.glow * (0.3 + 0.6 * ctx.night);
      this.haloSprite.visible = o > 0.01;
      (this.haloSprite.material as THREE.SpriteMaterial).opacity = o;
    }
    // soft wooden clicks: the door opening and shutting, a knock's rattle (sound is never the only sign: it moves)
    if (f.opened || f.closed || f.rattled) sound.play('ui_tap_soft');
    if (f.popped && !ctx.reduced) pet.kickAppendages(3);
    if (f.peeked) pet.play('sleepy');
    if (f.wave) pet.play('wave');
    // a small puff from the chimney now and then while Mallow is inside (houseVisit: none when calm)
    if (f.puff) vfx.burst('orb', this.chimneyTop, { count: 3, color: ['#f7f4ef', '#ece7df', '#ffffff'], speed: 0.12, up: 0.55, gravity: 0.14, drag: 0.7, size: 0.2, life: 2.4, spread: 0.12, radius: 0.04 });
    // asleep inside: a soft "z" from the window now and then (none under low stimulation; still under reduced motion)
    if (f.inside && f.reason === 'sleep' && !ctx.lowStim) {
      this.zLeft -= dt;
      if (this.zLeft <= 0) {
        this.zLeft = 3.2;
        vfx.burst('z', this.tmp.copy(this.windowAt), { count: 1, color: '#fff3d6', speed: ctx.reduced ? 0 : 0.25, up: ctx.reduced ? 0 : 1.4, gravity: 0.2, size: 0.16, life: 2.6, spread: 0.2, drag: 0.5 });
      }
    }
  }

  /** The rig's own "z" (its sleep clip's event): while hidden inside, the window's "z"s take its place. */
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
    };
  }
}
