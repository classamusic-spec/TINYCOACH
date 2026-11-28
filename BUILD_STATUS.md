# Build status — 2026-11-28 (v0.1.0, local-first preview)

Statuses: NOT_STARTED · IN_PROGRESS · IMPLEMENTED_UNTESTED · TESTED · MOCK_ONLY · BLOCKED · OWNER_REVIEW_REQUIRED.
Area detail: `docs/status/little-sprouts.md`, `docs/status/adult-features.md`.

## Verification (latest run)
| Check | Command | Result |
|---|---|---|
| Typecheck (strict) | `npm run typecheck` | 0 errors |
| Unit tests | `npm test` | 9 files, **90 passed** |
| E2E (all specs) | `npm run e2e` (+ `TC_PREVIEW_URL` for offline) | **14 passed** across mobile + desktop; core loop: **4 passed** (mobile iPhone 13 + desktop 1280×800): onboarding → 3-tap hatch → habit XP exactly once → undo → reload persists; demo → 2 steps → evolution cinematic → Blossom |
| E2E garden, care, simplified, reduced motion | `npx playwright test garden-care --project=mobile` | **4 passed**: buy + equip spends Dewdrops once; unaffordable never charges; care raises joy, cooldown can't farm; simplified Done/Not now; OS reduced-motion reaches the app |
| E2E offline (prod SW) | `TC_PREVIEW_URL=http://127.0.0.1:4173 npx playwright test offline --project=mobile` | **1 passed**: Little Sprouts + app shell render with the network off |
| Production build | `npm run build` | passes; PWA service worker precaches 64 entries (2.4 MB) |
| Canvas inspector (prod preview, hardware GPU) | `npm run inspect:canvas -- --url …/studio [--mobile]` | nonblank; heaviest state (Prism + woodland): desktop 140 calls / 147k tris / 24 textures, mobile 111 calls / 137k tris; across 30 review captures max 144 desktop — all within budgets (static batching) |
| Network audit (prod preview) | `/welcome /studio /little-sprouts /parent /legal` | 157 requests, **0 external**, SW active, 0 errors |
| Little Sprouts audit (agent, dev) | Playwright capture | 3,225 requests, 0 external, 0 console errors |

## Features
| Feature | Spec | Status | Key files | Evidence |
|---|---|---|---|---|
| Design system (tokens, light/dark/high-contrast, text scale, reduced motion, candy buttons, sheets/dialogs/toasts) | §6 | TESTED (visual) | `src/index.css`, `src/design-system/*` | screenshots light/dark; adult agent 90 shots |
| App shell, routing, lazy screens, child-session guard | §5, §13 | TESTED | `src/app/*` | e2e; guard per D-016 |
| Onboarding (8 steps, consent, demo path, interactive hatch) | §7 | TESTED | `src/features/onboarding/OnboardingFlow.tsx` | e2e steps 01–04 |
| 3D companion: 5 stages, expressions, 13 animation clips + sleep/focus bases, springs, look-at, accessories | §11, §19 | TESTED (visual + e2e) | `src/game/pet/*` | studio shots, e2e |
| Evolution cinematic + reveal; hatch cinematic | §11 | TESTED | `WorldDirector.ts`, `CelebrationLayer.tsx` | e2e 06–08 |
| 3D world: island, foliage (blooms with progress), props, pond shader, sky/time-of-day, atmosphere, 4 places | §12 | TESTED (visual) | `src/game/world/*` | day/dusk/night/moonlight shots |
| Home (HUD, care dock, thought bubbles, Today, Sunbeam, recommended step, routines) | §8 | TESTED | `src/features/home/*` | e2e + shots |
| Simplified (ADHD-friendly) Home | §10 | TESTED | `SimplifiedToday.tsx` | `garden-care.spec.ts` (Done completes, Not now never penalizes) + screenshot |
| XP / levels / evolution / Dewdrops / Sunbeam ledger | §9, §20 | TESTED | `src/game/rules/*`, `progressStore.ts`, `services/*` | `tests/unit/progression.test.ts`, `rules.test.ts` |
| Care (water/sun/play/tuck/pat), joy floor | §11 | TESTED | `rules/care.ts`, `CareDock.tsx` | unit tests + `garden-care.spec.ts` |
| Habits screens, editor, details | §9 | TESTED / IMPLEMENTED_UNTESTED | `src/features/habits/*` | adult status doc |
| Focus timer | §10 | TESTED | `src/features/focus/*` | 7 unit tests + shots |
| Mood check-in | §15 | TESTED | `src/features/mood/*` | 3 unit tests (note privacy asserted) |
| Coach | §16 | MOCK_ONLY | `coachService.ts` | labeled "Demo coach · offline, no AI"; 16 tests |
| Support + FAQ + local tickets | §24 | MOCK_ONLY | `src/features/support/*` | labeled "saved on this device" |
| Legal drafts (14) | §26 | OWNER_REVIEW_REQUIRED | `docs/legal/*` | banners on every page |
| Garden (wardrobe, places, forms gallery w/ 3D preview, keepsakes, achievements) | §12 | TESTED (purchase/equip/unaffordable) | `src/features/garden/*` | `garden-care.spec.ts` + shots |
| Little Sprouts (5 worlds, 12 games, stickers, session limits) | §13 | TESTED | `src/game/toddler/*` | 28 tests + 44 shots |
| Parent area (gate, PIN hash, controls) | §14 | TESTED | `src/features/parent/*` | agent status doc |
| Sound engine + 61-key manifest + procedural fallback + ambient lullaby | §17, §18 | TESTED (manifest) / IMPLEMENTED_UNTESTED (audio output) | `src/sound/*` | `tests/unit/sound.test.ts`; audible output not asserted headless |
| ElevenLabs integration | §17 | BLOCKED | manifest export only | `ELEVENLABS_API_KEY=MISSING`; batch manifest ready |
| Studio design-review route | §6 | TESTED | `src/features/studio/*` | shots |
| PWA (manifest, icons, SW, offline precache) | §4 | TESTED | `vite.config.ts`, `public/icons/*` | `offline.spec.ts` (prod preview, network off) |
| Backend (Express, Supabase, RLS, API) | §20–22 | NOT_STARTED | `docs/architecture/BACKEND_CONTRACT.md` | owner deferred |
| Auth, billing, email, admin, notifications delivery, analytics | §23–29 | NOT_STARTED | — | owner deferred |
| Capacitor native shells | §4 | NOT_STARTED | — | — |

## Visual quality (independent fresh-eyes reviews, rubric: threejs-aaa-graphics-builder visual-scorecard)
Round 1: 1.9 → round 2: 2.0 → round 3: **2.1** (hero 3, all other categories 2; premium bar = 2.3). Fixes applied after
round 3 are self-verified only. Full evidence: `artifacts/final-report.md` (audit script passes).

## Owner review needed
1. Faces added to Starbloom/Prism (refs have none) — D-005.
2. Seedling Pod design (original; not in the reference sheet).
3. Legal drafts; COPPA/Families review before any child-facing launch.
4. Audio: procedural dev fallback is not final brand audio; approve the ElevenLabs batch when a key is available.
5. Optional: generated hero meshes (Tripo) once credentials exist — current models are procedural.
