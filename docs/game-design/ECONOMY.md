# Economy (source: `src/game/rules/economy.ts`)

Deterministic. No paid currency. No randomness in rewards.

| Source | XP | Dewdrops | Limit / idempotency key |
|---|---|---|---|
| Tiny habit | 5 | 1 | `habit:<id>:<localDate>` |
| Small habit | 10 | 2 | same |
| Big habit | 15 | 3 | same |
| Low-energy version (any size) | 5 | 1 | same key (one completion per day) |
| Routine bonus (all habits in a part of day, ≥2) | 10 | 2 | `routine:<part>:<date>`; revoked if a member is undone |
| Mood check-in | 5 | 1 | `mood:<date>` (once/day) |
| Focus session | 1/min, max 25/session, 50/day | 1 (< 10 min) · 2 (10–24) · 3 (25+), max 6/day | `focus:<sessionId>`; < 2 min earns nothing; at most one Sunbeam ray per day from focus |
| Level up (every 50 XP) | — | 10 | high-water mark `claimedLevel`: paid once per level ever |
| Evolution | — | 30 | `evolution:<stage>`: paid once per stage ever |
| Sunbeam full (the day's plan: 1–5 tiny steps) | — | 15 | `sunbeam:<date>` + postcard (54 cards in 6 sets that open with the forms; per-user deck order; nothing repeats until every reachable card has arrived) |
| Hatch (onboarding) | 5 | 1 | `hatch:first-step`; counts as the first Sunbeam ray, with the hatch day's goal = plan + 1 |
| Welcome back (2+ days away) | — | — | a pressed flower (16, fixed order, Garden → Keepsakes); at most once a week (`welcomedOn`); never grows with absence; no Dewdrops (D-088) |

**Evolution by days showed up (since 2026-11-29, D-048; the year-long arc since 2026-12-02):** Sprout at hatch ·
Budling after 3 days · Blossom 30 · Starbloom 120 · Prism Guardian 300. A day counts when it holds at least one Sunbeam step (habit, mood check-in, focus or
the hatch); undoing that day's only step un-counts it. Days need not be in a row, and nothing is lost by missing one.
Evolutions queue one stage at a time and never regress. XP still drives **levels** and their Dewdrops.

**Pacing:** for someone who shows up about five days a week: Budling in the first week, Blossom in the second month,
Starbloom in the sixth, Prism Guardian after about fourteen months (a daily player: Blossom in a month, Prism in ten).
Islets come at 60, 90, 155, 190, 225 and 255 days showed up at any form; each season brings nine postcards and four
finds of its own; a monthly recap looks back. A long arc that rewards coming back, which XP alone could be ground out in
a single long day.

**Anti-farming:** awards are a set keyed by idempotency key; undo deletes the key, re-doing re-adds it, so net XP per key
is 0 or 1×. Level and evolution Dewdrops use high-water marks so XP dips can't re-trigger them. Care actions give joy, not
XP or Dewdrops. Unit tests: `tests/unit/progression.test.ts`.

**Spending:** Garden cosmetics 20–120 Dewdrops (`src/features/garden/catalog.ts`). Some are flavored by growth stage
(e.g. crown at Blossom) — Dewdrops can never be bought. (D-194) A separate set of cosmetic extras comes with the optional
Supporter pack, paid once with money (items marked `supporter`); never anything that helps a person do things, never a
form, and never Dewdrops.

**Sunbeam goal (since 2026-11-29):** the day's goal is the number of tiny steps planned for that day (habits still
expected — met weekly goals don't count), clamped to 1–5 and fixed at the day's first step. Rest days and a chosen
"gentle week" plan a single step. Mood check-ins, focus (once a day) and low-energy versions all count. A claimed
Sunbeam stays full even if a step is undone.

**Roadmap batch (2026-11-29), no new currency:**
- **Trips (D-051, D-084):** the day's first tiny step packs one trip (one at a time; a full Sunbeam adds its postcard to the bag). Every
  3rd trip also brings a keepsake, in a fixed order (18 in all, then repeats). Dreams (night tuck-ins) bring a story only.
  Nothing expires and nothing is lost by not opening the app.
- **Bond (D-052):** +1 per care action at most once per that action's cooldown; never decreases. Milestones 10 / 25 /
  50 / 100 / 200 unlock a favorite-care reaction and the tricks twirl, peekaboo, flower sniff and thank-you bow. No
  XP or Dewdrops.
- **Winter shelf:** Snowflake bobble hat (45) and Cloud earmuffs (40) are buyable only in winter and say "Returns next
  winter" out of season; owned ones stay wearable all year. No countdowns, never "limited".

**Retention batch (2026-12-01), no new currency:**
- **Island decor (D-096):** 18 pieces in five slots (bench, lantern, flower bed, cottage paint, little extras), 60–220
  Dewdrops each, 2,240 in all; one piece per slot and every slot's default is free; a few wait for a form (flavour
  only); nothing timed or seasonal. Each completed postcard set offers a free framed set for the cottage.
- **Seasonal hats (D-092):** one per season (spring 45, summer 50, autumn 40; winter's two are unchanged), on the shelf
  in their season and "Returns next …" out of it; owned hats are worn all year.
- **Finds (D-091):** one per trip whose story is told, 36 in a fixed per-person order; no Dewdrops, no odds.
- **Welcome back (D-088):** a pressed flower instead of Dewdrops (see the table).

**Richer days (2026-12-02), no new currency:**
- **Bonus quests (D-100):** +2 XP once per quest; a done quest counts as the day's tiny step; at most one Sunbeam ray a
  day from quests.
- **Feeding (D-105):** a care action like the others (joy, bond, a cooldown of about 2 hours); snacks are free and
  never sold; favourites are fixed per person, found by trying.
- **Touch play (D-104):** a gesture counts as a pat at most once per the pat cooldown; nothing else is earned.
