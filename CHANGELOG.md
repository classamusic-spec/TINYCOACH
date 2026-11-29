# Changelog

## Unreleased — Audit fixes and retention quick wins (2026-11-29)
- **Child safety:** the parental gate takes a typed times-table answer (no multiple choice), sends wrong answers back
  to the hold step and locks for a minute after three; "Forgot PIN?" can never let anyone straight through; gate
  passes are one-time, so Back during play meets the gate again.
- **Fixes:** Garden can't charge twice (closing dialogs go inert); weekly habits stop being "due" once the week's
  goal is met; undo un-queues the evolution it triggered (and no Undo offers mid-evolution); a leftover onboarding
  draft can't pre-tick Terms and deep links can't skip them; legal pages no longer trap you in a Back loop; old saves
  with Blossom queued go through Budling.
- **Faster first load:** React gets its own chunk; three.js and the 3D layer load only with the world (≈220 KB
  less compressed JS before the first screen); the splash lifts sooner on slow devices.
- **Retention:** the Sunbeam fits your plan (1–5 steps) so everyone can earn the daily postcard; hatching is the
  first tiny step (and a head start toward the first postcard); a warm welcome back with a small gift and a
  "fresh start" choice after a long break, including a gentle week; focus can no longer be farmed for Dewdrops.

## Unreleased — Evolution looks match the owner's art; Budling; UI polish (Finch-feel bottom, splash, onboarding v2)
- Evolution line is now 6 stages: Seedling Pod → Sprout → **Budling** (new owner art) → Blossom → Starbloom → Prism
  Guardian, thresholds 0/100/250/500/900; saved progress migrates without anyone changing form or losing Dewdrops.
- Every evolved form rebuilt from measured reference silhouettes: one chibi body (wide head, neck notch, nub arms, stub
  feet), Blossom's long leaf ears + daisy-and-bloom crown + brown oval face, Starbloom's crystal crown and double gold
  ink, Prism's gems, pale diamond, teal leaves and rainbow arch; faceless where the sheets are faceless; flat sticker
  shading lit from the upper left like the art. 2D portraits redrawn to match; studio framing fits each silhouette.
- Brand: Sprout logomark, leaf-dotted wordmark and lockup (`BrandLogo.tsx`); animated splash once per session over a
  dawn or night sky; the saved theme is applied before first paint.
- Bottom UI: docked soft tab bar with original duotone icons and a gliding active blob (floating dock on desktop).
- Today sheet: “+” in the header, the companion’s suggestion card with a squishy big check, a chunky Sunbeam trail
  toward a postcard, soft habit cards with reward chips, finished rows sink with a spring, low-energy options tucked
  into row details, new Check in / Focus tiles; the expanded sheet stops under the HUD.
- Onboarding v2: swipeable 3-slide intro (evolution strip built from the stage rules), welcome + terms, your name,
  goals, experience, up to three tailored first habits (+ write your own), reminders & comfort, name the companion,
  tap-to-hatch; growing-vine progress; per-step camera framing; desktop docks the card beside the seed.
- First-run Home tour (3 spotlights, skippable, remembered).

## 0.1.0 — 2026-11-28 (local-first preview)
- Procedural 3D companion with five evolution stages from the owner's reference art, full expression set, 13 animation
  clips, spring secondary motion, accessories, hatch and evolution cinematics.
- Floating-island world with real time of day, four places, progress-driven flower blooms, ambient life, PWA icons.
- Home, onboarding, garden, studio; habits, focus, mood, coach (offline demo), settings, support, legal drafts.
- Little Sprouts toddler mode (5 worlds, 12 mini-games) + gated parent area.
- XP / Dewdrops / Sunbeam ledger with idempotent awards; procedural sound engine with 61 event keys + ambient lullaby.
- 90 unit tests, 4 e2e runs, canvas render-budget checks, production network audit.
