/**
 * Progressive disclosure (flavor pass): which parts of the app are shown yet. Day one shows Mallow, care and Today;
 * the rest appears as the person keeps showing up, each part with one quiet introduction.
 *
 * Shared contract 1 — other tracks call `isUnlocked(key)` / `useUnlocked(key)` only (names and signatures are fixed;
 * new keys may be added here). The shell track builds the rest:
 * - rules.ts: the schedule, in days showed up (never calendar days), and who keeps what;
 * - store.ts / record.ts: the saved record `tc.disclosure.v1` (when each part was shown and introduced);
 * - check.ts: looks again only when the app opens or comes back, a new day begins, onboarding finishes or the demo
 *   loads — never in the middle of something;
 * - IntroNotes.tsx: the quiet notes ("Show me" · "OK").
 * Test override: localStorage `tc.disclosure.v1` = `{"state":{"all":true},"version":1}` shows everything, with no
 * introductions.
 */
export type UnlockKey =
  /** the Island tab: the journal, the wardrobe and places */
  | 'island'
  /** trips: the day's first step packs Mallow's bag to explore the island */
  | 'trips'
  /** Watch mode's button on Home */
  | 'watch'
  /** the week card (and Week in bloom's strip beside Today) */
  | 'week'
  /** bonus quests on Today */
  | 'quests'
  /** Dewdrops and the wardrobe shop */
  | 'wardrobe';

export { isUnlocked, useUnlocked, useShown, shownNow, useDisclosure, __resetDisclosure } from './store';
export { DISCLOSURE_STORE_KEY } from './record';
