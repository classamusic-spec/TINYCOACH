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
| Focus session | 1/min, max 25/session, 50/day | 3 (only when XP > 0) | `focus:<sessionId>`; < 2 min earns nothing |
| Level up (every 50 XP) | — | 10 | high-water mark `claimedLevel`: paid once per level ever |
| Evolution | — | 30 | `evolution:<stage>`: paid once per stage ever |
| Sunbeam full (5 tiny steps/day) | — | 15 | `sunbeam:<date>` + postcard (sequence) |

**Evolution thresholds:** Sprout 0 · Budling 100 · Blossom 250 · Starbloom 500 · Prism Guardian 900 (cumulative). Evolutions queue one
stage at a time, never regress, and keep overflow.

**Pacing:** ~4 small steps/day ≈ 40–55 XP/day → Blossom in ~2 days, Starbloom in ~1 week, Prism in ~2–3 weeks.

**Anti-farming:** awards are a set keyed by idempotency key; undo deletes the key, re-doing re-adds it, so net XP per key
is 0 or 1×. Level and evolution Dewdrops use high-water marks so XP dips can't re-trigger them. Care actions give joy, not
XP or Dewdrops. Unit tests: `tests/unit/progression.test.ts`.

**Spending:** Garden cosmetics 20–120 Dewdrops (`src/features/garden/catalog.ts`). Some are flavored by growth stage
(e.g. crown at Blossom) — never pay-to-unlock.
