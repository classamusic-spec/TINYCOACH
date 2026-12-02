# Little Sprouts + Parent area — build status

**RETIRED 2026-12-01 (D-0xx).** The owner decided Tiny Coach focuses on adults ("can we remove little sprouts").
The toddler mode, its parent area and parental gate, its 12 activities in 5 worlds, its art, CSS and tests were
removed. The design is archived in `docs/archive/LITTLE_SPROUTS.md` (the old status table is in git history, last at
2ff5317).

## What remains, and its status
| Item | Status | Files | Tests / evidence |
| --- | --- | --- | --- |
| `/little-sprouts…` and `/parent…` go to Home; a one-time note ("Little Sprouts has been retired. Everything else works as before.") in the Today sheet's notice slot, or a toast when Home's Today sheet isn't there; remembered in the profile (`sproutsRetiredNoteSeen`, no version bump) | TESTED | `src/app/SproutsRetired.tsx`, `src/app/App.tsx` | `tests/unit/sprouts-retired.test.tsx`, `tests/e2e/sprouts-retired.spec.ts` (both projects) |
| Saved data (`tc.littleSprouts.v1`) is never deleted by itself; Settings → Your data → "Little Sprouts saved data — Remove from this device" (with a confirm) shows only while it exists | TESTED | `src/features/settings/LegacySproutsRow.tsx`, `src/features/settings/dataTools.ts` (`LEGACY_KEYS`) | unit + e2e |
| Delete all data clears it (by name as well as by prefix); a backup restore ignores the backup's copy, keeps this device's, and never fails on it | TESTED | `dataTools.ts`, `src/features/safety/backup.ts` | `tests/unit/sprouts-retired.test.tsx`, `tests/unit/restore-and-tabs.test.ts`, e2e |
| Every entry point removed: Settings section, onboarding's "I'll also play Little Sprouts" switch, the Parent Guide in Privacy & legal, the support topic for new requests, the two FAQ answers (one "Where did Little Sprouts go?" answer instead) | TESTED | `SettingsScreen.tsx`, `onboarding/parts.tsx`, `legal/documents.ts`, `support/*` | e2e (Home, Settings, onboarding), `tests/unit/onboarding-consent.test.tsx` |
| `littleSproutsActive(pathname)` (`src/game/services/loopMetrics.ts`) kept with the same signature, always false | TESTED | `loopMetrics.ts` | `tests/unit/loopMetrics.test.ts` |
| The profile's `wantsLittleSprouts` stays in the saved shape, unused | TESTED (saves from 400cd95 still load) | `src/stores/profileStore.ts` | `tests/unit/saved-shapes.test.ts` |

## Follow-ups
- Guard call sites (`littleSproutsActive(…)`, `pathname.startsWith('/little-sprouts')`, `childMode` flags) are still in
  place and always false; they are cleaned up in a follow-up, after the parallel branches merge.
- The `toddler_*` sound keys, the `toddler` sound category (part of the settings saved shape) and the engine's
  `'toddler'` mode stay: the key list is canonical (MASTER_SPEC §17). Unused now.
- Legal drafts were changed only where they had become untrue; owner/legal review is needed (see the batch notes).
