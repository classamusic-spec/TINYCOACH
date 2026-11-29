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
| Welcome back (2+ days away) | — | 5 | `welcome:<date>`; at most once a week, never grows with absence |

**Evolution thresholds:** Sprout 0 · Budling 100 · Blossom 250 · Starbloom 500 · Prism Guardian 900 (cumulative). Evolutions queue one
stage at a time, never regress, and keep overflow.

**Pacing:** ~4 small steps/day ≈ 40–55 XP/day → Blossom in ~2 days, Starbloom in ~1 week, Prism in ~2–3 weeks.

**Anti-farming:** awards are a set keyed by idempotency key; undo deletes the key, re-doing re-adds it, so net XP per key
is 0 or 1×. Level and evolution Dewdrops use high-water marks so XP dips can't re-trigger them. Care actions give joy, not
XP or Dewdrops. Unit tests: `tests/unit/progression.test.ts`.

**Spending:** Garden cosmetics 20–120 Dewdrops (`src/features/garden/catalog.ts`). Some are flavored by growth stage
(e.g. crown at Blossom) — never pay-to-unlock.

**Sunbeam goal (since 2026-11-29):** the day's goal is the number of tiny steps planned for that day (habits still
expected — met weekly goals don't count), clamped to 1–5 and fixed at the day's first step. Rest days and a chosen
"gentle week" plan a single step. Mood check-ins, focus (once a day) and low-energy versions all count. A claimed
Sunbeam stays full even if a step is undone.
