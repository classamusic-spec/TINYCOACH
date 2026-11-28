# Little Sprouts + Parent area — build status

Owner: Little Sprouts agent · Updated: 2026-11-28 · Design: `docs/game-design/LITTLE_SPROUTS.md`

## Verification run
- `npx tsc -p tsconfig.json --noEmit` → 0 errors (whole project, after the lead's index.css fix).
- `npx vitest run tests/unit/toddler` → **2 files, 28 tests passed** (`logic.test.ts`, `rules.test.ts`).
- Playwright capture `node artifacts/little-sprouts/capture.mjs http://127.0.0.1:5174` (isolated Vite server, own dep cache):
  44 screenshots at 390×844 (2× DPR, touch) and 1280×800; **0 console errors, 0 page errors, 0 requests outside the local dev server**
  (3,225 requests audited, all `127.0.0.1:5174`). Report: `artifacts/little-sprouts/qa-report.json`; images: `artifacts/little-sprouts/shots/`.
- Real-input paths driven: parental gate (press-and-hold + worded arithmetic answer), dashboard, start → map, one interaction in each of the
  12 games, a full Water the Sprout completion → reward screen, session-limit → rest screen → gate → parent menu, sticker book.

## Features
| Feature | Spec | Status | Files | Tests / evidence |
| --- | --- | --- | --- | --- |
| Parental gate (hold 2s + PIN or worded arithmetic, forgot-PIN fallback) | §13, §14 | TESTED | `controls/ParentGate.tsx`, `controls/HoldButton.tsx`, `engine/gate.ts` | rules.test (challenge has no digits, answer in options; salted SHA-256 PIN verify) + Playwright gate flow |
| Parent PIN set/change/remove (hash only) | §14 | IMPLEMENTED_UNTESTED (UI) / TESTED (hashing) | `features/parent/PinManager.tsx` | hash round-trip unit test; dialog not driven in e2e |
| Parent dashboard (start, limit, voice, 12 toggles, all-worlds, difficulty, volume, reduced motion, summary, privacy, reset/delete) | §14 | TESTED (render + start path) | `features/parent/ParentDashboard.tsx`, `ParentArea.tsx` | screenshots 03/03b; store tests for reset/delete |
| Session limit (finish current activity, gentle rest, gate to continue, "5 more minutes" only after limit) | §14 | TESTED | `engine/session.ts`, `engine/hooks.ts`, `screens.tsx`, `controls/ParentMenu.tsx` | rules.test (grace, extension) + screenshots 30/31 |
| Child-mode entry/exit only via gate; session persists across reload | §13 | TESTED | `screens.tsx` (StartScreen), `LittleSproutsApp.tsx` | screenshots 04/05 |
| World map: 5 floating islands, path, Sprout hops, locked islands asleep, unlock celebration, map flowers grow with stars | §13 | TESTED (render) | `worlds/WorldMap.tsx`, `worlds/worlds.ts`, `art/Island.tsx` | screenshots 05/06; unlock rules unit-tested |
| 12 mini-games (water, sunshine, color, shapes, animals, counting, clean-up, music, bubbles, feelings, memory, bedtime) | §13 | TESTED (logic + one real interaction each); full completion driven for Water | `activities/*.tsx`, `activities/logic/index.ts` | logic.test (color/shape/counting/memory/rhythm/feelings/animals/growth) + screenshots 10-game-* |
| Rewards: stars, 29 stickers, world stickers, sticker book | §13 | TESTED | `rewards/rewards.ts`, `rewards/StickerBook.tsx`, `rewards/StickerCard.tsx` | rules.test (order, world sticker once) + screenshots 20/40 |
| Spoken instructions + replay (on-device voices only, default off) | §13, §17 | IMPLEMENTED_UNTESTED | `engine/audio.ts` | headless Chromium has no local voices; pictorial hint always plays |
| Pictorial hint hand on every game + replay button | §13 | TESTED (render) | `controls/kit.tsx` (HintHand), `engine/GameShell.tsx` | screenshots |
| Local-first storage, namespace isolation, delete without touching adult data | §13 privacy | TESTED | `local-storage/storage.ts`, `local-storage/toddlerStore.ts` | rules.test (throws on adult keys, only tc.littleSprouts.v1 written, adult keys survive delete) |
| Network silence in child mode | §13, §28 | TESTED (dev server) | — | Playwright request audit: 0 foreign requests |
| Sound: toddler mode on enter / adult on exit, parent volume drives toddler + voice buses | §17 | IMPLEMENTED_UNTESTED (audio output not asserted headless) | `engine/hooks.ts` | code review; no console errors |
| Reduced motion (parent toggle + OS/app) | §13 | IMPLEMENTED_UNTESTED | `toddler.css`, `engine/hooks.ts`, BubblePop still mode | — |
| Toddler Sprout art (`toddler__pet__sprout__{idle,happy,excited,sleepy,curious,yawn,sad,surprised,silly,grumpy}`) + full SVG sticker kit | §13, §19 | TESTED (visual) | `art/*.tsx` | screenshots |

## Known gaps / follow-ups
- Offline install (service worker/PWA) is the lead's release task; Little Sprouts itself makes no network calls and uses bundled fonts.
- No automated e2e test committed in `tests/e2e` (the capture script under `artifacts/little-sprouts/` is the current harness).
- Speech is English-only and depends on the device having a local voice; when none exists the game stays fully pictorial.
- Production-build network audit (`vite preview`) not run here; dev-server audit only.
- COPPA / Families policy legal review still required before launch (see design doc).
