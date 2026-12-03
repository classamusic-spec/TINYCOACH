# Design brief, core loop, and "level" plan

## Design brief
- **Player promise:** "A tiny friend grows because I took care of myself today."
- **Target feeling:** cozy, proud, unpressured, delighted.
- **Primary verb:** complete a tiny step (tap the check).
- **Secondary verbs:** care (water / sun / play / tuck in / pat), focus, check in, dress up, travel (places), name.
- **Core loop:** see the companion → do one step → instant feedback (burst + orbs + chime + hop) → growth ring fills.
- **Progression loop:** Sunbeam fills daily → a little trip that brings the postcard home next time; levels every 50 XP; evolutions by days showed up (3/30/120/300: about a year, 2026-12-02) with cinematics; a bond that grows with care; cosmetics.
- **Weekly loop:** Week in bloom (a flower per day showed up, fresh every Monday) and a Monday card with a seed for the week.
- **Fail/retry:** there is no fail. Missed days have no cost; rest days are explicit; low-energy versions always count.
- **Skill expression:** building a routine that fits your life (routine bonuses, Sunbeam), not speed or streaks.
- **Readability promise:** one recommended next step is always shown; progress is one ring + one bar + five suns.
- **Non-goals:** competition, leaderboards, streak pressure, loss mechanics, ads, randomized rewards.

## Core loop contract
User completes **a tiny step** to **grow their companion** while **the day moves on** (time of day, today's list);
success gives **XP, Dewdrops, Sunbeam, flowers, reactions**; skipping gives **nothing bad** — retry is always "now".

Proven in code + e2e (`tests/e2e/core-loop.spec.ts`): real taps complete a habit, XP changes exactly once, undo
reverts, reload persists, and the demo path triggers a real evolution cinematic.

## "Level" plan (a day on the island)
| Beat | When | What the world does |
|---|---|---|
| Arrival | open app | Greeting by time of day; companion glances at you; thought bubble |
| First decision | Today panel | "Your next tiny step" for the current part of day (+ low-energy version) |
| First reward | first check | Burst, XP orbs fly to ring, happy hop, toast with Undo |
| Escalation | 2+ steps in a routine | Routine bonus; celebrate animation; more flowers bloom |
| Peak | the day's first step; the day's plan (1–5 steps) | Any step packs a little bag for a trip and says when it's back (D-084); the full Sunbeam adds its postcard to the bag |
| Return | next open, 4+ h later or a new day | The trip story (3 panels) → the postcard → every 3rd trip a keepsake → a find for the Curiosity cabinet; a night tuck-in brings a dream story in the morning. From the 8th story on it waits in the mailbox (a Today notice, the mailbox's flag up) instead of opening by itself; a story told before is one short page (D-085) |
| Morning | first open after the wake-up hour | A tucked-in companion wakes with a stretch and a good-morning line (D-089) |
| Coming back | first open after 2+ days | A wave and a warm line; a pressed flower at most weekly; 7–13 days: Week in bloom too; 14+: "A fresh start?" at most once a month (D-088) |
| Week | first visit of a new week | Week in bloom card: last week's counts + a seed for the week; the bed and the Today strip start fresh |
| Milestone | thresholds | Level banner; evolution cinematic (dim world, charge, flash, new form, reveal card); a set/album/shelf complete; 50/100/200/365 days together; a habit takes root at 21 days and blooms at 66; islets at 60/90/155/190/225/255 days showed up at any form (D-089, D-094, D-095, arc batch) |
| Month | the first open in a new month | A small card looks back at last month: a few plain things that happened and one line from the companion (arc batch) |
| Season | the first open in a new season | A line and a toast; the island changes (petals, fireflies, falling leaves, snow); solstice lanterns, a seed for the year, full-moon nights (D-092, D-093) |
| Recovery | anytime | Care actions, comfort hug after a low mood, rest day |
| Night | after bedtime | Companion naps, lanterns glow, fireflies; tuck-in ritual |

## Tuning knobs
`economy.ts` (XP/Dewdrops/caps/Sunbeam goal), `evolution.ts` (days-showed-up thresholds), `care.ts` (cooldowns, joy floor),
`PetRig.ts` ACTIONS (timings/amplitudes), `palette.ts` (time-of-day keys), `WorldDirector.ts` VIEW_SHOTS (framing).
