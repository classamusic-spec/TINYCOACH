# Design brief, core loop, and "level" plan

## Design brief
- **Player promise:** "A tiny friend grows because I took care of myself today."
- **Target feeling:** cozy, proud, unpressured, delighted.
- **Primary verb:** complete a tiny step (tap the check).
- **Secondary verbs:** care (water / sun / play / tuck in / pat), focus, check in, dress up, travel (places), name.
- **Core loop:** see the companion → do one step → instant feedback (burst + orbs + chime + hop) → growth ring fills.
- **Progression loop:** Sunbeam fills daily → postcard; levels every 50 XP; evolutions by days showed up (2/7/20/45) with cinematics; cosmetics.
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
| Peak | 5 steps | Sunbeam full → postcard keepsake |
| Milestone | thresholds | Level banner; evolution cinematic (dim world, charge, flash, new form, reveal card) |
| Recovery | anytime | Care actions, comfort hug after a low mood, rest day |
| Night | after bedtime | Companion naps, lanterns glow, fireflies; tuck-in ritual |

## Tuning knobs
`economy.ts` (XP/Dewdrops/caps/Sunbeam goal), `evolution.ts` (days-showed-up thresholds), `care.ts` (cooldowns, joy floor),
`PetRig.ts` ACTIONS (timings/amplitudes), `palette.ts` (time-of-day keys), `WorldDirector.ts` VIEW_SHOTS (framing).
