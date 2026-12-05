# Tiny Coach — Master Spec v7 "Pocket World"

> Small steps. Big growth.

This spec supersedes the V6 master prompt for product direction. V6 remains the source for compliance, safety, and
backend requirements (kept verbatim in intent; see §12). Owner reference art in `docs/design/reference/` overrides
any palette or character suggestion elsewhere.

---

## 1. Vision

Tiny Coach is a **living pocket world**. A tiny botanical companion lives on a floating-island diorama in your phone. It
naps when you sleep, wakes with the sunrise, giggles when you tap it, and grows — through five hand-crafted evolutions —
as you take small, kind steps for yourself. It feels like a premium cozy game. It works like a calm habit tool.

### Design pillars
1. **Alive, not needy.** The companion has its own little life (idles, glances, naps, thinks out loud) and reacts to you.
   It is never hungry, sick, sad, or in danger because you were away. Missing a day changes nothing.
2. **Every small step is visible.** A completed step makes the companion react in 3D, sends glowing XP orbs to its growth
   ring, fills the day's Sunbeam, and literally makes the island bloom (more flowers with every completion).
3. **Craft everywhere.** Authored 3D characters and world, real time-of-day lighting, a generative soundscape, haptics,
   particles, cinematic evolutions. No dashboards, no stat walls.
4. **Calm by design.** One recommended next step. No streak-shaming, no guilt copy, no loot boxes, no urgency timers.
5. **Safe for families.** Little Sprouts (ages 2–5) is local-first, ad-free, purchase-free, AI-free, and network-silent.

---

## 2. The companion

**Species:** an original botanical sprite. The user names it (suggestions: Mallow, Mochi, Clover, Lumi, Bean, Juniper…).

| # | Stage | Unlock | Look (owner reference) | Personality | Signature magic |
|---|-------|--------|------------------------|-------------|-----------------|
| 0 | Seedling Pod | onboarding | Original: glossy speckled mint egg-seed with a curled leaf, dreaming face | Sleepy, full of promise | Cracks with golden light when tapped |
| 1 | Sprout | hatch | Ref 1: lime jelly sphere, two leaves, kawaii face, blush, oval gloss | Curious, giggly | Leaf wiggle, dew sparkle |
| 2 | Budling | 3 days showed up | Owner ref (added 2026-11-28): lime chibi, deep-green ink, two broad leaves, one cream flower on a stalk | Earnest, bouncy | Flower bob, leafy wave |
| 3 | Blossom | 30 days | Ref 2: golden chibi, long leaf ears, daisy + pink/lilac/sky flower crown, brown oval eyes | Cheerful, a bit dramatic | Golden glow, drifting petals |
| 4 | Starbloom | 120 days | Ref 3: night-sky chibi with twinkling stars, crystal crown, green leaves, gold double ink | Dreamy, quietly wise | Body stars, stardust |
| 5 | Prism Guardian | 300 days | Ref 4: honey-gold chibi, rainbow arch, three gems, pale diamond, teal leaves | Serene, protective | Rainbow sheen, diamond, prism motes |

Stages 2–5 share one measured chibi build (wide head, neck notch, nub arms, stub feet; see ART_BIBLE). Budling,
Starbloom and Prism Guardian are **faceless**, exactly as the owner drew them; they emote through motion, sparkles and
their crowns. Sprout and Blossom keep the faces from their sheets.

**Animation states** (all procedural, see `src/game/pet/PetRig.ts`): idle breathing + sway, blink (incl. double blinks),
look-at (follows pointer/finger), random idle flourishes, happy hop, celebrate (spin-jump + burst), tap giggle (squash),
water (watering can + droplets + shake-off), sunlight (bask + glow + sunbeam), play (bouncy side-hops), comfort (hug +
hearts), curious (head tilt, wide eyes), excited, wave, yawn, sleep (Zzz, droop), wake (stretch), focus (meditative
float), evolve (charge spin → white flash → new form). Leaves, ears, flowers, and crystals use spring physics.

---

## 3. The world

A floating island in the sky (`src/game/world/*`): rolling grass with a sandy path and stepping stones, a lily pond with
an animated water shader, a puff tree and a blossom tree, a round blue-roofed cottage with a smoking chimney, lanterns
that glow at night, a picket fence, mailbox, bench, mushroom clusters, bushes, hanging roots, orbiting floating rocks,
a cloud sea below, distant islets, butterflies by day and fireflies by night.

- **Time of day** follows the user's local clock (dawn peach → day blue → golden hour → dusk pink → starry night). The
  companion naps at night; tapping wakes it gently.
- **Places** (Garden): Sunny Meadow (default), Moonlight Garden (always night, glowing mushrooms), Rainy Greenhouse
  (rain, overcast light), Magical Woodland (pines, glowing spores, teal light). Cozy Windowsill is planned.
- **Progress made visible:** meadow flowers bloom with every completed step (stable scatter, up to ~220).

---

## 4. Core loop contract

> The user does a **tiny step** (habit, routine, focus, check-in) to **grow their companion** while the **day gently
> moves on** (time of day, today's list); success gives **XP, Dewdrops, Sunbeam light, blooming flowers, and companion
> reactions**; "failure" costs **nothing** — tomorrow is a fresh start, rest days are first-class.

- 5–30 s loop: open → see companion → do one step → feel it (orbs, chime, hop, bloom).
- Daily loop: fill the Sunbeam (the day's planned tiny steps (1–5)) → postcard keepsake from the companion.
- Weekly+ loop: levels every 50 XP; evolutions after 3/30/120/300 days showed up (D-048; the year-long arc, 2026-12-02) with full
  cinematics; islets at 60/90/155/190/225/255 days showed up; seasonal postcard sets and finds; a monthly recap; cosmetics to unlock.

Full numbers: `docs/game-design/ECONOMY.md`. Design brief and pacing: `docs/game-design/CORE_LOOP.md`.

---

## 5. Systems

| System | Rule owner | Notes |
|---|---|---|
| XP / levels / evolution | `src/game/rules/{economy,evolution}.ts` | Idempotent awards, undo revokes, evolutions never regress, overflow kept |
| Granting | `src/game/services/progression.ts` | Only path to XP/Dewdrops; emits events |
| Habits & routines | `src/game/services/habitService.ts` | One award per habit per local day; routine bonus when a part of day is done; revoked on undo |
| Care (tamagotchi) | `src/game/rules/care.ts` | Water, sunshine, play, tuck-in, pat. Joy 0–5 never drops below "content" |
| Sunbeam & postcards | `progressStore` + `rules/postcards.ts` | Deterministic postcard sequence |
| Cosmetics | `features/garden/catalog.ts` | Dewdrops only, deterministic, never required |
| Sound | `src/sound/*` | 61 keys; procedural fallback synth; generative ambient lullaby |
| Events | `src/game/core/events.ts` | Domain emits, presentation listens |

---

## 6. Modes

- **Standard** — Home with world + Today (routines, recommended step, Sunbeam), Habits, Garden, Settings. (Coach removed, D-192.)
- **Simplified (ADHD-friendly)** — one task at a time, big "Done", "Smaller version", "Not now" (no penalty), one-tap
  5-minute focus. An interface preference, not diagnosis or treatment.
- **Little Sprouts (2–5, parent-supervised)** — separate local-first game world, 5 islands, 12 mini-games, stickers;
  entry/exit behind a parental gate; session limits end gently. See `docs/game-design/LITTLE_SPROUTS.md`.
- **Parent area** — gate (hold + PIN or worded arithmetic), activity toggles, limits, difficulty, voice, volume,
  reduced motion, local summary, reset/delete, privacy.

---

## 7. Screens

Onboarding (8 steps ending in an interactive hatch) · Home (3D world + Today) · Habits (today/all/archived, editor,
details heat map) · Focus (wall-clock ring over the 3D companion) · Mood check-in ·
Garden (wardrobe, places, forms gallery with 3D preview, keepsakes, achievements) · Settings · Support · Legal (14 drafts)
· Parent area · Little Sprouts · Studio (`/studio` design review: every stage, animation, accessory, place, hour).

---

## 8. Experience quality bar

- 60 fps target on modern phones; adaptive DPR; mobile render budget ≤ 150 draw calls (measured ~150–230 incl. post).
- Light/dark, high contrast, text scale, reduced motion, keyboard focus, screen-reader labels, 44 px adult targets,
  72 px+ toddler targets, sound never the only feedback.
- Copy is warm and non-clinical. Notifications (future) never guilt.

---

## 9. Monetization (D-194, 2026-12-05)

Free core forever: habits, routines, mood, focus, every companion form, accessibility, safety, privacy, deletion. One
optional **Supporter pack**, paid once (no subscription): each later form's own world, looks for every form, extra hats,
decor sets, island themes and room styles for Mallow's house. Anything a person owns stays theirs. No paid randomness,
no currency packs, no paywalled safety. Prices are not set in code; the pack's lock stays off until the App Store
purchase exists (`game/rules/supporter.ts`).

---

## 10. Phases (this build vs. next)

| Phase | This build | Next |
|---|---|---|
| Foundation, design system, routing, local stores | ✅ | Supabase auth + sync |
| Core adult product (habits, routines, XP, evolution, mood, focus, garden) | ✅ local-first | server-authoritative XP |
| 3D companion + world + cinematics | ✅ procedural | owner art review; optional Tripo hero pass |
| Little Sprouts + parent area | ✅ | COPPA/Families review |
| Audio | ✅ procedural fallback + generative ambient | ElevenLabs approved pack |
| AI coach | REMOVED (D-192); a later opt-in "Ask Mallow" needs the owner's approval | server adapter + budgets |
| Commercial (billing, email, admin) | ❌ not started | per V6 §23–27 |
| PWA / store packaging | partial (see BUILD_STATUS) | Capacitor builds |

---

## 11. Non-goals for this build

Backend, accounts, cloud sync, real AI, payments, emails, push notifications, admin console, analytics. All are
documented as contracts (`docs/architecture/BACKEND_CONTRACT.md`) and labeled as not live in the UI.

---

## 12. Carried-over requirements (V6)

Security (§30), child privacy (§13), legal/privacy workflows (§26), Supabase schema + RLS (§20), API contract (§21),
storage security (§22), email (§25), monitoring (§28), notifications (§29) remain binding for the backend phase.
