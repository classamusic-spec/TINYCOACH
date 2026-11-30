# Build status — 2026-11-29 (v0.1.0, local-first preview)

Statuses: NOT_STARTED · IN_PROGRESS · IMPLEMENTED_UNTESTED · TESTED · MOCK_ONLY · BLOCKED · OWNER_REVIEW_REQUIRED.
Area detail: `docs/status/little-sprouts.md`, `docs/status/adult-features.md`.

## Verification (latest run)
| Check | Command | Result |
|---|---|---|
| Typecheck (strict) | `npm run typecheck` | 0 errors |
| Unit tests | `npm test` | 34 files, **408 passed** (incl. gate safety, weekly habits, Sunbeam goal, welcome back, focus caps, backups, postcards, companion lines, loop-health ledger, growth by days showed up, calendar reminders, expeditions, bond + memories + week card, visitors/seasons/week bed, week strip, cross-tab sync, dialog layers, dream wake day, onboarding v3, companion camera fit, world art, habit icons, story stickers, UI stickers, demo never opens on last week's recap) |
| E2E (all specs) | `TC_PREVIEW_URL=http://127.0.0.1:4173 npx playwright test` | **30 passed** across mobile + desktop: onboarding v3 (one card, three breaths to hatch, reveal) → tour → first habit fills the Sunbeam → packing card → XP once → undo → reload; demo on day 7 → evolution → Blossom; splash; intro; welcome (Begin nudge, Terms sheet keeps the tick); Back after a reload; tour skip; backup/restore/install; garden/care/simplified/reduced motion; offline |
| E2E garden, care, simplified, reduced motion | `npx playwright test garden-care --project=mobile` | **4 passed**: buy + equip spends Dewdrops once; unaffordable never charges; care raises joy, cooldown can't farm; simplified Done/Not now; OS reduced-motion reaches the app |
| E2E offline (prod SW) | `TC_PREVIEW_URL=http://127.0.0.1:4173 npx playwright test offline --project=mobile` | **1 passed**: Little Sprouts + app shell render with the network off |
| Production build | `npm run build` | passes; 82 precache entries + 96 reminder files; first load ≈228 KB gz JS (React 67.5 + app ≈160, incl. preloaded shared chunks); sticker art in lazy chunks fetched right after start: habit icons ≈15, story ≈13, UI ≈4 KB gz, postcards (50 stamps, 6 scenes) warmed after start; three.js (189) and r3f (102) load only with the 3D world; Latin fonts preloaded |
| Canvas inspector (prod preview, hardware GPU) | `npm run inspect:canvas -- --url …/studio --state "stage=3;env=env-woodland" [--mobile]` | nonblank; heaviest state is now Blossom (4 blooms + leaf ears) + woodland: desktop 155 calls / 180k tris / 103 geometries, mobile 130 calls / 171k tris / 86 geometries — within budgets (≤300/750k, ≤150/300k); Home sweep of all 5 forms: mobile max 139, desktop max 165, 58–61 fps |
| Draw calls, after the art polish (dev, hardware GPU, test hooks) | `setState('stage=3;env=env-woodland;season=winter;visitors=frog+owl+bunny;bed=1111111')` | phone 124 calls / 241k tris (Honey bloom 123 / 268k), desktop 150 calls / 256k tris; plain woodland 118 / 145; 60 fps (was phone 143–146, desktop 168) |
| Page-by-page QA audit (agent, dev, 2026-11-28) | 15 routes × mobile/desktop × light/dark + flows | 0 page errors, 0 failed/external requests, 0 overflow; 8 P2 + ~18 P3 findings → fixed: bedtime sleep model (D-040), Today sheet scroll reset, Little Sprouts "End play" lands in the parent area, dark segmented contrast, larger-text Home/Garden/Focus, desktop hatch framing, "Habit planted" copy, 44px targets (reorder arrows, tiny chips, `sm` buttons, dots, sheet handle), no-spin "z", face decals on curved heads, hats on crowned forms, phone cinematic framing, Garden tab scroll + keepsake text, safe dialog focus, single desktop greeting, onboarding back/reload (D-041), toast stack, reminder toggles. Not changed: two-step child exit (safety), focus-timer indicator on Home (feature) |
| Network audit (prod preview) | `/welcome /studio /little-sprouts /parent /legal` | 157 requests, **0 external**, SW active, 0 errors |
| Little Sprouts audit (agent, dev) | Playwright capture | 3,225 requests, 0 external, 0 console errors |

## Features
| Feature | Spec | Status | Key files | Evidence |
|---|---|---|---|---|
| Parental gate v2 (typed times-table answer, lockout, safe PIN reset, one-time passes) | §Little Sprouts | TESTED (unit + component) | `src/game/toddler/engine/gate.ts`, `ParentGate.tsx`, `ParentArea.tsx` | tests/unit/toddler/gate-safety.test.tsx |
| Sunbeam fits your plan; hatch = first tiny step; welcome back + gentle week; focus caps | retention QW | TESTED (unit + e2e) | `progression.ts`, `economy.ts`, `WelcomeBack.tsx`, `OnboardingFlow.tsx` | progression/welcome-back/focus tests, core-loop e2e |
| Keep Mallow safe: backups, restore (file or transfer code), persistent storage, install moment, Bring Mallow home | retention QW | TESTED (unit + e2e; iOS emulated) | `src/features/safety/*`, `dataTools.ts` | tests/unit/backup.test.ts, tests/e2e/backup.spec.ts |
| 54 postcards in 6 sets + album; ~200 context-aware companion lines | retention QW | TESTED (unit) | `postcards.ts`, `petLines.ts`, Garden → Keepsakes | tests/unit/postcards.test.ts, petLines.test.ts |
| On-device loop-health ledger (Studio → Health) | retention QW | TESTED (unit) | `metricsStore.ts`, `loopMetrics.ts`, `LoopHealthPanel.tsx` | tests/unit/loopMetrics.test.ts |
| Forms grow by days showed up (2/7/20/45), progress v3 migration, demo starts on day 6 (D-048) | roadmap | TESTED (unit + e2e) | `evolution.ts`, `progressStore.ts`, `progression.ts`, `demo.ts`, `HomeHud.tsx` | rules/progression/loopMetrics tests; core-loop e2e (demo → Blossom) |
| Calendar reminders: static .ics per 15-minute slot + Google Calendar link; one-time Today nudge (D-050) | roadmap | TESTED (unit + Chromium); the iPhone calendar sheet not yet tried on a real device | `reminderIcs.ts`, `CalendarReminder.tsx`, `ReminderNudge.tsx`, `vite.config.ts`, `vercel.json` | tests/unit/calendar-reminder.test.tsx |
| Little expeditions: packing card, trips/dreams, return story → postcard → keepsake every 3rd trip, keepsake shelf (D-051) | roadmap | TESTED (unit + e2e + browser, light/dark, 375–390 px) | `game/services/expeditions.ts`, `rules/expeditionStories.ts`, `expeditionStore.ts`, `ExpeditionCard.tsx`, `KeepsakeShelf.tsx`, `CelebrationLayer.tsx` | tests/unit/expeditions.test.ts (54); core-loop e2e (packing dialog) |
| Bond moments: milestones, favorite reaction, 5 trick clips (D-052) | roadmap | TESTED (unit + visual) | `rules/bond.ts`, `services/bond.ts`, `bondStore.ts`, `PetRig.ts` ACTIONS, `BondCard.tsx` | tests/unit/bond-memories.test.ts |
| Memory Jar + monthly book + happy-memory offer (D-053) | roadmap | TESTED (unit + visual) | `src/features/memories/*`, `memoryStore.ts`, `CareDock.tsx` | tests/unit/bond-memories.test.ts |
| Week in bloom: 3D bed, Today strip, Monday card (D-054, D-057) | roadmap | TESTED (unit + visual) | `world/weeklyBed.ts`, `rules/week.ts`, `WeekStrip.tsx`, `WeekCard.tsx` | world-features, week-strip, bond-memories tests; Home shots incl. 390×664 |
| Garden visitors + Visitor book (D-055) | roadmap | TESTED (unit + visual) | `rules/visitors.ts`, `world/visitors.ts`, `visitorStore.ts`, `VisitorBook.tsx` | tests/unit/world-features.test.ts |
| Several tabs share one garden (D-058) | audit | TESTED (unit) | `stores/crossTab.ts`, every persisted store | tests/unit/audit-fixes.test.tsx |
| One layer at a time: Escape, inert app, moments wait their turn (D-059) | audit | TESTED (unit + e2e) | `design-system/layers.ts`, `feedback.tsx`, `CelebrationLayer.tsx`, `ExpeditionCard.tsx`, `HomeScreen.tsx` | tests/unit/audit-fixes.test.tsx |
| Splash v2: boot sky in index.html, time-of-day sky, honest lift, no tap swallowing, inert app (D-060) | audit | TESTED (e2e + browser timings) | `index.html`, `src/app/SplashScreen.tsx`, `vite.config.ts` (font preload) | first-run e2e; lift ≈1.6 s fast / 1.0 s reduced motion |
| Onboarding v3: persistent card, band-fit camera, sleeping seed, three breaths, faced reveal, Terms sheet, Back after reload (D-062) | audit | TESTED (unit + e2e + visual 390/375/1280, light/dark/reduced) | `src/features/onboarding/*`, `CoachMarks.tsx`, `WorldDirector.ts`, `cameraFit.ts` | onboarding/habitPicks/companion-camera tests; first-run + core-loop e2e |
| Art polish: companion fidelity, night, cinematics, NaN-safe shaders; world kit, lawn, path, realms, visitors, winter (D-064) | audit | TESTED (unit + visual) | `src/game/pet/*`, `src/game/world/*`, `VfxSystem.ts`, `WorldDirector.ts` | companion-camera + world-art tests; before/after boards in the session scratchpad |
| Sticker art: wardrobe, places, achievements, 50 postcard stamps, 6 scenes (D-064) | audit | TESTED (visual, light/dark, 32–128 px) | `src/design-system/stickers/*`, `GardenScreen.tsx`, `KeepsakeShelf.tsx`, `MemoryBook.tsx`, postcard surfaces | contact sheets |
| Drawn art replaces platform emoji: 69 habit icons (`HabitIcon`), 43 story stickers (incl. hedgehog and bunny visitors), 16 UI stickers; data keeps emoji; lazy art; 26 px toast art (D-065) | owner | TESTED (unit + visual, light/dark, 24–64 px sheets, 390×844 + 1280×800 shots; cold load never shows an empty box) | `src/design-system/stickers/{HabitIcon,habitIconKey,habits*,story*,storyLazy,visitors,ui,uiArt}.tsx`, habits/home/coach/garden/memories/settings/safety/parent/legal screens | tests/unit/habit-icons.test.tsx, story-stickers.test.tsx, ui-stickers.test.tsx |
| Winter on the island + winter shelf (D-056) | roadmap | TESTED (unit + visual; forced with `season=winter`) | `world/seasons.ts`, `atmosphere.ts`, `palette.ts`, `hats.ts`, `catalog.ts` | tests/unit/world-features.test.ts |
| Design system (tokens, light/dark/high-contrast, text scale, reduced motion, candy buttons, sheets/dialogs/toasts) | §6 | TESTED (visual) | `src/index.css`, `src/design-system/*` | screenshots light/dark; adult agent 90 shots |
| App shell, routing, lazy screens, child-session guard | §5, §13 | TESTED | `src/app/*` | e2e; guard per D-016 |
| Onboarding v2 (intro carousel, consent, demo path, name, goals, experience, tailored multi-habit picks, reminders & comfort, companion name, interactive hatch, vine progress, camera hints) | §7 | TESTED | `src/features/onboarding/*` | `core-loop.spec.ts`, `first-run.spec.ts`, `tests/unit/habitPicks.test.ts`; shots in `artifacts/ui-polish/` |
| 3D companion: 6 stages matched to owner refs (measured silhouettes), expressions, 13 animation clips + sleep/focus bases, springs, look-at, accessories | §11, §19 | TESTED (visual + e2e) | `src/game/pet/*` | studio shots, e2e |
| Crystal-glass Prism Guardian + character polish pass (D-039) | §11 | TESTED (visual) | `materials.ts` (pattern 5, occlusion, face-clear, glint), `PetRig.ts`, `sparkles.ts`, `StagePortrait.tsx` | 2× studio close-ups of every form, day/night/realm |
| Faces on Budling / Starbloom (white) / Prism (Sprout's face, D-037) | §11 | TESTED (visual) | `PetRig.ts` (`sproutFace`), `StagePortrait.tsx` | studio shots of open/happy/closed/o mouths per form; portrait sheet |
| Evolution realms: Honey bloom garden, Starlight grove, Prism isle (D-038) | §12 | TESTED (unit + visual + flow) | `src/game/world/realms.ts`, `palette.ts`, `sky.ts`, `WorldDirector.ts`, garden `catalog.ts`, `CelebrationLayer.tsx` | `tests/unit/realms.test.ts`; Home/studio shots day, dusk, night; Budling→Blossom reveal moves into the garden |
| Evolution cinematic + reveal; hatch cinematic | §11 | TESTED | `WorldDirector.ts`, `CelebrationLayer.tsx` | e2e 06–08 |
| 3D world: island, foliage (blooms with progress), props, pond shader, sky/time-of-day, atmosphere, 4 places | §12 | TESTED (visual) | `src/game/world/*` | day/dusk/night/moonlight shots |
| Home (HUD, care dock, thought bubbles, Today sheet v2: suggestion card, Sunbeam trail, soft habit cards that sink when done, reward chips) | §8 | TESTED | `src/features/home/*` | e2e + `artifacts/ui-polish/` shots (light/dark, mobile/desktop) |
| Docked tab bar (duotone icons, desktop dock) | §6 | TESTED (visual + e2e navigation) | `src/app/AppShell.tsx`, `src/design-system/navIcons.tsx` | shots; `garden-care.spec.ts` navigates via the bar |
| Brand splash + logo (once per session, theme before first paint) | §6 | TESTED | `src/app/SplashScreen.tsx`, `src/design-system/BrandLogo.tsx`, `index.html` | `first-run.spec.ts` (appears, lifts, not again on reload) |
| First-run Home tour (coach marks) | §7 | TESTED | `src/features/home/CoachMarks.tsx` | `core-loop.spec.ts` walks it; `first-run.spec.ts` skip persists |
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
1. ~~Faces added to Starbloom/Prism~~ — owner asked for the Sprout's face on Budling, Starbloom and Prism (D-037).
2. Seedling Pod design (original; not in the reference sheet).
3. Legal drafts; COPPA/Families review before any child-facing launch.
4. Audio: procedural dev fallback is not final brand audio; approve the ElevenLabs batch when a key is available.
5. Optional: generated hero meshes (Tripo) once credentials exist — current models are procedural.
