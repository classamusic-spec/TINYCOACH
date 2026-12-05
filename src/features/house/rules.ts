/**
 * Mallow's house in the app (b10, track "app"): what the interface says and does around the cottage, as pure rules (no
 * stores, no DOM). The contract is game/rules/house.ts (where Mallow sleeps, `sleepsInside`); the 3D world publishes
 * whether Mallow is inside right now (`useStage.inside`), for sleep or a short visit. These decide the rest:
 * - **The question, asked once** (`asksWhereToSleep`): the first tuck-in asks where Mallow sleeps until a place is
 *   saved (on that card, or in Settings). "Not now" saves 'outside', so it never comes back either way.
 * - **The "inside" cue** (`houseCue`, `houseCueText`): on a visit, "Mallow is inside the house."; asleep inside, "Mallow
 *   is asleep inside." Mallow never disappears without the cue saying where it is.
 * - **Care while inside** (`careWaitsForKnock`): asleep inside, care works exactly as it does asleep outside (Wake, or a
 *   care that wakes it first; the world walks it out). On a short daytime visit there is nobody on the island to care
 *   for, so every care button says the same plain thing instead, "Mallow is inside. Knock to call it out.", with a
 *   Knock button. One rule for all five.
 * - **The knock's answer** (`knockAnswer`): which of Mallow's lines a knock gets (features/home/lines/house.ts), from
 *   the cue's Knock button or a tap on the cottage.
 * Interface copy here is plain and literal, in the third person; Mallow's own words live in the lines module.
 */
import { sleepPlaceOf, type SleepPlace } from '@/game/rules/house';

/** The tuck-in asks where Mallow sleeps until a place is saved (Settings, or the card's own answer or "Not now"). */
export function asksWhereToSleep(saved: SleepPlace | null | undefined): boolean {
  return saved !== 'outside' && saved !== 'inside';
}

/** The two choices, in this order everywhere (outside first: where it always slept). */
export const SLEEP_CHOICES: readonly SleepPlace[] = ['outside', 'inside'];

/** Each choice's words under its picture (the card and Settings). */
export const SLEEP_PLACE_LABEL: Readonly<Record<SleepPlace, string>> = {
  outside: 'Outside, under its quilt',
  inside: 'Inside the house',
};

/** The bedtime note's quiet line: where it sleeps now (outside until chosen). */
export function sleepingWhere(saved: SleepPlace | null | undefined): string {
  return sleepPlaceOf(saved) === 'inside' ? 'Sleeping inside' : 'Sleeping outside';
}

/** The question's title, by name. */
export const sleepQuestion = (name: string): string => `Where should ${name} sleep?`;

/** Settings' label, by name. */
export const sleepSettingLabel = (name: string): string => `Where ${name} sleeps`;

/** What the cue says: Mallow inside on a visit, or asleep inside. */
export type HouseCue = 'visit' | 'asleep';

/** The cue while Mallow is inside (the world's `useStage.inside`), or null while it is outside. */
export function houseCue(inside: boolean, asleep: boolean): HouseCue | null {
  if (!inside) return null;
  return asleep ? 'asleep' : 'visit';
}

/** The cue's words, by name. */
export function houseCueText(cue: HouseCue, name: string): string {
  return cue === 'asleep' ? `${name} is asleep inside.` : `${name} is inside the house.`;
}

/** Said (to screen readers) when Mallow is out of the house again. */
export const outsideAgainText = (name: string): string => `${name} is outside.`;

/** The Knock button's name, by name (its visible word is "Knock"). */
export const knockLabel = (name: string): string => `Knock on ${name}’s door`;

/**
 * On a short visit inside (awake), a care tap waits for a knock: it says so instead of acting on an empty island.
 * Asleep inside, care works as it does asleep outside.
 */
export function careWaitsForKnock(inside: boolean, asleep: boolean): boolean {
  return inside && !asleep;
}

/** What a care tap says during a visit. */
export const insideCareText = (name: string): string => `${name} is inside. Knock to call it out.`;

/** Which answer a knock gets: by where Mallow is and whether it sleeps. */
export type KnockAnswer = 'visit' | 'asleepInside' | 'outside' | 'asleepOutside';

export function knockAnswer(inside: boolean, asleep: boolean): KnockAnswer {
  if (inside) return asleep ? 'asleepInside' : 'visit';
  return asleep ? 'asleepOutside' : 'outside';
}
