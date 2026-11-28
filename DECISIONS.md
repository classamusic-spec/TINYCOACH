# Decisions

| ID | Date | Decision | Why |
|---|---|---|---|
| D-001 | 2026-11-28 | React 19 + Vite 8 + TS 5.9 (strict) + Tailwind 4 + R3F 9 / three r187 + Zustand 5 + motion 14 + React Router 7 | Latest stable with verified peer compatibility; TS 5.9 and Router 7 chosen over TS 7 / Router 8 for tooling/API certainty |
| D-002 | 2026-11-28 | Backend ignored for this build (owner request); everything local-first via persisted Zustand stores | Ship the experience first; `docs/architecture/BACKEND_CONTRACT.md` defines the server-authoritative port |
| D-003 | 2026-11-28 | Companion + world are **procedural** Three.js (no GLB) | Credential probe: TRIPO/GEMINI/ELEVENLABS all MISSING; procedural also gives full animation control (springs, expressions, evolution morph). Owner may later swap in generated hero meshes behind the `PetRig` interface |
| D-004 | 2026-11-28 | Evolution line = Seedling Pod (original) + owner refs 1–4 (Sprout, Blossom, Starbloom, Prism Guardian); thresholds 0/100/300/700 | 5 stages per V6, art per owner refs (refs override palette guidance) |
| D-005 | 2026-11-28 | Faces added to Starbloom and Prism (refs show none) | A tamagotchi-style companion must emote; flagged for owner review |
| D-006 | 2026-11-28 | Local day = IANA timezone + configurable `dayStartHour` (default midnight) | V6 §20 local-day boundary; night owls can shift |
| D-007 | 2026-11-28 | XP ledger = set of awards keyed by idempotency key; undo deletes the key | Makes check/uncheck farming impossible by construction |
| D-008 | 2026-11-28 | Care is non-punitive: joy 0–5 with a "content" floor; repeats animate but don't reward inside cooldowns | V6 philosophy: no punishment, no guilt |
| D-009 | 2026-11-28 | Procedural Web Audio "cozy synth" fallback for every sound key + generative ambient lullaby | No ElevenLabs key; real audio now, assets swap in via manifest without call-site changes |
| D-010 | 2026-11-28 | Speech uses on-device voices only (`localService`), never network voices | Child privacy; no text leaves the device |
| D-011 | 2026-11-28 | One persistent WebGL canvas behind adult routes; paused (`frameloop="never"`) on non-3D screens; never mounted in Little Sprouts | Avoid shader recompiles, save battery, keep child mode network/GPU-light |
| D-012 | 2026-11-28 | UI-aware off-axis lens shift (projection matrix x/y offsets) frames the companion where each screen leaves room | Keeps the pet visible above sheets/panels without awkward camera tilts |
| D-013 | 2026-11-28 | Post: mipmap bloom (threshold 0.9) + vignette + slight saturation + Neutral tone mapping; PCF shadows (r187 removed PCFSoft) | Pastel fidelity; bloom only on authored emissive |
| D-014 | 2026-11-28 | Parallel build: Little Sprouts agent + adult-features agent with strict file ownership (CLAUDE.md) | Scale; avoided merge conflicts |
| D-015 | 2026-11-28 | Base CSS in `@layer base` (unlayered rules beat Tailwind 4 utilities) | Bug found by the Little Sprouts agent |
| D-016 | 2026-11-28 | Child-session guard: while a Little Sprouts session is active, adult routes redirect to `/little-sprouts` | Prevents a reload from dropping a child into the adult app |
| D-017 | 2026-11-28 | Sheets/Dialogs portal to `document.body` | `<Page>` stacking contexts sat under the fixed nav |
| D-018 | 2026-11-28 | Focus Dewdrops paid only when the session earns XP (implicitly capped by the 50 XP/day focus cap) | Avoid a separate cap until server economy exists |
| D-019 | 2026-11-28 | TanStack Query not added yet | No server data in this build; add with the API client |
| D-020 | 2026-11-28 | Static batching of non-moving scenery by material (`src/game/world/batch.ts`); animated pieces flagged `userData.dynamic` | First fresh-eyes review flagged garden mobile at ~220 calls (budget 150) → now ~119 |
| D-021 | 2026-11-28 | Evolved stages use a chibi lathe body (big round head, soft neck, smaller belly, two feet) | Fresh-eyes review: the earlier bell body read as a "molar"; owner refs 2–4 have distinct head/body/legs |
| D-022 | 2026-11-28 | Later flower blooms appear nearest the companion's front lawn and pop in with sparkles | Ties the core loop (each step) to a visible world change near the focal point |
| D-023 | 2026-11-28 | Evolution charge tints the world to violet twilight instead of dimming | Review: dimming read as grey "mud" |
| D-024 | 2026-11-28 | Butterflies orbit behind the companion | Review: a pink wing crossing the face read as a glitch/tongue |
| D-025 | 2026-11-28 | Outgoing onboarding step cards are `inert` during their exit animation | Fast double-taps hit the old card's button and stalled onboarding (found by e2e) |
| D-026 | 2026-11-28 | Vite dev watcher ignores `artifacts/`, `playwright-report/`, `test-results/`, `dist/` | Playwright trace writes were triggering full page reloads mid-test |
| D-027 | 2026-11-28 | Home publishes the free screen band (HUD → sheet/panel) and the camera fits the companion inside it | Short phones hid the face behind the sheet; framing now adapts to any layout |
| D-028 | 2026-11-28 | Cinematic flash capped (0.5, LDR target) and charge glow reduced; ink lines barely flash | Reviews flagged flat white silhouettes at hatch/evolution peaks |
| D-029 | 2026-11-28 | Rainy Greenhouse swaps the cottage for a glass greenhouse + puddles; cottage batched separately | Review: "rainy greenhouse has no greenhouse" |

