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
