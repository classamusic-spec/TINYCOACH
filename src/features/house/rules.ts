/**
 * Mallow's house in the app (b10, track "app"): what the interface decides around the cottage, as pure rules (no
 * stores, no DOM). The contract is game/rules/house.ts (where Mallow sleeps, `sleepsInside`); the 3D world publishes
 * whether Mallow is inside right now (`useStage.inside`), for sleep or a short visit. These decide the rest:
 * - **The question, asked once** (`asksWhereToSleep`): the first tuck-in asks where Mallow sleeps until a place is
 *   saved (on that card, or in Settings). "Not now" saves 'outside', so it never comes back either way.
 * - **The "inside" cue** (`houseCue`): on a visit, or asleep inside. Mallow never disappears without the cue saying
 *   where it is.
 * - **Care while inside** (`careWaitsForKnock`): asleep inside, care works exactly as it does asleep outside (Wake, or a
 *   care that wakes it first; the world walks it out). On a short daytime visit there is nobody on the island to care
 *   for, so every care button says the same plain thing instead (`insideCareText`), with a Knock button. One rule for
 *   all five.
 * - **The knock's answer** (`knockAnswer`): which of Mallow's lines a knock gets (features/home/lines/house.ts), from
 *   the cue's Knock button or a tap on the cottage.
 * First-load and tiny (Home's care buttons and HUD read it); the rest of the house's words are in words.ts, which only
 * the lazy chunks load.
 */
import type { SleepPlace } from '@/game/rules/house';

/** The tuck-in asks where Mallow sleeps until a place is saved (Settings, or the card's own answer or "Not now"). */
export function asksWhereToSleep(saved: SleepPlace | null | undefined): boolean {
  return saved !== 'outside' && saved !== 'inside';
}

/** What the cue says: Mallow inside on a visit, or asleep inside. */
export type HouseCue = 'visit' | 'asleep';

/** The cue while Mallow is inside (the world's `useStage.inside`), or null while it is outside. */
export function houseCue(inside: boolean, asleep: boolean): HouseCue | null {
  if (!inside) return null;
  return asleep ? 'asleep' : 'visit';
}

/**
 * On a short visit inside (awake), a care tap waits for a knock: it says so instead of acting on an empty island.
 * Asleep inside, care works as it does asleep outside.
 */
export function careWaitsForKnock(inside: boolean, asleep: boolean): boolean {
  return inside && !asleep;
}

/** What a care tap says during a visit (also the toast if the note's chunk can't load). */
export const insideCareText = (name: string): string => `${name} is inside. Knock to call it out.`;

/** Which answer a knock gets: by where Mallow is and whether it sleeps. */
export type KnockAnswer = 'visit' | 'asleepInside' | 'outside' | 'asleepOutside';

export function knockAnswer(inside: boolean, asleep: boolean): KnockAnswer {
  if (inside) return asleep ? 'asleepInside' : 'visit';
  return asleep ? 'asleepOutside' : 'outside';
}

/** b11 (a peek inside): what decides whether "Look inside" is offered now. */
export interface PeekContext {
  /** The world's view: only Home and the Island screen (garden) show the cottage up close. */
  view: string;
  /** The cottage stands in this place (walkMap.ts `cottageShown`). */
  cottage: boolean;
  /** Hatched (there is a Mallow to have a house). */
  hatched: boolean;
  /** An evolution or a hatch cinematic. */
  cinematic: boolean;
  /** The tiny-step moment is playing (useStage.stepping). */
  stepping: boolean;
  /** The first-run tour (or onboarding) isn't over. */
  tour: boolean;
  /** Watch mode. */
  watching: boolean;
  /** The monthly time-lapse. */
  timelapse: boolean;
  /** A focus timer is running (Mallow works alongside it). */
  focus: boolean;
  /** A "Do it together" session. */
  together: boolean;
  /** The world says something is going on (care props out, Sunshine, a nap in Watch mode…: peekBridge.ts). */
  busy: boolean;
}

/**
 * Is "Look inside" offered? Looking inside is free, wherever the cottage stands, on Home or the Island screen — never
 * during a cinematic, the tiny-step moment, care, a focus or together session, onboarding and its tour, Watch mode or
 * the time-lapse. (While it is open, the same rule closing it is the peek's own: features/house/PeekLayer.tsx.)
 */
export function peekOffered(c: PeekContext): boolean {
  if (c.view !== 'home' && c.view !== 'garden') return false;
  if (!c.cottage || !c.hatched) return false;
  return !c.cinematic && !c.stepping && !c.tour && !c.watching && !c.timelapse && !c.focus && !c.together && !c.busy;
}
