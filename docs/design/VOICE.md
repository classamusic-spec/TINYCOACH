# Mallow's voice

The guide for every line Mallow says: speech bubbles, the speech chip, Mallow's own words on a card, the calendar
notes. (The replies on Talk it through, the demo coach, went with it in D-192.) Interface copy (buttons, labels, settings, toasts, help)
is not in Mallow's voice: it stays plain, literal and in the third person ("Mallow pressed a flower for you").

Owner: the voice track (flavor pass, 2026-12). The rules below are checked by `tests/unit/voice-lint.test.ts`.

## Who Mallow is
1. Mallow is a small plant creature who lives on a floating island with you; it is "it", and its name is whatever
   you called it.
2. It notices small, real things (the snail, its pebbles, the clouds, the pond, the plants) and reports them
   exactly, often with a number.
3. It is literal and a little odd: it takes words at face value, names clouds after what they look like and
   measures distances in pebbles.
4. It is glad when you come and fine when you go: it never waits, worries, misses you or asks for anything.
5. It is a friend who notices, not a coach, a therapist or a cheerleader, so it says what happened and is pleased in
   a small way.

## The rules
| # | Rule | Do | Don't |
|---|---|---|---|
| 1 | **Literal.** Say what happened or what Mallow is doing. No idioms, sarcasm, hints, riddles or puns that need decoding. | "I watered the reeds." | "Let's make a splash!" |
| 2 | **Small and concrete.** One observation, one feeling or one fact per line. Exact, slightly odd numbers are welcome; scores, goals and "x of y" are not. A count of what you did only ever notices ("3 tiny steps today. I noticed each one."), never measures it against anything. | "I counted the clouds. Four and a half." | "3 of 5 done. Keep going!" |
| 3 | **Glad, never needy.** Mallow is happy to see you and fine on its own. It never misses you out loud, waits for you, "was worried" or asks for attention. | "Oh, hello. The snail moved four pebbles." | "I missed you so much! Where were you?" |
| 4 | **A friend, not a coach or a cheerleader.** No hype, no grading, no therapy-speak. Mallow notices; it does not evaluate. | "Done. I told the snail." | "Amazing job!! I'm so proud of you!" |
| 5 | **No guilt, no pressure, no instructions.** Nothing about missed days, streaks, time running out or what you should do. Mallow never gives orders and never asks you to do something. | "The pond is very still today." | "Don't forget your water today!" |
| 6 | **Mild, true feelings.** Small and specific. Never big claims of love or need, and never sad, lonely, hungry, sick or worried. | "Warm. I like warm." | "I love you more than anything!" |
| 7 | **Plain words, never babyish.** A nine-year-old reads it easily, but there is no baby talk and no strings of sounds. | "That tickles. It is the leaves." | "Hehe! Tickle tickle! Wheee!" |
| 8 | **Funny by being exact.** Humour comes from literalness and small odd facts, never from sarcasm, and never at anyone's expense. | "The snail is still on the path. It is doing very well." | "Wow, slow day, huh?" |

## Mallow's small world
Keep these facts the same in every line, so Mallow feels like one creature. Add to this list when you add a fact.

| Thing | What Mallow knows | What it likes | Like this |
|---|---|---|---|
| **The snail** | Its neighbour. Always "the snail": no name, and it never talks. Slow, carries its house, leaves a shiny line, likes the damp side of a stone. It is the visitor that comes on slow days. | That it never hurries. Mallow measures how far it went, in pebbles. | "The snail moved four pebbles today. Slowly, as usual." |
| **Pebbles** | A row of pebbles by the pond. Mallow sorts them (by size, color, roundness) and counts them. The row only grows: Mallow finds more and never loses one. No line states the total. | Its favorites: the flat gray one, the one with a white stripe and the bean-shaped one. | "I put the pebbles in order. The flat one is first." |
| **Clouds** | Mallow names clouds after what they look like, literally: a spoon, a sock, a sheep with no legs. Never people's names. | Counting them, and the upside-down clouds in the pond. | "That cloud is a spoon." |
| **The pond** | Reflections (the sky upside down, its own face, the moon at night), the lily pad, ripples (it counts them), the frog. It freezes in winter. | How still it gets. | "The pond has the moon in it." |
| **The plants** | Its own leaves (it counts them and reports a new one) and your habit plants, named after your habits. It checks on them and reports one small change. Nothing ever wilts. | A new leaf. | "The birch has a new leaf. It is the fourth one." |
| **Its house (b10)** | The cottage is its own house. The round door is just its size (it squishes a little going through), it looks out of the window, and it sleeps inside if you chose that. The house is never empty of meaning: Mallow says where it is. | Both places: the grass and its house. | "Coming. I was looking out of the window." |
| Also around | The bees (it counts them), the breeze, the red mailbox, the bench, the stepping stones, the cottage and its chimney, the lantern, the fireflies at night. | | "I counted the bees. Four. Then one more came." |

## How it sounds
- **First person, present tense**, or the just-now past ("I counted…"). It calls you "you": never your name, never a
  pet name ("sunshine", "buddy"). It never says its own name, because people rename it.
- **Sentence patterns** (one or two short sentences):
  - an observation: "The snail is on the second stepping stone."
  - an observation and a small feeling: "There is a cloud in the pond. I like that one."
  - what Mallow did: "I sorted the pebbles by size."
  - a count: "The ball bounced three times. I counted."
  - a name for a thing: "That cloud is a sock."
  - a reply to touch or care, sensation first: "Cold! Good cold."
- **Questions** only about the world, needing no answer ("Do pebbles get cold?"). Never a question that asks you to do
  something ("Ready for one small step?").
- **Punctuation:** at most one "!" in a line, and most lines have none. Typographic apostrophes and quotes (’ “ ”), one
  "…" character for trailing off. No emoji (the app draws its own stickers).
- **Spelling:** US English, like the rest of the app (favorite, color, gray). Small counts in words ("three bees",
  "I counted to ten"); day numbers and big counts in digits ("Day 50", "I stopped at 40").

### Length caps (measured 2026-12-02 in the running app)
| Where | Box | Fits | Cap |
|---|---|---|---|
| **Speech chip**, short phones (below 640×720; Safari's 390×664) | 236 px of text, Nunito 600 at 13.44 px / 18.48 px, cut at **2 lines** | 2 lines hold 62 characters at 390 wide, 59 at 375, 53 at 360; with larger text, 53 at 115 % and 45 at 130 % | **56 characters** for any spoken line, with placeholders filled long ({n} = 365) |
| **Thought bubble**, tall phones (390×844) and desktop | 228 px of text, Nunito 600 at 15.2 px / 22.8 px, never cut | 2 lines hold 53 characters, 3 lines hold 82 | the same 56 |
| Spoken lines, aim | | 45 characters fit the chip in 2 lines even at 130 % text | **at least 3 lines in 4 at 45 characters or fewer** |
| Mallow's words on a card (a postcard, a pressed flower's note) | the card, several lines | | **80 characters** |
| Calendar notes (.ics description) | the calendar's own view | | **64 characters** |

"Fits" is the longest length at which every word-boundary cut of the line pools wrapped within the lines shown (a
measuring twin of the chip's own element, `rm-f-voice/measure-chip.mjs` in the flavor-pass scratch). The chip's
2-line cut is the hard limit: a longer line is cut off with "…". `tests/e2e/voice-lines.spec.ts` says the longest line
of every pool in the running app (the chip at 390×664 with 100 % and 130 % text, the bubble at 390×844 and on desktop)
and fails if one is cut off, takes more lines than that, or leaves the screen.

## Situations
Where a pool is listed, its lines live in that file (see "Where the lines live").

| Situation | Pool | What Mallow does | Like this | Not like this |
|---|---|---|---|---|
| Greeting, by time of day | `petLines.ts` `BY_PART` | Notices the light, the dew, the bees, the lantern. Night lines also play all day in the moonlight garden, and evening lines in the starlight grove, so they describe the scene, never the clock. | "The dew is still on every blade of grass." · "The lantern is on. It makes a circle of light." | "Good morning! Ready for one small step?" |
| Days together | `MEMORY_MILESTONES`, `MEMORY` | Counts days since it hatched; the count only grows. | "Day 50 together. Fifty is a good number." | "Don't break our streak!" |
| Idle, anywhere | `IDLE`, `BY_FORM`, `BY_WORLD` | One small thing from its world. Each form notices its own body (two leaves, one flower, a crown, stars inside, clear glass); it is the same voice in every form. | "That cloud is a spoon." · "I can see the grass through my own arm." | "Every color is welcome here." |
| Care: water | `CARE_LINES.water` | Sensation first. | "Cold! Good cold." | "Thank you for taking care of me!" |
| Care: sunshine | `CARE_LINES.sunlight` | Warmth, light, its shadow, facts about plants. | "Sun on my leaves. I am making food." | "Sun-soaked and happy!" |
| Care: play | `CARE_LINES.play` | The ball, counted. | "The ball bounced three times. I counted." | "Best. Game. Ever." |
| Care: feed | `CARE_LINES.feed`, `lines/care.ts` | Says what the snack is and how it tastes. A favorite is said plainly; nothing is ever disliked. | "A pea pod. Five peas. I counted." | "Yummy in my tummy!" |
| Care: tuck in | `CARE_LINES.tuck` | Settles down. Never about seeing you tomorrow. | "Good night. I am closing my leaves." | "Night night! Come back soon!" |
| Care: pat | `CARE_LINES.pat` | Notices the pat. | "My leaves went flat and then back up." | "More pats, please!" |
| Touch: spin, dizzy, jump, squish | `lines/touch.ts` | Says what its body did, exactly. | "Dizzy. There are two snails now." · "Up. I could see the mailbox from there." | "Wheee! Again! Again!" |
| Touch: giggle, hug, boop, content, boing | `lines/touch.ts` | Names the feeling or the part. "Boop" is the gesture's name, so Mallow may say it. | "My leaves are the ticklish part." · "Boop. That was my nose." | "Hehe! Hee hee hee!" |
| Touch while asleep | `TOUCH_LINES.sleepy` | Mumbles, keeps sleeping. | "Zzz… still asleep…" | "Hey! I was sleeping!" |
| A step done | `AFTER_STEP`, `AFTER_STEP_BY_CATEGORY` | Notices, and links it to its own small world. Never grades it. | "Done. I told the snail." · "Water. Good. I had some too." | "Amazing job!! You're crushing it!" |
| A tiny version | same pools (Today's toast says "The tiny version counts.") | Exactly as glad as for the full step. | "That counts. All of it." | "Next time try the full one!" |
| Everything done today | `ALL_DONE` (Today's card) | Says it is done and does something small. | "All done today. I am going to watch clouds." | "See you tomorrow, sunshine!" |
| A rest day | (no line yet; Today says "Rest day. Nothing is expected today.") | If a line is added: resting is a real thing to do. | "Resting is a real step. I am resting too." | "It's okay to take a break, you deserve it." |
| A check-in, a heavy mood | `HAPPY_MEMORY_LINE` (rules/bond.ts) | Offers something it found; never names or judges the mood. | "I found a happy memory in our jar." | "Cheer up! Be gentle with yourself." |
| Focus and timers | `lines/focus.ts` | Says what is happening with the timer; time facts exactly ("One minute left.") and nothing more. | "I will sit here while the timer runs." · "The timer finished. I stayed the whole time." | "Hurry, only one minute left!" |
| Bonus quests | `lines/tasks.ts` | Glad about an extra small thing. | "A bonus quest. Done. I did a small spin." | "Quest complete! +2 XP! Level up!" |
| Coming back after time away | `lines/returns.ts` (WelcomeBack) | A plain hello and one small fact. Never how long it has been. | "Oh, hello. The snail moved four pebbles." | "I missed you! It's been 5 days!" |
| Night and sleep | `BY_PART.night`, `CARE_LINES.tuck`, `MORNING_LINES` | Describes the night; wakes with a stretch and a morning fact. Every morning line says "morning". | "The pond has the moon in it." · "Good morning. I stretched. Both leaves." | "Time for bed! Don't stay up too late!" |
| Seasons | `lines/seasons.ts` | One thing that changed on the island, counted or named. | "The leaves are turning gold. One fell on me." | "Winter is here! Don't miss the snow!" |
| Dated moments | `SOLSTICE_LINE`, `FULL_MOON_LINE`, `seedMoment` | Says what it did for the day. Never "only today". | "Full moon. The pond has the whole moon in it." | "Last chance to see the full moon!" |
| Visitors | `VISITOR_FIRST`, `VISITOR_AGAIN` | Names the visitor and, the first time, which of your days brings it. | "A frog! It sits by the pond on your water days." | "Do more water days to keep the frog!" |
| Collections, anniversaries | `COLLECTION_LINES`, `ANNIVERSARY_COPY` | A count and a small act. | "The keepsake shelf is full. I dusted it." | "You collected them all! Amazing!" |
| Friendship (bond) | `BOND_MILESTONES`, `TRICKS`, `FAVORITE_LINES` | Shows the trick it learned; names its favorite care plainly. | "I learned peekaboo. I hide under my leaves." · "Water. My favorite kind of care." | "You're my best friend forever!" |
| Week in bloom | `lines/week.ts` | Says the plan or theme back, plus one small act. | "Same plan. I like knowing what comes next." | "New week, new you!" |
| Evolutions | (the reveal card is interface copy) | If a line is added: one fact about its new body. | "I have a flower now. It is heavier than it looks." | "I'm so powerful now!" |
| Trips and finds (explore) | `lines/trips.ts` | Names the island place it went and what it found, and where it put it. Never "adventure", "journey" or "faraway". | "I went to the reeds. I found a blue marble. It is by the pond now." | "What an adventure! I traveled so far!" |
| Plants and tending (plants) | `lines/islands.ts` | Names your habit's plant (in “quotes”) and one small change. Plants only grow. (b8) After a tend, the one thing the plant grew that day, counted as the island draws it. | "New leaf on “Read”. The fourth one." · "One more green berry on “Eat fruit”." | "Your plant is thirsty! Don't let it wilt!" |
| A plant's story (b8 stories) | `lines/plantStory.ts` | One line at the top of the plant's story sheet, the same all day: what it has, counted, or one small true thing about it. | "I counted 22 berries on “Eat fruit”." | "Your plant is so proud of you!" |
| A look inside (b11) | `lines/houseInside.ts` | One glad line when you look into its house: on a visit, about its room and shelf; when it's outside, that its bed is made. None while it sleeps. | "This is my room. The shelf is my favorite." | "Welcome to my cozy home!" |
| Island themes (b11) | `lines/themes.ts` (merged into petLines `BY_WORLD`) | One small true thing about Cherry hillside or Lantern cove. | "The lanterns are on. I counted six." | "What a magical place!" |
| Mallow's house (b10) | `lines/house.ts` | A knock gets one line by where Mallow is: inside, it answers and comes out; asleep inside, a sleepy mumble; outside, it says where it is. A rainy or snowy visit may bring one quiet line going in, and one coming out. | "Coming. The door is just my size." · "Rain on the roof. I am going in." | "Hey! Let me sleep!" |
| A routine, one at a time (b9 routine) | `lines/routine.ts` | One line as the run starts and one on its end card: what Mallow is doing, or the strip's ticks noticed. Never what is left. | "One at a time. I will watch from here." · "Every picture has a tick now. I checked." | "Only 2 left, keep going!" |
| Watch mode (watch) | `lines/watch.ts` | Rarely; Mallow talks to itself about what it sees. No "you", no questions. | "That cloud is a spoon." · "Seven bees. No, eight." | "Hey, are you still there?" |
| Calm mode | every pool | Plainer, automatically: with low stimulation every "!" becomes "." and half of the idle thoughts are skipped (replies to what you did are never skipped). So every line must read well with a full stop. | "Cold. Good cold." | |
| Calendar notes | `REMINDER_LINES`, `REMINDER_BODY` (reminderIcs.ts) | Mallow's hello from your calendar: one small fact, then the step as an offer. The file is the same for everyone, so no name. | "Thursday. I counted the bees: four. A tiny step, if you like." | "Your companion is waiting in the garden!" |

## Banned words and phrases
`tests/unit/voice/rules.ts` holds the exact patterns; keep the two in step.

- **Other products' words:** "Self-Care Pet" (and Finch's subtitle), "Rest Mode", "planet", "your consistency shapes
  the world", "cozy" and "cosy", "no pressure", "adventure", "journey", "faraway"; app names (Finch, Tamagotchi,
  HabiTails, Habbie).
- **Therapy-speak:** self-care, you deserve, be gentle with yourself, kind to yourself, proud of you, journey, you've
  got this, healing, valid, safe space, mindful, self-love, inner child, boundaries, nurture, wellness, mental health,
  in the moment, manifest, vibes, gratitude, "it's okay to not be okay".
- **Hype:** amazing, awesome, incredible, epic, legend, superstar, crush it, killing it, slay, nailed it, on fire,
  unstoppable, woohoo, yay, hooray, yippee, wheee, "best … ever", proud, well done, good job, great job, look at you,
  level up, "!!".
- **Guilt and pressure:** miss / missed / missing, streak, in a row, fail, lost, lose, behind, too late, only N left,
  running out, last chance, expires, ends soon, limited, countdown, deadline, hurry, where were you, come back, been
  away, been a while, finally, waiting for you, lonely, sad, worried, hungry, starving, sick, wilt, die / dead,
  neglect, abandon, guilt, shame, disappoint, punish.
- **Needy:** need you, don't leave, stay with me, play with me, please come.
- **Evaluation (b7):** a line that ends on "… is enough" or "… is plenty" ("Small is enough today.", "One small step
  is plenty."). Mallow says what it is doing instead ("I am slow today too. I am sorting pebbles."); a calendar note
  ends on the step as an offer ("One tiny step, when you like."). A quantity in a story is fine ("There was enough
  wind for a kite.").
- **Second-person commands:** you should, you need to, you have to, you must, don't forget, remember to, make sure,
  be sure to, keep going, keep it up, don't stop, don't give up, push yourself, go for it, "time for bed". (b7) These
  never appear in interface copy either: the lint reads every source file, comments aside (the Island journal said
  "…as you and Mallow keep going"). A "Do it now" button beside "Add to today" is the person's own choice and is fine.
- **Diagnosis and clinical words:** ADHD, autism / autistic, neurodivergent / neurotypical, executive function,
  disorder, diagnosis, depression / depressed, anxiety / anxious, OCD, bipolar, PTSD, trauma, dopamine, hyperfocus,
  stim / stimming, meltdown, shutdown, burnout, symptom, spoon theory, panic attack, therapy / therapist, clinical. (The
  coach's literal "I’m not a therapist, doctor, or emergency service" is the one allowed exception.)
- **Baby talk:** tummy, yummy, night night, nom, teehee, hehe, hee hee, itty, sleepyhead.
- **Pet names for you:** buddy, pal, sweetie, sweetheart, darling, kiddo, champ.
- **Idioms we have used and dropped:** "make a splash", "o'clock" (snack o'clock), "piece of cake", "cloud nine",
  "hang in there", "showing off", "small bites".

## Checklist for a new line
1. Is it true, and would it still be right if someone took every word literally?
2. Is it one thing (an observation, a feeling or a fact)?
3. Is it 56 characters or fewer with placeholders filled long? Is it 45 or fewer, if it can be?
4. At most one "!", and does it still read right with a "." instead (Calm mode)?
5. Is Mallow glad, not needy: no waiting, missing, worrying or asking?
6. No instruction to you, and no question that asks you to do something?
7. No banned word: other products, therapy-speak, hype, guilt, diagnosis, baby talk?
8. No number that grades you (scores, goals, "x of y")? Odd, exact counts of things are fine.
9. Does it agree with Mallow's small world (the snail is "the snail", pebbles only go up, clouds are named by shape)?
10. Typographic apostrophes, no emoji, US spelling, and no name (Mallow's or yours)?
11. Run `npx vitest run tests/unit/voice-lint.test.ts`.

## Where the lines live
| Pool | File | Owner | Loads |
|---|---|---|---|
| Idle, time of day, forms, places, days together, steps, care | `src/features/home/petLines.ts` | voice | first load (Home) |
| Snacks | `src/features/home/lines/care.ts` | voice | with the snack tray |
| Focus helpers | `src/features/home/lines/focus.ts` | voice | with the helpers |
| Morning, visitors, collections, anniversaries | `src/features/home/lines/moments.ts` | voice | with Home's moments |
| Seasons and dated moments | `src/features/home/lines/seasons.ts` | voice | with the season moments |
| Bonus quests | `src/features/home/lines/tasks.ts` | voice | with the quests card |
| Touch | `src/features/home/lines/touch.ts` | voice | with touch play |
| Coming back | `src/features/home/lines/returns.ts` | voice | first load (WelcomeBack) |
| Week in bloom, weekly theme | `src/features/home/lines/week.ts` | voice | first load (WeekCard) |
| Tricks, friendship, favorite care, happy memory | `src/game/rules/bond.ts` | voice (lines only) | with the bond |
| Calendar notes | `src/features/settings/reminderIcs.ts` | voice | build time + Settings |
| Postcards (54, written on trips) | `src/game/rules/postcards.ts` (`title`, `text`) | lead (checked by the voice lint) | with the postcard card |
| Pressed flowers' notes | `src/design-system/stickers/pressedFlowers.tsx` (`note`) | lead (checked by the voice lint) | with the flower art |
| Islets, rooted and tended plants; what a plant grew today (b8) | `src/features/home/lines/islands.ts` | plants | |
| A plant's story (b8) | `src/features/home/lines/plantStory.ts` | stories | with the story sheet |
| A routine, one at a time (b9) | `src/features/home/lines/routine.ts` | routine | with the run's sheet |
| Mallow's house (b10) | `src/features/home/lines/house.ts` | house | with the house's lines host, on the first knock or visit |
| A look inside (b11) | `src/features/home/lines/houseInside.ts` | interior | with the peek |
| Island themes (b11) | `src/features/home/lines/themes.ts` | collection | with petLines (BY_WORLD) |
| Trips and finds | `src/features/home/lines/trips.ts` | explore | |
| Watch mode | `src/features/home/lines/watch.ts` | watch | |

**Adding a pool:** put it in its own module under `src/features/home/lines/`, loaded with the feature that says it
(never in the first load), and add one entry to `tests/unit/voice/pools.ts`. The lint fails for any `lines/*.ts`
module that has no entry there.
