# Roadmap: the next two months (30 Nov 2026 → 31 Jan 2027)

**Goal:** people come back on more days, because coming back feels good — never because they're afraid to lose
something. The measure is **days showed up per person per week**, plus D1 / D7 / D30 return (on-device in
Studio → Health today; across users only if the owner approves opt-in analytics, see decisions below).

**Guardrails for everything here:** no streak loss, no guilt or "we missed you", nothing expires, fixed-value
rewards (no odds or loot boxes), private by default, and nothing in Little Sprouts.

## This batch (29 Nov)
| Feature | Status | What it does | Why it brings people back |
|---|---|---|---|
| Grow by showing up (D-048) | Live | Forms grow after 2 / 7 / 20 / 45 days showed up, not XP | Rewards coming back across days; can't be ground out in one sitting |
| Little expeditions | In progress | When the Sunbeam fills, Mallow packs a bag; next time you open the app (4 h later or a new day) it's home with a 3-panel trip story, the day's postcard and, every third trip, a keepsake. Tucking in at night starts a dream trip | A built-in reason to open the app tomorrow, with nothing lost if you don't |
| Week in bloom | In progress | A 7-spot flower bed by the cottage grows one flower for each day you showed up this week; a Monday card recaps last week (counts only) and offers a seed for the week | A visible weekly rhythm with a fresh start every Monday |
| Bond moments | In progress | Care actions build a bond that only grows; milestones unlock new tricks, a favorite-care reaction and new lines | Care is play: something new keeps appearing |
| Memory jar + monthly book | In progress | An optional one-line note at tuck-in; a jar of notes; a month page ("In November you showed up 19 days"), shareable | Personal meaning: the app holds your good days |
| Garden visitors | In progress | Frog, owl, hedgehog, songbird, bunny, ladybug and snail visit based on your own recent habits; a visitor book | The island reflects what you actually did |
| Winter on the island | In progress | 1 Dec – 28 Feb (1 Jun – 31 Aug south): snow, frosty light, snow caps, a snowman, two winter hats that "return next winter" | Seasons make the world feel alive; no countdowns |
| Gentle reminders (D-050) | Live | A daily reminder in your own calendar (Apple, Outlook, Google), plus a one-time nudge after a win on day 2+ | Reminders are the strongest return driver, and this needs no server |
| Mallow (D-049) | Live | The companion's suggested name | Owner request |

## Week by week
| Week | Focus | Notes |
|---|---|---|
| 1 · 30 Nov – 6 Dec | Ship and verify on real phones | Winter starts 1 Dec. Check the calendar sheet on an iPhone (Safari and installed app) and the Google Calendar link on Android. Fix what real use finds |
| 2 · 7 – 13 Dec | Tune from real use | Expedition timing, bond milestones, visitor rules, Monday card copy; accessibility pass on every new screen; draw-call re-check with winter + visitors |
| 3 · 14 – 20 Dec | Winter content | A winter postcard set that returns every year; a cozy "longest night" lantern evening on 21 Dec (21 Jun in the south), purely cosmetic |
| 4 · 21 – 27 Dec | Your year in bloom | The memory book gains a year page (days showed up, forms reached, postcards, a few notes) and an image card to share |
| 5 · 28 Dec – 3 Jan | A seed for the year | 1 Jan fresh-start card: keep your plan, pick one tiny habit, or take a gentle week. No resolution pressure |
| 6 · 4 – 10 Jan | Owner decisions (below) | If push is approved, build the relay in `docs/architecture/BACKEND_CONTRACT.md`; if not, per-habit calendar reminders on the habit's own days |
| 7 · 11 – 17 Jan | Reminders, part two | Push beta behind a Settings switch (iOS needs the Home Screen app, so it starts from the install sheet), or more calendar options |
| 8 · 18 – 24 Jan | "Ask Mallow" (if approved) | Opt-in coach chat for adults through a server proxy: rate-limited, with crisis resources and the AI disclosure, never in Little Sprouts |
| 25 – 31 Jan | Review and plan | Read the numbers, plan spring (1 Mar) and the next quarter |

## Decisions the owner needs to make
1. **Push notifications:** approve a small relay (hosting, cost, privacy-policy update). Until then reminders stay in the
   calendar, which works today.
2. **"Ask Mallow" coach chat:** approve the budget, model and safety review. The API key stays on the server; a light
   chat model keeps cost low.
3. **Measuring retention across people:** today it's on-device only. Opt-in, privacy-preserving aggregate counts would
   show real D1 / D7 / D30.
4. **Native wrapper (optional):** an App Store build would give reliable iOS notifications without "Add to Home Screen".
