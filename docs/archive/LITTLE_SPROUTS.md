> **Retired 2026-12-01 (D-0xx).** The owner decided Tiny Coach focuses on adults, so Little Sprouts and its parent
> area were removed from the app. This is the design as it shipped, kept for reference only; nothing here describes
> the current app. The code lives in git history (last at commit 2ff5317: `src/game/toddler/**`,
> `src/features/parent/**`, `tests/unit/toddler/**`).
>
> What remains in the app:
> - `/little-sprouts…` and `/parent…` go to Home; the first time ever, a note says "Little Sprouts has been retired.
>   Everything else works as before." (`src/app/SproutsRetired.tsx`).
> - Saved data under `tc.littleSprouts.v1` is never deleted by itself. Settings → Your data shows "Little Sprouts saved
>   data — Remove from this device" while it exists; Delete all data clears it too; a backup restore ignores it
>   (`LEGACY_KEYS` in `src/features/settings/dataTools.ts`).
> - The profile's `wantsLittleSprouts` stays in the saved shape, unused.
>
> The world map as it looked: [little-sprouts-map.jpg](little-sprouts-map.jpg).

# Tiny Coach — Little Sprouts Adventure (design + privacy)

Parent-supervised play for ages ~2–5. A real little game world, not big adult buttons.
Spec: MASTER prompt §13–14. Code (removed): `src/game/toddler/**`, parent area `src/features/parent/**`.

## Player promise
"Help Sprout and friends with tiny, happy jobs." Calm, tactile, always successful.

## Core loop
1. A grown-up starts play from the parent area (or the "grown-up needed" start screen) through the parental gate.
2. The child picks an activity bubble on an island (pictorial, no reading). Sprout hops there first.
3. A pictorial hint hand shows the motion; an optional spoken instruction plays (replay button, top right).
4. Simple interaction → immediate positive feedback (sound + bounce + sparkle). Wrong answers just wiggle back; after two misses the right target glows. No fail state, no timers.
5. Finish → reward screen: +1 star, a sticker when one is due, "new world" when an island wakes → back to the map.
6. When the parent's session limit is reached the current activity finishes, then a gentle "Time to rest" screen; a grown-up decides what's next.

## Worlds (unlock through participation only)
| World | Opens after | Activities |
| --- | --- | --- |
| Sunny Garden | start | 01 Water the Sprout · 02 Sunshine Maker · 06 Counting Garden |
| Rainbow Meadow | 2 finished activities | 03 Color Match · 04 Shape Sorter · 09 Bubble Pop |
| Animal Forest | 4 | 05 Animal Sounds · 07 Clean-Up Time |
| Music Pond | 7 | 08 Little Music Maker · 10 Match the Feeling |
| Dreamy Moon Garden | 10 | 11 Garden Memory · 12 Bedtime Sprout |

Parents can open all worlds and switch any activity off (at least one stays on).

## Mini-games (all 12 playable)
- **01 Water the Sprout** — drag the can onto the sprout (or tap it); 3 pours grow leaves → bud → bloom.
- **02 Sunshine Maker** — tap 3 sleepy clouds away, tap the sun; the garden brightens, flowers open.
- **03 Color Match** — balloons into the same-colored basket; every color also has its own shape cue (heart/star/drop/leaf/flower) so color is never the only signal. Drag or tap-then-tap.
- **04 Shape Sorter** — circle/square/triangle/star into a wooden sorter; drag or tap-then-tap.
- **05 Animal Sounds** — tap bird/cat/dog/frog to hear hello; then "who says this?" ×3 (sound + silhouette, so it also works muted).
- **06 Counting Garden** — tap to count out loud, pick the numeral (with dots). Range 1–3 by default; parents can set 5 or 10.
- **07 Clean-Up Time** — five toys into the basket (drag or tap).
- **08 Little Music Maker** — five pentatonic flower notes; Froggy sings 2–3 note tunes to echo. A wrong note just means "listen again". No mic, no recording.
- **09 Bubble Pop** — big drifting bubbles, pop 10. No countdown, nothing is "missed".
- **10 Match the Feeling** — match Sprout's feeling to Bun's face; teaches feeling words. Nothing about the child's own feelings is asked or stored.
- **11 Garden Memory** — flip cards to find pairs; 2 pairs by default (3/4 via parent).
- **12 Bedtime Sprout** — tuck in → lights down (scene dims) → lullaby → big moon "goodnight" exit.

## Rewards (deterministic)
- 1 star per finished activity. Each activity has 2 stickers given on the 1st and 2nd finish; finishing every activity in a world once gives that world's sticker (29 stickers total).
- Little flowers bloom on the map as stars grow (capped). No random rewards, no streaks, nothing to buy.

## Parental gate & controls
- Gate = press-and-hold 2s, then the parent PIN (if set) or a worded arithmetic question ("What is seven plus five?").
  "Forgot PIN?" answers arithmetic and removes the PIN. It is a UI protection for little hands, **not** a legal consent mechanism.
- Child-mode exit: a small, low-contrast corner button that needs a 1.2s hold, then the gate, then the parent menu
  (keep playing / end play → parent area / spoken instructions toggle / "5 more minutes" only after the limit).
- Parent dashboard: start, session limit (off/5/10/15), spoken instructions (default **off** — no voice before a grown-up allows it),
  12 activity toggles, open-all-worlds, counting max, memory pairs, volume, reduced motion, local summary, PIN set/change/remove,
  reset progress, delete all Little Sprouts data.

## Privacy architecture
- One storage key: `tc.littleSprouts.v1` via `local-storage/storage.ts`, which **throws** on any key outside `tc.littleSprouts.`
  (child mode cannot touch adult data). Falls back to memory if storage is blocked.
- Stored: parent settings, PIN as salted SHA-256 (never the PIN), stars, stickers, per-activity play/finish counts, seconds played, current session.
  Not stored: names, feelings, recordings, images, location, device IDs.
- No network: audited with Playwright — 0 requests outside the local dev server across all Little Sprouts screens (see `docs/status/little-sprouts.md`).
  Fonts are bundled; the adult 3D world is never mounted under `/little-sprouts`.
- Speech uses `sound.speak` → on-device voices only (`localService`), English, and only when the parent enabled it.
- No analytics, ads, purchases, external links, AI, chat, mic, camera, or location in child mode.
- Sound engine is switched to `toddler` mode on enter (adult sounds and ambient music blocked) and restored on exit; volume is parent-controlled with a conservative default (0.6).

## Accessibility
- Primary targets ≥ 76px (map bubbles 76–96px, game objects larger). Every control has an accessible name.
- Drag interactions always have a tap alternative. Colors carry shape cues. Sound is never the only feedback.
- Reduced motion: parent toggle + OS/app setting → animations collapse; Bubble Pop switches to still bubbles.

## Legal review needed before launch
COPPA / children's privacy review of the parental gate, data inventory, store "Kids/Families" policies, and the on-device speech choice.
