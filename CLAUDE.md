# Tiny Coach — working memory for coding sessions

Read `MASTER_SPEC.md` (product), `BUILD_STATUS.md` (what is real vs mock), and `DECISIONS.md` before changing code.

## Product identity
- **Tiny Coach** — "Small steps. Big growth." A cozy, premium, tamagotchi-style habit & wellness app.
- A 3D botanical companion lives on a floating-island diorama and evolves through 6 stages
  (Seedling Pod → Sprout → Budling → Blossom → Starbloom → Prism Guardian). Owner reference art for stages 1–5 is in
  `docs/design/reference/` and **overrides** palette/shape suggestions in older briefs.
- Original IP only: no copied characters, logos, melodies, UI, or names from other apps/games.
- No shame, no punishment, no pet death/sickness/sadness for inactivity, no loot boxes, no manipulative urgency.

## Commands
- `npm run dev` (Vite, 127.0.0.1:5173) · `npm run build` · `npm run typecheck` · `npm test` (Vitest) · `npm run e2e` (Playwright)
- Visual QA: `npm run shots` (screenshots → `artifacts/`), `npm run inspect:canvas -- --url <url>`.

## Architecture rules
- Front end only for now (React 19 + TS strict + Vite 8 + Tailwind 4 + R3F/three + Zustand + motion). Backend is a
  documented contract (`docs/architecture/BACKEND_CONTRACT.md`), not wired. Everything is local-first.
- **Single sources of truth** — never duplicate these:
  - Economy numbers: `src/game/rules/economy.ts` · Stages: `src/game/rules/evolution.ts` · Care: `src/game/rules/care.ts`
  - Granting/revoking XP & Dewdrops: ONLY via `src/game/services/progression.ts` (`grant`/`ungrant`, idempotency keys).
  - Habit completion: `src/game/services/habitService.ts`.
  - Sound keys: `src/sound/soundEvents.ts`; per-key config: `src/sound/soundManifest.ts`; playback: `sound` from `src/sound/soundEngine.ts`.
- Presentation reacts to `gameEvents` (`src/game/core/events.ts`). Listeners never contain business rules.
- 3D companion actions: `useStage.getState().trigger('happy')` or emit `pet:react`. Screens pick the world view with
  `useStageView('home' | 'garden' | 'focus' | 'onboarding' | 'studio')`; non-3D screens use `<Page>` (opaque) from `src/app/AppShell.tsx`.
- Stores persist under `tc.<name>.v1` keys. Little Sprouts uses its own namespace `tc.littleSprouts.v1` and must never read adult stores except parent settings it owns.

## UI conventions
- Use the design system in `src/design-system` (Button, IconButton, Chip, Toggle, Slider, Segmented, TextField, Pill,
  ProgressRing/Bar, Sheet, Dialog, toast, brand icons). Tokens live in `src/index.css` (`bg-surface`, `text-ink`, `text-ink-soft`, `ring-line`, brand colors `leaf/lime/forest/sun/honey/dew/cosmic/...`).
- Fonts: Fredoka (display) + Nunito (body), bundled locally (no CDN — child privacy).
- Adult touch targets ≥ 44px; toddler primary targets ≥ 72px. Support dark, high-contrast (`hc:`), reduced motion (`reduced:`), text scale.
- Visible copy is warm, short, non-clinical. Notifications/pet lines never guilt ("Ready for one small step today?").
- Every interactive element gets an accessible name. Sound is never the only feedback.

## Child safety (Little Sprouts)
- Local-first, offline-capable, no network calls, no analytics, no AI, no purchases, no external links, no mic/camera/location.
- Entering/exiting requires the parental gate. Session limits end gently. Speech uses on-device voices only (`sound.speak`).
- `sound.setMode('toddler')` while in child mode; restore `'adult'` on exit.

## Security & privacy
- Never put secrets in client code; server-only env vars never get a `VITE_` prefix.
- Mood notes, coach chats, and child data never go to logs, analytics, or AI providers by default.
- Mock/demo integrations must be labeled as such in the UI and in BUILD_STATUS.md.

## Asset naming
`pet__{stage}__{emotion}__{pose}__v{n}` · `toddler__pet__{stage}__{emotion}__{pose}` · `fx__{type}__{variant}__v{n}` ·
`env__{scene}__layer-{depth}` · `ui__icon__{name}` · `ui__button__{state}`. Procedural assets are documented in `docs/design/ART_BIBLE.md`.

## Status discipline
Statuses: NOT_STARTED · IN_PROGRESS · IMPLEMENTED_UNTESTED · TESTED · MOCK_ONLY · BLOCKED · OWNER_REVIEW_REQUIRED.
Never mark TESTED without running the test. Update `BUILD_STATUS.md` (lead merges per-area notes from `docs/status/*.md`).

## Parallel work ownership (current build)
- **Lead**: `src/game/{pet,world,scene,vfx}`, `src/features/{home,onboarding,garden,studio}`, `src/app`, `src/design-system`,
  `src/stores/{settings,profile,progress,habit,pet}Store.ts`, `src/game/{rules,services,core}`, `src/sound`, root docs.
- **Little Sprouts agent**: `src/game/toddler/**`, `src/features/parent/**`, `tests/unit/toddler/**`, `docs/status/little-sprouts.md`, `docs/game-design/LITTLE_SPROUTS.md`.
- **Adult features agent**: `src/features/{habits,focus,mood,coach,settings,support,legal}/**` (habits `catalog.ts` additive only),
  `src/stores/{mood,focus,coach,support}Store.ts`, `src/game/services/{focus,mood,coach}Service.ts`, `tests/unit/adult/**`,
  `docs/status/adult-features.md`, `docs/legal/**`.
- Do not edit files you don't own; ask the lead. Do not run `npm install` (report needed deps instead).
- Dev server ports: lead 5173, Little Sprouts 5174, adult features 5175.
