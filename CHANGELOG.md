# Changelog

## Unreleased — Drawn art replaces the last emoji (2026-11-30)
- **Habit icons:** every icon a habit can carry is now a drawn sticker in the house style. That covers the picker's
  60, the templates, the categories, the coach's suggestions, the breakdown ladder and the part-of-day marks. People
  habits are acted out by a little sprout buddy. Saved habits keep their emoji, so no data changes, and an emoji the set
  doesn't know still shows as text.
- **Trips, world and memories:** 43 new stickers draw all 156 story panels, the packing card, the return story, the
  keepsake shelf, the evolution reveal, the visitors (now with a hedgehog and a bunny), tricks, the week card and its
  themes, the Memory Jar and the winter label.
- **Everywhere else:** toasts, Welcome back, the week strip, Settings, Mood, Focus, Support, backup and install, the
  parent area, the error card, the legal pages, the Habits empty states and onboarding's habit picks use drawn UI
  stickers or plain line icons.
- Toast art is one size (26 px) across the app. The new art loads in its own chunks right after the app starts, so the
  first load stays the same size.
- **Fix:** the demo no longer opens on a "Week in bloom" recap of its made-up history. It did on every weekday but
  Sunday, before people had seen anything.

## Unreleased — Audit fixes; splash, onboarding and art polish (2026-11-29)
- **Fixes from a fresh audit:**
  - Several open tabs now share one garden. Another tab's steps are read back instead of overwritten; an erase or
    restore elsewhere reloads every tab; a child session started in one tab reaches all of them.
  - One dialog at a time: Escape closes only the top one, the app behind is inert, and postcards and evolutions
    wait their turn. A welcome back is no longer lost under an evolution.
  - Dreams come home the next morning, not the same evening.
  - Seed taps before the hatch step don't count, and Back after onboarding never re-runs the hatch.
  - The Undo toast undoes the right day after midnight.
  - The Today date follows "My day starts at", and the riding postcard stays a surprise everywhere.
  - No vibration before the first tap, and a calm card instead of a blank page if a screen ever fails.
- **Splash:**
  - Painted from the very first frame in a sky that matches the world's time of day.
  - It lifts when the screen underneath is really there (about 1.6 s on a fast load, quicker for returning people).
  - It never swallows taps, keeps the app behind it untabbable, and the fonts are preloaded.
- **Onboarding:** smoother step changes, a camera that keeps the seed's face clear of the card and dollies in, a
  sleeping seed that wakes, a hold-to-breathe hatch, a reveal that faces you with your companion's first words, clearer copy,
  higher-contrast buttons, focus and screen-reader announcements, and a reduced-motion version throughout.
- **Companion art:**
  - One gloss highlight, cleanly carved feet, and ink and proportions checked against the reference sheets.
  - The Sprout's jelly crescent, moonlit at night.
  - A softer evolution flash and rays that keep the hero visible, and clear Prism glass with a drawn diamond.
  - The grey-frame glitch during the hatch is fixed.
- **World art:** the lawn no longer renders half dark; a crisp path; a hand-built cottage, bench, mailbox and pines;
  realms that keep the hero readable; inked visitors; a real frosty winter with an icy pond; dawn and dusk that look
  different. Fewer draw calls than before (phone peak 146 → about 126).
- **Sticker art:** wardrobe, places, achievements, 50 postcard stamps and 6 illustrated postcard scenes replace
  platform emoji in Garden, postcards, the Memory Book and the keepsake shelf.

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
