# Changelog

## Unreleased — Roadmap batch 2: trips, a living island, bond and memories (2026-11-29)
- **Little expeditions:** when the Sunbeam fills, Mallow packs a little bag. The next time you open the app (4+ hours
  later or on a new day) it's home with a 3-panel trip story, the day's postcard and, every third trip, a keepsake for
  the shelf. Tucking in at night brings a dream story in the morning. Nothing expires; Mallow is always home when you
  open the app.
- **Week in bloom:** a flower bed by the cottage and a 7-flower strip in Today grow a flower for each day you showed
  up this week, fresh every Monday; a Monday card recaps last week (counts only) and offers a seed for the week.
- **Garden visitors:** a frog, owl, hedgehog, songbird, bunny, ladybug or snail visits based on your own week, with a
  Visitor book in Garden → Keepsakes.
- **Winter on the island** (from 1 Dec in the north, 1 Jun in the south): snowfall, frost, snow caps, a snowman, and
  two winter hats that return every winter.
- **Bond moments:** care builds a bond that only grows; milestones unlock new tricks (twirl, peekaboo, flower sniff,
  thank-you bow), a favorite-care reaction and new lines.
- **Memory Jar and monthly book:** an optional one-line note at tuck-in, a jar of notes, a month page you can share
  (counts only unless you include notes), and a happy memory offered after a low mood.
- Garden → Keepsakes now holds the bond card, the Memory Jar, postcards, trip keepsakes, visitors and achievements.

## Unreleased — Grow by showing up, Mallow, calendar reminders (2026-11-29)
- **Grow by showing up:** forms now grow after 2 / 7 / 20 / 45 days you showed up (any tiny step counts), not XP.
  Undoing a day's only step un-counts that day; forms never go back. Saved progress rebuilds its days from past
  steps. The demo starts on day 6, so its first check-in brings Blossom. XP still drives levels.
- **Mallow:** the companion's suggested name is now Mallow (was Pip). Names people already chose are untouched.
- **Gentle reminders without a server:** Settings → Reminders adds a daily reminder to your own calendar (Apple,
  Outlook or Google) at the time you pick; the reminder holds no personal details and the calendar owns it. After a
  win on day 2+, Today offers it once ("Not now" is forever). Real push notifications are planned in
  `docs/architecture/BACKEND_CONTRACT.md`, waiting on owner approval.
- **Roadmap:** `docs/ROADMAP.md` covers the next two months.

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
