/**
 * Mallow's house (b10): where Mallow sleeps, and whether it is inside (pure rules; no stores, no three.js).
 *
 * The owner (2026-12-04): Mallow can go inside its cottage, and the person chooses where it sleeps — outside on the
 * lawn under its quilt (as before, D-182/D-183) or inside the house. The choice is asked once, at a tuck-in, and kept;
 * it can be changed in Settings and from the tuck-in card. Until it is chosen, Mallow sleeps outside, as it always did.
 *
 * Contract between the batch's tracks:
 * - the app works out `sleepsInside(…)` each frame and hands it to the 3D world (`DirectorInput.sleepInside`);
 * - the world walks Mallow to the cottage door and in when it sleeps inside, and out again when it wakes, and
 *   publishes whether Mallow is inside right now, for any reason (`useStage.inside`: sleeping inside, or a short visit
 *   on a stroll or in the rain);
 * - a tap on the cottage is a knock: the world emits `house:knock` (`inside`: whether Mallow was inside), plays its
 *   answer, and the app may say a line.
 */

/** Where Mallow sleeps: outside on the lawn under its quilt, or inside its cottage. */
export type SleepPlace = 'outside' | 'inside';
export const SLEEP_PLACES: readonly SleepPlace[] = ['outside', 'inside'];

/** The place in effect: the one chosen, or outside until one is (as before b10). */
export const sleepPlaceOf = (chosen: SleepPlace | null | undefined): SleepPlace => (chosen === 'inside' ? 'inside' : 'outside');

/**
 * Does Mallow sleep inside right now? Only while it sleeps (tucked in, or its bedtime nap: rules/care.ts
 * `companionAsleep`) and the person chose inside.
 */
export function sleepsInside(asleep: boolean, chosen: SleepPlace | null | undefined): boolean {
  return asleep && sleepPlaceOf(chosen) === 'inside';
}
