/**
 * Watch mode's pottering (flavor pass, watch track). While the island is being watched, the companion strolls more
 * often and stays longer where it goes, does a few quiet things of its own, and now and then naps. Pure and seeded
 * (no three.js, no clock), like the wander brain it tunes: the director feeds it dt each frame.
 *
 * - **Tempo** (`WATCH_TEMPO`, passed to the WanderBrain as `WanderInput.tempo`): rests of 5–12 s at home (Home: 10–28),
 *   the first one 3–6 s; visits of 7–14 s (4–9); a second spot half the time (a quarter); something small at home more
 *   often.
 * - **Its own picks**, reusing the existing clips: by the pond it sits and watches the water half the time instead of
 *   peeking in; by the snail it mostly sits and watches it rather than waving; at home it looks up at the clouds (the
 *   stars at night) more, and sits more at night.
 * - **Naps.** By night (the palette's night ≥ NAP.night) after 3–6 minutes of watching, for 2–4 minutes; by day after
 *   8–12 minutes, for 1–2. It walks home first, then sleeps the way it does at bedtime (the director's base pose), and
 *   wakes when the nap is over or Watch mode ends. Never under reduced motion (it idles and breathes), while it's asleep
 *   anyway, while it works alongside a timer, or in a cinematic.
 */
import type { Activity, Spot } from '@/game/world/walkMap';
import { mulberry32, type WanderTempo } from './wander';

/** By the pond: the chance it sits and watches the water instead of peeking in. */
export const POND_SIT = 0.5;
/** By the snail: the chance it sits and watches it instead of waving. */
export const SNAIL_SIT = 0.65;
/** Night, for its picks and naps (the palette's night, 0 by day … 1 at night). */
export const NIGHT = 0.6;

/** What it does at a spot while watched (null: the spot's own activity). */
export function watchActivity(spot: Spot, rng: () => number, night: number): Activity | null {
  void night;
  // (the frog in the pond still gets its wave)
  if (spot.id === 'pond' && !spot.visitor) return rng() < POND_SIT ? 'sit' : null;
  if (spot.visitor === 'snail') return rng() < SNAIL_SIT ? 'sit' : null;
  return null;
}

/** What it does during a rest at home while watched: mostly the sky (clouds by day, stars by night), or a sit. */
export function watchHomeActivity(rng: () => number, night: number): Activity {
  const r = rng();
  if (night >= NIGHT) return r < 0.5 ? 'sky' : r < 0.8 ? 'sit' : 'look';
  return r < 0.45 ? 'sky' : r < 0.7 ? 'sit' : r < 0.85 ? 'stretch' : 'look';
}

export const WATCH_TEMPO: WanderTempo = {
  rest: [5, 12],
  firstRest: [3, 6],
  activity: [7, 14],
  chainChance: 0.5,
  homeActChance: 0.6,
  homeAct: [5, 9],
  vary: watchActivity,
  homeActivity: watchHomeActivity,
};

/** Naps while watched: when one comes (seconds of watching) and how long it lasts (seconds), by day and by night. */
export const NAP = {
  dayAfter: [480, 720] as const,
  dayLength: [60, 120] as const,
  nightAfter: [180, 360] as const,
  nightLength: [120, 240] as const,
};

export interface PotterInput {
  /** Watch mode is on and Home shows. */
  watching: boolean;
  reduced: boolean;
  /** 0 by day … 1 at night (the palette's). */
  night: number;
  /** Asleep anyway (tucked in, or bedtime: rules/care.ts companionAsleep). */
  asleep: boolean;
  /** A cinematic, or working alongside a timer. */
  busy: boolean;
}

export class WatchPotter {
  /** Napping now (the director sends it home to sleep). */
  nap = false;
  /** Seconds watched since Watch mode started or the last nap ended. */
  private awake = 0;
  /** When this stretch's nap comes (seconds of `awake`); −1 until drawn. */
  private napAt = -1;
  private napLeft = 0;
  private forced: boolean | null = null;
  private rng: () => number;

  constructor(seed = 7) {
    this.rng = mulberry32(seed);
  }

  seed(seed: number): void {
    this.rng = mulberry32(seed);
  }

  /** QA (`setState('nap=on|off|auto')`): a nap forced on or off while watching; null = by the rules. */
  force(v: boolean | null): void {
    this.forced = v;
  }

  private range(r: readonly [number, number]): number {
    return r[0] + (r[1] - r[0]) * this.rng();
  }

  private wake(): void {
    this.nap = false;
    this.awake = 0;
    this.napAt = -1;
  }

  update(dt: number, i: PotterInput): boolean {
    const step = Math.min(0.1, Math.max(0, Number.isFinite(dt) ? dt : 0));
    if (!i.watching) {
      this.wake();
      return false;
    }
    const can = !i.reduced && !i.asleep && !i.busy;
    if (this.forced !== null) {
      this.nap = this.forced && can;
      return this.nap;
    }
    if (!can) {
      if (this.nap) this.wake();
      return false;
    }
    if (this.nap) {
      this.napLeft -= step;
      if (this.napLeft <= 0) this.wake();
      return this.nap;
    }
    const night = i.night >= NIGHT;
    if (this.napAt < 0) this.napAt = this.range(night ? NAP.nightAfter : NAP.dayAfter);
    // night falling part-way through brings the nap closer (it never moves later)
    if (night) this.napAt = Math.min(this.napAt, NAP.nightAfter[1]);
    this.awake += step;
    if (this.awake >= this.napAt) {
      this.nap = true;
      this.napLeft = this.range(night ? NAP.nightLength : NAP.dayLength);
    }
    return this.nap;
  }

  /** Diagnostics: napping, seconds watched this stretch, and when the nap comes. */
  info() {
    return { nap: this.nap, awake: Math.round(this.awake), napAt: Math.round(this.napAt), forced: this.forced };
  }
}
