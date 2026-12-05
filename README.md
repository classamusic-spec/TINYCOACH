# Mallow Days (formerly Tiny Coach)

**Small steps. Big growth.** A cozy, tamagotchi-style habit and wellness app. A 3D botanical companion lives on a
floating island, reacts to every tiny step you take, and evolves through six forms — Seedling Pod, Sprout, Budling,
Blossom, Starbloom, and Prism Guardian — each modelled from the owner's reference art.

This is a **local-first preview**: everything runs in the browser and stays on the device. The backend, accounts,
AI, billing, and notifications are designed but not wired (see `BUILD_STATUS.md`).

## Showcase
![The evolution line: Sprout, Budling, Blossom, Starbloom, Prism Guardian](docs/showcase/00-evolution-line.jpg)

| | | |
|---|---|---|
| ![Budling](docs/showcase/13-budling.jpg) | ![Blossom](docs/showcase/02-blossom.jpg) | ![Starbloom](docs/showcase/03-starbloom.jpg) |
| ![Home at dusk](docs/showcase/05-home-dusk.jpg) | ![Moonlight garden](docs/showcase/06-garden-moonlight.jpg) | ![Evolution reveal](docs/showcase/08-evolution-reveal.jpg) |
| ![Hatch](docs/showcase/09-hatch-reveal.jpg) | ![Evolution charge](docs/showcase/10-evolution-charge.jpg) | ![The Garden wardrobe in the rain](docs/showcase/11-greenhouse.jpg) |

## Run it
```bash
npm install
npm run dev          # http://127.0.0.1:5173
```
- First launch shows onboarding (ending with the hatch). Choose **Explore the demo** to start near the first evolution.
- `/studio` previews every stage, animation, accessory, place, and time of day.

## Commands
| | |
|---|---|
| `npm run build` / `npm run preview` | Production build (PWA) and preview on :4173 |
| `npm test` | Unit tests (Vitest) |
| `npm run e2e` | Playwright e2e (core loop, garden, care, simplified, reduced motion; mobile + desktop). Offline test needs `npm run build && npm run preview` and `TC_PREVIEW_URL=http://127.0.0.1:4173` |
| `npm run typecheck` | Strict TypeScript |
| `npm run shots -- --route /studio --states "a=stage=3;hour=21"` | Visual QA screenshots |
| `node scripts/capture-showcase.mjs` | Regenerate the companion shots in `docs/showcase/` (dev server running) |
| `npm run inspect:canvas -- --url http://127.0.0.1:4173/studio` | Canvas pixel + render-budget metrics |

## Docs
`MASTER_SPEC.md` (product) · `CLAUDE.md` (working rules) · `BUILD_STATUS.md` · `DECISIONS.md` ·
`docs/design/ART_BIBLE.md` · `docs/game-design/{CORE_LOOP,ECONOMY}.md` ·
`docs/architecture/BACKEND_CONTRACT.md` · `docs/legal/*` (drafts — require legal review) · `docs/archive/` (retired designs:
Little Sprouts, the toddler mode, retired 2026-12-01).
