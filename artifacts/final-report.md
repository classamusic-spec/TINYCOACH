# Tiny Coach — director evidence report (2026-11-28)

## Skill-loading ledger
- Director: active (threejs-game-director invoked via Skill tool)
- Gameplay systems: yes, loaded ~/.claude/skills/threejs-gameplay-systems/SKILL.md
- AAA graphics: yes, loaded ~/.claude/skills/threejs-aaa-graphics-builder/SKILL.md
- UI: yes, loaded ~/.claude/skills/threejs-game-ui-designer/SKILL.md
- Debug/profile: yes, loaded ~/.claude/skills/threejs-debug-profiler/SKILL.md
- QA/release: yes, loaded ~/.claude/skills/threejs-qa-release/SKILL.md
- 3D generator: yes (loaded), blocked — TRIPO_API_KEY=MISSING
- Image generator: yes (loaded), blocked — GEMINI_API_KEY=MISSING
- Audio generator: yes (loaded), blocked — ELEVENLABS_API_KEY=MISSING

## Reference ledger
- phase-playbook.md: yes · visual-scorecard.md: yes · implementation-blueprint.md: yes · model-recipes.md: yes ·
  render-recipes.md: yes · shader-cookbook.md: yes · technical-art.md: yes · game-feel.md: yes · ui-patterns.md: yes ·
  game-design-level-design.md: yes · qa inspector script (inspect-threejs-canvas.mjs): yes (copied to scripts/)
- Not loaded (not applicable): physics-engine-selection.md (no physics), endless-runner checklist, playtest-bot (no
  fail-state gameplay; real-input e2e used instead), generator api-notes (keys missing, no generation attempted).

## External asset sourcing
- Credential probe output: `TRIPO_API_KEY=MISSING` · `GEMINI_API_KEY=MISSING` · `ELEVENLABS_API_KEY=MISSING`
- Chosen sources (all procedural, blocker = MISSING keys):
  - Hero/player: procedural Three.js (`src/game/pet/*`) modeled from owner reference art.
  - Enemies/vehicles/weapons: n/a (non-combat app).
  - Signature props/pickups: procedural (watering can, sunbeam, XP orbs, sparkles).
  - World/sky/background: procedural (island, foliage, props, sky dome, cloud sea, islets).
  - Materials/textures/decals: procedural shaders (ToonGloss, water, sky, cloud) + canvas atlas.
  - Logos/icons/GUI art: hand-authored SVG (app icon, stage portraits, brand icons; toddler art kit).
  - Audio/SFX/voice: procedural Web Audio synthesis (61 keys) + generative ambient; on-device speech.
- External assets generated: no — blocker: credential probe MISSING for all three providers.
- Audio assets generated: no — ELEVENLABS_API_KEY=MISSING; `elevenLabsBatchManifest()` is ready for approval.

## Game design brief / core loop / level-encounter plan
See `docs/game-design/CORE_LOOP.md`: promise "a tiny friend grows because I took care of myself"; primary verb =
complete a tiny step; core loop proven by `tests/e2e/core-loop.spec.ts`; the "level" plan is a day on the island
(arrival → first decision → first reward → routine escalation → Sunbeam peak → evolution milestone → recovery → night).
No fail state by design (V6 philosophy).

## Phase ledger
- Gameplay systems: done — XP/levels/evolution/care/Sunbeam ledger; 90 unit tests; e2e real input.
- External asset sourcing: done (blocked) — probe MISSING; procedural chosen per surface.
- AAA graphics: done — authored companion (5 stages), world kit, shaders, VFX, post; before/after budgets.
- UI: done — HUD, care dock, Today sheet/panel, cinematic UI, onboarding, garden; desktop + mobile shots.
- Debug/profile: done — fixed stats reset under post, faceted normals, hatch double-cinematic, CSS layer bug, draw calls.
- QA/release: done — build, preview, network audit (0 external), offline SW test, e2e 14/14 (mobile + desktop), canvas inspector, 3 independent fresh-eyes reviews.

## Technical art
- Render budget (prod preview, hardware GPU, heaviest state = Prism + woodland): desktop **140 calls** / 147k tris /
  94 geometries / 24 textures (≤300/750k/300/60); mobile **111 calls** / 137k tris / 74 geometries / 24 textures
  (≤150/300k/200/40). Across 30 review captures the max is 144 calls (desktop).
- Before/after: studio desktop 220→130 calls, mobile 168→106; garden mobile 209→119; woodland mobile 168→129.
  Levers: instancing (pond stones, fence pickets, path pebbles, grass, flowers), merged micro-detail (bush blooms,
  mushroom dots, lantern bars), and static batching by material (`src/game/world/batch.ts`), with animated pieces
  (rocks, lantern glass, glow caps) kept separate or merged only per shared material instance.
- DPR cap 2 desktop / 1.75 mobile + PerformanceMonitor downscale; shadow map 2048/1024 PCF; post = bloom (threshold
  0.9) + hue/sat + vignette + Neutral tone mapping in one merged effect pass.
- VFX readability: bursts only on events (hatch shards + shockwave ring, evolution sparkles/petals, completion bloom
  pops near the companion, water stream, sun shaft, play ball, hearts, Zzz); butterflies routed behind the companion;
  flash capped so the hero never becomes a white silhouette; reduced motion scales VFX to 35%.

## Visual test harness
Added: `scripts/capture-screens.mjs` drives `window.__THREE_GAME_TEST_HOOKS__.setState("stage=3;hour=21;…")` for
deterministic captures (desktop 1280×800 + mobile 390×844); e2e screenshots at every flow beat. No pixel-diff
baselines yet (flake risk: animated idle + particles) — decision: keep scripted captures + metrics, add baselines with
a frozen-time hook later.

## Audio
Audio generator loaded; ELEVENLABS_API_KEY=MISSING. Procedural cozy-synth fallback covers all 61 keys (unit-tested
resolvability), generative ambient lullaby by time of day, ducking under speech, mute/volume/categories wired to
Settings. Audible output not asserted headless.

## Verification
Build passes; preview console/page errors 0; desktop + mobile screenshot sets in `artifacts/shots/review3/`,
`artifacts/shots/final3/`, `artifacts/e2e/`, `artifacts/adult/shots/`, `artifacts/little-sprouts/shots/`; canvas nonblank
with pixel metrics (`artifacts/canvas-inspection-final/`); network audit 0 external requests; offline SW test passes;
unit 90/90; e2e 14/14 (mobile + desktop).

## Visual scorecard
Mapping: Obstacles/enemies → care props & world interactables (non-combat app).
Scores are from three independent fresh-eyes reviewer subagents (no build context, complete capture sets).
Before = first review (round 1); after = latest review (round 3).

- Art direction: before 2 / after 2 - evidence: one pastel storybook language across companion, island, UI, time-of-day grades.
- Hero/player: before 2 / after 3 - evidence: five outlined jelly forms matching owner refs (Starbloom near-exact), expressive faces, springs.
- Obstacles/enemies: before 1 / after 2 - evidence: watering can + stream, play ball, sun shaft, distinct care buttons (care-* captures).
- Rewards/interactables: before 2 / after 2 - evidence: XP/Dewdrop/Sunbeam meters, flower bloom pops, evolution gift, 3D wardrobe.
- World/environment: before 2 / after 2 - evidence: layered floating island, four places incl. glass greenhouse, cloud sea, islets.
- Materials/textures: before 2 / after 2 - evidence: ToonGloss jelly, star/prism/crystal shaders, water, glass; world mostly flat colour.
- Lighting/render: before 2 / after 2 - evidence: time-of-day palettes, lantern pools, contact shadows, magic-hour cinematic tint.
- VFX/motion: before 2 / after 2 - evidence: event VFX (hatch cracks/shards/ring, evolution rays + stardust, bloom pops, Zzz).
- UI/HUD: before 2 / after 2 - evidence: genre HUD, care dock, Today sheet/panel, cinematic cards, 90 adult + 46 toddler screens.
- Performance evidence: before 2 / after 2 - evidence: renderer counts on every capture, budgets met, before/after draw calls.

Measured evidence: canvas-inspection-final (Prism + woodland): desktop colorEntropyBits 7.22 / edgeDensity 0.394 /
luminance.contrast 186 / dominantColorShare 0.057, calls 140/300; mobile 6.83 / 0.399 / 189 / 0.082, calls 111/150.
Renderer diagnostics in every `artifacts/shots/*/…-report.json`.

Fresh-eyes review: round 1 average 1.9 → round 2 average 2.0 → round 3 average **2.1** (hero 3, all others 2).
Average: **2.1** (premium bar 2.3, every category ≥ 2 — met for categories, not for average).
Automatic failures (round 3): "UI overlaps the companion / nav cuts text on short phones". Fixed AFTER round 3 and
self-verified only (not re-reviewed): level-ups become toasts on phones, ambient bubbles suppressed on short phones,
content fades under the nav, studio refits per stage; plus MSAA on mobile, charge light rays, rainbow belly stripes.

Verdict: **not yet premium per the rubric** (average 2.1 < 2.3). Next pass to cross the bar: distinct layouts and a
landmark per place, textured/trimmed world materials (bark, roof tiles, wood grain via procedural textures), and
rendered item thumbnails instead of emoji in the shop.
