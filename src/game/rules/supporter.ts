/**
 * The Supporter pack (b11; owner, 2026-12-05): one optional purchase, paid once, that adds the fun extras. Everything
 * that helps a person do things stays free forever: every habit, routine, timer and helper, Calm mode, the crisis
 * links, data export, and every companion form (growing into Blossom, Starbloom and Prism is never paid). The pack holds:
 * - each later form's own world (the Honey bloom garden, the Starlight grove, Prism isle): the form is free, the pack
 *   opens its world;
 * - alternate looks for every form (seasonal and night versions: rules/looks.ts);
 * - extra hats, decor sets and island themes (catalog items marked `supporter`);
 * - room styles for Mallow's house (looking inside is free; the extra furnishings are in the pack).
 *
 * The rules, plainly:
 * - **Never take anything away.** Whatever a person already owns stays theirs, pack or not (`itemOwned`). Before the
 *   lock first turns on, every device keeps the worlds of the forms it has already reached (`realmsToKeep`, run once).
 * - **The lock is off until the pack can be bought** (`SUPPORTER_GATE`). The App Store purchase comes in its own batch;
 *   until then everyone has everything (the web preview included), and nothing in the app mentions a price.
 * - **No pressure.** No countdowns, no "limited", no nagging: a locked thing says what it is and that it's in the pack,
 *   once, where the person found it.
 */
import type { CatalogItem } from '@/features/garden/catalog';

/**
 * Is the lock on? Off until the purchase exists (then the unlock batch turns it on). While off, `hasSupporter` is true
 * for everyone. QA can turn it on for one session (the dev hook `__TC_SUPPORTER__.gate(true)`), to test the locked
 * screens.
 */
export const SUPPORTER_GATE = false;

/** The pack's parts, in the order the pack's page shows them. */
export const SUPPORTER_PARTS = ['realms', 'looks', 'hats', 'decor', 'themes', 'room'] as const;
export type SupporterPart = (typeof SUPPORTER_PARTS)[number];

/** Does this person have the pack's extras now? (`gate`: the lock, `SUPPORTER_GATE` unless QA set it.) */
export function hasSupporter(o: { unlocked: boolean; gate: boolean }): boolean {
  return !o.gate || o.unlocked;
}

/** Just what `itemOwned` needs of a catalog item (decor and room pieces have the same fields). */
export type OwnableItem = Pick<CatalogItem, 'id' | 'price'> & { supporter?: boolean };

/**
 * Does the person have this item to use? Already owned: always (never taken away). A pack item: with the pack. A free
 * item (price 0, not in the pack): always. Anything else is bought with Dewdrops as before. (Growth gates, `minStage`,
 * and seasonal shelves are checked separately, as before.)
 */
export function itemOwned(item: OwnableItem, owned: readonly string[], supporter: boolean): boolean {
  if (owned.includes(item.id)) return true;
  if (item.supporter) return supporter;
  return item.price === 0;
}

/** Is it a pack item this person can't use yet (shows the pack's small label instead of a price)? */
export function lockedBySupporter(item: OwnableItem, owned: readonly string[], supporter: boolean): boolean {
  return !!item.supporter && !itemOwned(item, owned, supporter);
}

/**
 * The worlds a device keeps before the lock first turns on: the world of every form it has already reached (a form's
 * world is the environment whose `minStage` is that form). Run once per device (supporterStore `kept`); later
 * evolutions open their world only with the pack.
 */
export function realmsToKeep(stage: number, realms: readonly Pick<CatalogItem, 'id' | 'minStage'>[], owned: readonly string[]): string[] {
  return realms.filter((r) => r.minStage !== undefined && r.minStage <= stage && !owned.includes(r.id)).map((r) => r.id);
}
