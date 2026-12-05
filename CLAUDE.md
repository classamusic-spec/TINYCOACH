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
- Stores persist under `tc.<name>.v1` keys. `tc.littleSprouts.v1` is a retired key (D-098): nothing reads or writes it; only Settings → Your data and Delete all data remove it (`LEGACY_KEYS` in dataTools.ts).

## UI conventions
- Use the design system in `src/design-system` (Button, IconButton, Chip, Toggle, Slider, Segmented, TextField, Pill,
  ProgressRing/Bar, Sheet, Dialog, toast, brand icons). Tokens live in `src/index.css` (`bg-surface`, `text-ink`, `text-ink-soft`, `ring-line`, brand colors `leaf/lime/forest/sun/honey/dew/cosmic/...`).
- Fonts: Fredoka (display) + Nunito (body), bundled locally (no CDN — privacy).
- Touch targets ≥ 44px. Support dark, high-contrast (`hc:`), reduced motion (`reduced:`), text scale.
- Visible copy is warm, short, non-clinical. Notifications/pet lines never guilt ("Ready for one small step today?").
- Every interactive element gets an accessible name. Sound is never the only feedback.

## Security & privacy
- Never put secrets in client code; server-only env vars never get a `VITE_` prefix.
- Mood notes never go to logs, analytics, or AI providers by default. (There is no chat: the demo coach was removed, D-192.)
- Mock/demo integrations must be labeled as such in the UI and in BUILD_STATUS.md.

## Asset naming
`pet__{stage}__{emotion}__{pose}__v{n}` · `fx__{type}__{variant}__v{n}` ·
`env__{scene}__layer-{depth}` · `ui__icon__{name}` · `ui__button__{state}`. Procedural assets are documented in `docs/design/ART_BIBLE.md`.

## Status discipline
Statuses: NOT_STARTED · IN_PROGRESS · IMPLEMENTED_UNTESTED · TESTED · MOCK_ONLY · BLOCKED · OWNER_REVIEW_REQUIRED.
Never mark TESTED without running the test. Update `BUILD_STATUS.md` (lead merges per-area notes from `docs/status/*.md`).

## Parallel work ownership (current build)
- **Lead**: `src/game/{pet,world,scene,vfx}`, `src/features/{home,onboarding,garden,studio}`, `src/app`, `src/design-system`,
  `src/stores/{settings,profile,progress,habit,pet}Store.ts`, `src/game/{rules,services,core}`, `src/sound`, root docs.
- **Adult features agent**: `src/features/{habits,focus,mood,settings,support,legal}/**` (habits `catalog.ts` additive only),
  `src/stores/{mood,focus,support}Store.ts`, `src/game/services/{focus,mood}Service.ts`, `tests/unit/adult/**`,
  `docs/status/adult-features.md`, `docs/legal/**`.
- Do not edit files you don't own; ask the lead. Do not run `npm install` (report needed deps instead).
- Dev server ports: lead 5173, adult features 5175.
