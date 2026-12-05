/**
 * Mallow's house (b10): going in and out of the cottage — a pure timeline (no three.js, no clock) that the WorldDirector
 * drives each frame and the unit tests drive on a fake clock. Where Mallow sleeps is the person's choice
 * (rules/house.ts); this decides how it gets there and back, and what the door, the windows and the chimney do.
 *
 * - Sleeping inside (`sleepInside`): Mallow walks to the cottage door (the wander brain's `door` want), the door swings
 *   open, Mallow squishes through (a marshmallow: a squat, then long and narrow along the way in), and is gone; the
 *   door shuts and the windows glow. It sleeps there with no quilt. When it wakes (or `sleepInside` turns false) the
 *   door opens, Mallow squeezes out, pops back to its shape with a little bounce, and walks home. Already asleep inside
 *   when the app opens (`snap`): it is simply inside, with no walk.
 * - A short visit (`visit()`): the stroll's knock at the door becomes going in for 20–40 s (a little more often in the
 *   rain, less often in Calm mode: `visitChance`), then out again.
 * - Asleep inside, the door stands ajar (`SLEEP_AJAR`) and the director sends soft "z"s out of the doorway: you can see
 *   Mallow is in there, sleeping, without seeing Mallow. (b12, the owner: "the back still bleeds through the door;
 *   instead have the door open and the Zs come out the doorway to show Mallow is sleeping" — a knock used to bring a
 *   sleepy Mallow to a crack in the door, and the half-open leaf cut through its body.)
 * - A knock (`knock()`): on a visit, Mallow comes out and waves; asleep inside, the door swings wider for a moment and
 *   a few more "z"s drift out (`frame.dozed`), then it settles back ajar and Mallow sleeps on (the rig is never drawn);
 *   outside, the door gives a little rattle (Mallow turns to it: the director's part).
 * - Reduced motion: no walk, no squash, no swing: Mallow fades out where it stands (home) and the windows light; it fades
 *   back in to come out. Nothing here is the only sign of anything: the app shows an "inside" cue (`inside`).
 * - Inside (for any reason) the chimney gives a small puff now and then, unless `calm` (low stimulation or reduced
 *   motion).
 *
 * `inside` is true from when Mallow is through the door until it is out again: the app publishes it (useStage.inside).
 */
import { mulberry32 } from './wander';

export type HousePhase = 'out' | 'going-in' | 'inside' | 'coming-out';
export type HouseReason = 'sleep' | 'visit';
/** What a knock does now (see `knock`). */
export type KnockAnswer = 'come-out' | 'doze' | 'rattle';

/** The timeline (seconds). */
export const HOUSE_T = {
  /** Going in: the door swings open, Mallow squats, squishes through, the door shuts. */
  open: 0.55,
  squat: 0.3,
  travel: 1.0,
  close: 0.6,
  /** Coming out: the door opens, Mallow squeezes out, pops back to its shape, the door shuts. */
  outOpen: 0.45,
  outTravel: 0.85,
  pop: 0.45,
  outClose: 0.6,
  /** Reduced motion: a soft fade instead. */
  fade: 0.6,
  /** A knock while it sleeps inside: the door swings wider, holds while the "z"s drift out, and settles back ajar. */
  knockOpen: 0.45,
  knockHold: 1.8,
  knockClose: 0.7,
  /** The door easing to where it rests (ajar while Mallow sleeps inside, shut otherwise) when the reason changes. */
  ajar: 0.9,
  /** A knock with Mallow outside: the door's little rattle. */
  rattle: 0.6,
  /** The windows' warm light easing in once Mallow is through the door, and out once it has gone. */
  glowIn: 1.2,
  glowOut: 0.9,
} as const;

/** A short visit: how long, and how likely a knock at the door becomes one (× in the rain, × in Calm mode). */
export const VISIT = { seconds: [20, 40] as const, chance: 0.35, rain: 1.7, calm: 0.45 } as const;
/** A puff from the chimney now and then while Mallow is inside (seconds between). */
export const PUFF_EVERY = [5, 9] as const;
/**
 * How far open the door stands (of wide open) while Mallow sleeps inside, how far a knock swings it then, and how far a
 * rattle swings it (radians). Ajar shows the dark doorway (warm from dusk on) that the "z"s come out of.
 */
export const SLEEP_AJAR = 0.3;
export const KNOCK_OPEN = 0.62;
export const RATTLE_SWING = 0.1;

/**
 * Mallow's squish as it passes the doorway (scale across, up and along its way): narrow, a little lower, a little
 * longer. (b11, the owner: "fix when Mallow pops out the house": it was 0.6 × 0.7 × 1.4 — so flat and long it read as
 * a pill lying on its side, and it kept that shape well out on the lawn.)
 */
export const SQUISH = { x: 0.64, y: 0.86, z: 1.22 } as const;

/**
 * How far along the way in (`travel`: 0 at the door spot … 1 inside) Mallow's body meets the doorway: squished from
 * `full` in, its own shape again by `free` (out on the doorstep, clear of the wall). The squish follows where the body
 * is, not the clock, so it is round again the moment it is through.
 */
export const SQUISH_AT = { free: 0.28, full: 0.48 } as const;

/** The squish for a body this far along the way in (0: its own shape … 1: fully squished). */
export function squishAt(travel: number): number {
  return clamp01((travel - SQUISH_AT.free) / (SQUISH_AT.full - SQUISH_AT.free));
}

/** Chance that a knock at the door on a stroll becomes a visit (`rain`: today's island weather is rain; `calm`: Calm mode). */
export function visitChance(o: { rain: boolean; calm: boolean }): number {
  return Math.min(0.9, VISIT.chance * (o.rain ? VISIT.rain : 1) * (o.calm ? VISIT.calm : 1));
}

export interface HouseInput {
  /** The cottage stands in this place and Mallow may be inside here (Home or the Garden, hatched, past onboarding). */
  available: boolean;
  /** Sleeping inside (DirectorInput.sleepInside: asleep, and the person chose inside). */
  sleepInside: boolean;
  /** Something needs Mallow out at once (a cinematic is starting, the place changed): out, with no door. */
  outNow: boolean;
  /**
   * Something a visit ends for has started (the tiny-step moment, a focus or together session, Watch mode's nap, the
   * place without its cottage): on a visit, Mallow comes out.
   */
  endVisit: boolean;
  /** The wander brain holds Mallow at the door spot, facing the door (its `door` state). */
  atDoor: boolean;
  reduced: boolean;
  /** Low stimulation or reduced motion: no chimney puffs. */
  calm: boolean;
  /** The first frames (the app just opened): asleep inside is simply inside, with no walk. */
  snap: boolean;
  /** b11: someone is looking inside (the peek): a visit doesn't run out while they look. */
  stay?: boolean;
}

export interface HouseRig {
  /** The rig is drawn (false once Mallow is through the door; it is never drawn while inside). */
  visible: boolean;
  /** How far along the way in: 0 at the door spot … 1 inside, out of sight (the director places it between the two). */
  travel: number;
  /** Squash and stretch: across, up, along its way (1, 1, 1: its own shape). */
  sx: number;
  sy: number;
  sz: number;
  /** A small hop as it pops out (world units). */
  hop: number;
  /** Reduced motion's fade: 1 whole … 0 gone. */
  fade: number;
  /** It faces the door (going in; coming out: false). */
  facingIn: boolean;
}

export interface HouseFrame {
  phase: HousePhase;
  reason: HouseReason | null;
  /** Mallow is inside right now (through the door, not yet out again): published as useStage.inside. */
  inside: boolean;
  /** The wander brain should walk Mallow to the door and hold it there (to go in, and while it is in or coming out). */
  wantDoor: boolean;
  /** How far open the door stands: 0 shut … 1 wide open (× COTTAGE_DOOR.open), plus `rattle` (radians). */
  door: number;
  rattle: number;
  rig: HouseRig;
  /** The windows' extra warm light, 0 … 1 (day: soft; night: brighter — the director's palette). */
  glow: number;
  /** One-shots this frame. */
  puff: boolean;
  opened: boolean;
  closed: boolean;
  popped: boolean;
  /** A knock while it sleeps inside: the door swung wider, a few "z"s drift out of the doorway now. */
  dozed: boolean;
  rattled: boolean;
  /** Came out for a knock: wave now. */
  wave: boolean;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
const easeOut = (v: number) => 1 - (1 - clamp01(v)) ** 3;

type Step = 'idle' | 'open' | 'squat' | 'travel' | 'close' | 'fade' | 'knock-open' | 'knock-hold' | 'knock-close';

export class HouseVisit {
  private phase: HousePhase = 'out';
  private reason: HouseReason | null = null;
  private step: Step = 'idle';
  private t = 0;
  private glow = 0;
  private rattleT = -1;
  private puffLeft: number;
  private visitLeft = 0;
  /** A visit asked for (the stroll's knock turned into one, or QA): it goes in once Mallow is at the door. */
  private visitWanted = 0;
  private knockOut = false;
  /** A knock's one-shots, raised on the next frame only (`frame.dozed`, `frame.rattled`). */
  private dozeNext = false;
  /** Where the door stood when the current swing began (it opens from ajar as well as from shut). */
  private doorFrom = 0;
  /** This frame's step (seconds, clamped). */
  private dtNow = 0;
  private rattleNext = false;
  private rng: () => number;
  private wasReduced = false;
  readonly frame: HouseFrame = {
    phase: 'out',
    reason: null,
    inside: false,
    wantDoor: false,
    door: 0,
    rattle: 0,
    rig: { visible: true, travel: 0, sx: 1, sy: 1, sz: 1, hop: 0, fade: 1, facingIn: true },
    glow: 0,
    puff: false,
    opened: false,
    closed: false,
    popped: false,
    dozed: false,
    rattled: false,
    wave: false,
  };

  constructor(seed = 1) {
    this.rng = mulberry32(seed);
    this.puffLeft = this.range(PUFF_EVERY);
  }

  seed(seed: number): void {
    this.rng = mulberry32(seed);
  }

  private range(r: readonly [number, number]): number {
    return r[0] + (r[1] - r[0]) * this.rng();
  }

  /** Start a short visit (20–40 s, or `seconds`): it goes in once Mallow stands at the door. */
  visit(seconds?: number): void {
    if (this.reason === 'sleep') return;
    this.visitWanted = seconds ?? this.range(VISIT.seconds);
  }

  /** End a visit now (QA `house=out`, or something that needs Mallow): it comes out. */
  leave(): void {
    this.visitWanted = 0;
    this.visitLeft = 0;
  }

  /** Roll whether this knock at the door on a stroll becomes a visit (`visitChance`). */
  rollVisit(chance: number): boolean {
    return this.rng() < chance;
  }

  /** What a knock does right now (see the header), and start it. */
  knock(reduced: boolean): KnockAnswer {
    if (this.phase === 'inside' && this.reason === 'visit') {
      this.knockOut = true;
      this.leave();
      return 'come-out';
    }
    if (this.phase === 'inside' && this.reason === 'sleep') {
      if (this.step === 'idle') {
        this.doorFrom = this.frame.door;
        this.step = 'knock-open';
        this.t = 0;
        this.dozeNext = true;
      }
      return 'doze';
    }
    if (!reduced) this.rattleT = 0;
    this.rattleNext = true;
    return 'rattle';
  }

  /** QA / diagnostics. */
  info() {
    const f = this.frame;
    return {
      phase: f.phase,
      reason: f.reason,
      inside: f.inside,
      door: +f.door.toFixed(3),
      glow: +f.glow.toFixed(3),
      visitLeft: +this.visitLeft.toFixed(1),
      dozing: this.step === 'knock-open' || this.step === 'knock-hold' || this.step === 'knock-close',
      step: this.step,
    };
  }

  update(dt: number, i: HouseInput): HouseFrame {
    const f = this.frame;
    f.puff = f.opened = f.closed = f.popped = f.wave = false;
    // (a knock's one-shots are up for the frame after it came, and only that one)
    f.dozed = this.dozeNext;
    if (this.dozeNext) f.opened = true;
    f.rattled = this.rattleNext;
    this.dozeNext = false;
    this.rattleNext = false;
    const step = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 0;
    this.dtNow = step;
    this.t += step;
    // reduced motion turning on or off part way through: finish where it was heading
    if (i.reduced !== this.wasReduced) {
      this.wasReduced = i.reduced;
      if (this.phase === 'going-in') this.enterInside();
      else if (this.phase === 'coming-out') this.exitOutside();
    }

    // why Mallow would be inside now
    const sleep = i.available && i.sleepInside;
    if (this.visitWanted > 0 && (sleep || !i.available || i.endVisit)) this.visitWanted = 0;
    if (this.reason === 'visit' && this.phase === 'inside' && this.step === 'idle') {
      if (!i.stay) this.visitLeft -= step;
      if (i.endVisit || !i.available) this.visitLeft = 0;
    }
    const want: HouseReason | null = sleep ? 'sleep' : this.visitWanted > 0 || (this.reason === 'visit' && this.visitLeft > 0) ? 'visit' : null;

    if (i.outNow || (!i.available && this.phase !== 'out')) {
      // out at once, no door (a cinematic gathers on Mallow; a place without the cottage)
      this.exitOutside();
    } else if (this.phase === 'out') {
      if (want) {
        this.reason = want;
        if (i.snap && want === 'sleep') {
          this.enterInside();
          this.glow = 1;
        } else if (i.reduced) {
          this.begin('going-in', 'fade');
        } else if (i.atDoor) {
          this.begin('going-in', 'open');
        }
      }
    } else if (this.phase === 'inside') {
      if (want === 'sleep' && this.reason === 'visit') this.reason = 'sleep';
      // (awake mid-knock too: the door opens on from wherever it stands)
      if (!want) this.begin('coming-out', i.reduced ? 'fade' : 'open');
    }
    // (going in, it carries on through the door: if nothing wants it there by then, it comes straight back out)

    this.advance(i);

    // the windows' warm light: up once through the door, down once out
    const glowWant = this.phase === 'inside' || (this.phase === 'coming-out' && this.frame.rig.travel > 0.5) ? 1 : 0;
    this.glow = glowWant ? Math.min(1, this.glow + step / HOUSE_T.glowIn) : Math.max(0, this.glow - step / HOUSE_T.glowOut);

    // a puff from the chimney now and then while inside (none when calm)
    if (this.phase === 'inside' && !i.calm) {
      this.puffLeft -= step;
      if (this.puffLeft <= 0) {
        this.puffLeft = this.range(PUFF_EVERY);
        f.puff = true;
      }
    }

    // the rattle
    let rattle = 0;
    if (this.rattleT >= 0) {
      this.rattleT += step;
      const k = this.rattleT / HOUSE_T.rattle;
      // (small knocks outward against the latch, settling: inward the leaf would only meet its frame)
      rattle = k < 1 ? Math.abs(Math.sin(k * Math.PI * 4)) * RATTLE_SWING * (1 - k) : 0;
      if (k >= 1) this.rattleT = -1;
    }

    f.phase = this.phase;
    f.reason = this.phase === 'out' ? null : this.reason;
    // (through the door: once it is out of sight going in; out again: once it has popped out, or faded back in)
    f.inside = this.phase === 'inside' || (this.phase === 'going-in' && this.step === 'close') || (this.phase === 'coming-out' && (this.step === 'open' || this.step === 'travel' || this.step === 'fade'));
    // (reduced motion: no walk to the door — it fades where it stands)
    f.wantDoor = !i.reduced && (this.phase !== 'out' || !!want);
    f.glow = this.glow;
    f.rattle = rattle;
    return f;
  }

  private begin(phase: HousePhase, step: Step): void {
    this.phase = phase;
    this.step = step;
    this.t = 0;
    this.doorFrom = this.frame.door;
    if (phase === 'going-in' && this.reason === 'visit') {
      this.visitLeft = this.visitWanted > 0 ? this.visitWanted : this.range(VISIT.seconds);
      this.visitWanted = 0;
    }
    if (step === 'open') this.frame.opened = true;
  }

  private enterInside(): void {
    this.phase = 'inside';
    this.step = 'idle';
    this.t = 0;
    if (this.reason === 'visit' && this.visitLeft <= 0) this.visitLeft = this.visitWanted > 0 ? this.visitWanted : this.range(VISIT.seconds);
    this.visitWanted = 0;
    const r = this.frame.rig;
    r.visible = false;
    r.travel = 1;
    r.sx = r.sy = r.sz = 1;
    r.hop = 0;
    r.fade = 0;
    this.frame.door = this.doorRest();
  }

  /** Where the door rests now: ajar while Mallow sleeps inside, shut otherwise. */
  private doorRest(): number {
    return this.phase !== 'out' && this.reason === 'sleep' ? SLEEP_AJAR : 0;
  }

  private exitOutside(): void {
    this.phase = 'out';
    this.reason = null;
    this.step = 'idle';
    this.t = 0;
    this.visitLeft = 0;
    const r = this.frame.rig;
    r.visible = true;
    r.travel = 0;
    r.sx = r.sy = r.sz = 1;
    r.hop = 0;
    r.fade = 1;
    r.facingIn = true;
    this.frame.door = 0;
  }

  /** Run the current step of the timeline and write the door and the rig. */
  private advance(i: HouseInput): void {
    const f = this.frame;
    const r = f.rig;
    const T = HOUSE_T;
    if (this.phase === 'going-in') {
      r.facingIn = true;
      if (this.step === 'fade') {
        r.visible = true;
        r.travel = 0;
        r.fade = 1 - clamp01(this.t / T.fade);
        f.door = 0;
        if (this.t >= T.fade) this.enterInside();
        return;
      }
      if (this.step === 'open') {
        f.door = easeOut(this.t / T.open);
        // (it squats as the door finishes opening)
        const s = clamp01((this.t - (T.open - T.squat)) / T.squat);
        squat(r, s);
        if (this.t >= T.open) this.next('travel');
        return;
      }
      if (this.step === 'travel') {
        f.door = 1;
        const k = this.t / T.travel;
        r.travel = smooth(k);
        // (b11: up out of the squat on the doorstep, then the squish as the body meets the doorway — by where it is, not
        // the clock)
        const s = squishAt(r.travel);
        if (s > 0) squish(r, s);
        else squat(r, 1 - clamp01(k / 0.2));
        if (k >= 1) {
          r.visible = false;
          r.travel = 1;
          this.next('close');
        }
        return;
      }
      if (this.step === 'close') {
        // (shut, or back to ajar when it goes in to sleep)
        const rest = this.doorRest();
        f.door = rest + (1 - rest) * (1 - smooth(this.t / T.close));
        r.visible = false;
        if (this.t >= T.close) {
          f.closed = true;
          this.enterInside();
        }
        return;
      }
    }
    if (this.phase === 'inside') {
      // (never drawn in here: a knock shows the door and the "z"s, not Mallow)
      r.visible = false;
      r.travel = 1;
      const rest = this.doorRest();
      if (this.step === 'knock-open') {
        f.door = i.reduced ? KNOCK_OPEN : this.doorFrom + (KNOCK_OPEN - this.doorFrom) * easeOut(this.t / T.knockOpen);
        if (this.t >= T.knockOpen) this.next('knock-hold');
      } else if (this.step === 'knock-hold') {
        f.door = KNOCK_OPEN;
        if (this.t >= T.knockHold) this.next('knock-close');
      } else if (this.step === 'knock-close') {
        f.door = i.reduced ? rest : KNOCK_OPEN + (rest - KNOCK_OPEN) * smooth(this.t / T.knockClose);
        if (this.t >= T.knockClose) {
          f.closed = true;
          f.door = rest;
          this.step = 'idle';
          this.t = 0;
        }
      } else {
        // (eases to where it rests: ajar once it sleeps, shut on a visit; reduced motion: a cut)
        const d = rest - f.door;
        f.door = i.reduced ? rest : f.door + Math.sign(d) * Math.min(Math.abs(d), this.dtNow / T.ajar);
      }
      return;
    }
    if (this.phase === 'coming-out') {
      r.facingIn = false;
      if (this.step === 'fade') {
        r.visible = true;
        r.travel = 0;
        r.fade = clamp01(this.t / T.fade);
        f.door = 0;
        if (this.t >= T.fade) {
          this.finishOut();
        }
        return;
      }
      if (this.step === 'open') {
        // (from shut, or from ajar after a night inside)
        f.door = this.doorFrom + (1 - this.doorFrom) * easeOut(this.t / T.outOpen);
        r.visible = false;
        if (this.t >= T.outOpen * 0.7) this.next('travel');
        return;
      }
      if (this.step === 'travel') {
        f.door = Math.max(f.door, easeOut(this.t / (T.outOpen * 0.3) + 0.7));
        const k = this.t / T.outTravel;
        r.visible = true;
        r.fade = 1;
        r.travel = 1 - easeOut(k);
        // (b11: squished while the body is in the doorway, its own shape again as soon as it is through)
        squish(r, squishAt(r.travel));
        if (k >= 1) {
          r.travel = 0;
          this.frame.popped = true;
          this.next('squat');
        }
        return;
      }
      if (this.step === 'squat') {
        // the pop: back to its shape with a little bounce and a hop
        const k = clamp01(this.t / T.pop);
        f.door = 1;
        r.travel = 0;
        const b = Math.sin(k * Math.PI);
        r.sy = 1 + 0.16 * b * (1 - k);
        r.sx = r.sz = 1 / Math.sqrt(r.sy);
        r.hop = 0.07 * Math.sin(k * Math.PI);
        if (k >= 1) {
          r.sx = r.sy = r.sz = 1;
          r.hop = 0;
          this.next('close');
        }
        return;
      }
      if (this.step === 'close') {
        f.door = 1 - smooth(this.t / T.outClose);
        if (this.t >= T.outClose) {
          f.closed = true;
          this.finishOut();
        }
      }
    }
  }

  private finishOut(): void {
    const wave = this.knockOut;
    this.knockOut = false;
    this.exitOutside();
    this.frame.wave = wave;
  }

  private next(step: Step): void {
    this.step = step;
    this.t = 0;
  }
}

/** The squat before the squish (0 … 1): lower and wider. */
function squat(r: HouseRig, s: number): void {
  const k = Math.sin(clamp01(s) * Math.PI * 0.5);
  r.sy = 1 - 0.14 * k;
  r.sx = r.sz = 1 + 0.07 * k;
  r.hop = 0;
}

/** The squish through the doorway (0 … 1 of the way into it): long and narrow, a little lower. */
function squish(r: HouseRig, s: number): void {
  const k = smooth(s);
  r.sx = 1 + (SQUISH.x - 1) * k;
  r.sy = 1 + (SQUISH.y - 1) * k;
  r.sz = 1 + (SQUISH.z - 1) * k;
  r.hop = 0;
}
