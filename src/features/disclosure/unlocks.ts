/**
 * Progressive disclosure (flavor pass): which parts of the app are shown yet. Day one shows Mallow, care and Today;
 * the rest appears as the person keeps showing up, each part with one quiet introduction.
 *
 * BASE STUB (lead): everything is unlocked. The shell track replaces the bodies with the real rules (days showed
 * up), the saved record (`tc.disclosure.v1`) and the introductions. Other tracks code against this API only: keep
 * these names and signatures (new keys may be added).
 */
export type UnlockKey =
  /** the Island tab: the journal, the wardrobe and places */
  | 'island'
  /** trips: the day's first step packs Mallow's bag to explore the island */
  | 'trips'
  /** Watch mode's button on Home */
  | 'watch'
  /** the week card */
  | 'week'
  /** bonus quests on Today */
  | 'quests'
  /** Dewdrops and the wardrobe shop */
  | 'wardrobe';

/** Is this part of the app shown yet? Safe to call anywhere (no React). */
export function isUnlocked(key: UnlockKey): boolean {
  void key;
  return true;
}

/** React: the same answer, re-rendering when it changes. */
export function useUnlocked(key: UnlockKey): boolean {
  void key;
  return true;
}
