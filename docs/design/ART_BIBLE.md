# Art bible

References: `docs/design/reference/stage{1..5}-*.png` (owner art — authoritative; Budling added 2026-11-28).

## Rendering language
- **"Vinyl toy" companion** — custom `ToonGloss` shader (`src/game/pet/materials.ts`): vertical color gradient, soft
  two-tone wrap light, screen-space **oval gloss** (the white oval in every reference), fresnel rim, crisp specular,
  jelly bottom band (Sprout), star field (Starbloom), clear crystal glass (Prism: pattern 5 — clear centre, dense cool
  edges, a faint prismatic fringe, Voronoi cut facets, view-space window streaks, alpha rising at the rim; its ink hulls
  draw after it so they never show through), speckles + golden hatch cracks (seed). Every body has a soft, saturated
  underside occlusion (under the head, arms and belly) and a face-clear zone that keeps stars/glints off the face; the
  specular is a small sharp glint (a broad one read as a smudge); flat gems/crystals vary tone per facet; blush is a
  feathered disc; ambient motes and the companion's sparkles fade near the lens and in front of the face.
- **Sticker ink** — inverted-hull outlines with smooth welded normals; Starbloom uses the reference's double ink (dark
  green inner + gold outer). Since round 3 of the come-back batch each body's hull is built from a lighter body than
  the one it outlines (48 segments, the profile thinned above the feet), with the same line (D-157).
- **World** — soft PBR (`MeshStandardMaterial`) with vertex-color variation, flat-shaded rock strata, instanced
  wind-swayed grass/flowers, cloud shader, gradient sky dome with sun/moon/stars.
- **Post** — mipmap bloom (threshold 0.9: only emissive/sparkles), subtle vignette, small saturation lift, Neutral tone
  mapping (keeps pastel reference colors true).

## Palettes (sampled from the reference sheets)
| Stage | Body | Ink | Accent |
|---|---|---|---|
| Seed | #f3fbdf → #d3ecb0, speckles #9ccf72 | #2f5e2a | gold crack light |
| Sprout | #e8f8b0 → #dcf0a2, jelly band #a6cd7a | #28552c | leaves #a0cc68 with inset #77a656, eyes #0d150b, blush #ffb2a8 |
| Budling | #b6e46c → #acdf63 | #1f4a2e | leaves #4aa63e / #2d8a2d, midrib #1d6a25, flower #fbf6d4 + #f4d977 |
| Blossom | #ffd43a → #fdcc2c, warm aura | #cf8f09 | ears #fbc624 + crease, daisy #fff6dc/#ffd63c, pink #f38d9a, lilac #a47bca, sky #82d9f4, face #76490e |
| Starbloom | #26449a → #1f74a6 + stars | #134939 + #c69713 | crystals #d152d3 / #3986de / #37d4e0, leaves #52a442 + vein #16493a |
| Prism | **clear crystal glass** (owner, D-039): #ffffff → #d9e4fb, edges #8199e0, centre alpha 0.76, refracted rainbow arch | #4f5f9e | gems amber / rose-lilac / periwinkle, diamond #ffffff @ 62%, icy leaves #bdeee2 → #94d8cc (ink #3f7f8a) |

UI palette: cream #fff8ec surfaces, forest #244b3a ink accents, leaf #7bc043, sun #ffd23f, dew #4fb3e8 (tokens in
`src/index.css`). Fonts: Fredoka (display) + Nunito (body), bundled locally.

## Shapes (measured from the sheets, in head radii)
- **Sprout:** sphere R 0.5 squashed to 0.913, two almond leaves (1.16 R long, 51° from vertical) straight from the crown.
- **Chibi build (Budling, Blossom, Starbloom, Prism):** one lathe profile (`chibiProfile` in `src/game/pet/geometry.ts`):
  head top 0.80–0.85 above its widest line, neck notch at radius ≈ 0.68 about 0.55 below it (rounded so shading and ink
  stay clean), torso ≈ 0.62, flat underside so two stub feet (outer edge ≈ 0.6) read with a notch between them, nub arms
  sprouting at the crease and pointing ~35–40° down-out. Per-stage numbers live in each `build*` method.
- **Crowns:** Budling leaves 1.2 rx at 52° + flower r 0.49 on a 0.71 stalk; Blossom ears 2.0 rx at 47°, daisy r 0.49,
  back blooms r 0.43–0.46 (lilac in front); Starbloom spire 1.4 rx + side crystals at ±35°, leaves 1.34 rx at 63° in front
  of them; Prism gems (centre 1.19 × 0.76 rx), diamond 1.44 × 1.54 rx behind, teal leaves 1.28 rx at 49°.
- **Leaves:** welded front/back pillow surfaces; shader modes: inset two-tone (Sprout), crease/midrib line (Budling,
  Blossom, Starbloom), glitter (Prism). Mirrored leaves flip `aLeaf.u` so painted details mirror.
- **Flowers:** puffy "cookie" blooms (`puffyFlowerGeometry`) with one ink line around the silhouette; gems are
  elongated-hexagon lathes; crystals are 6-sided with pointed tips, flat-shaded.
- Lighting: the companion's key light is biased to the upper-left in view space (like every sheet) and shading is kept
  flat; the world's shadows still follow the sun.

## Faces
Every hatched form wears a face. Sprout (ref 1): round near-black eyes with one sparkle (upper-left), shallow smile,
pink blush. Budling, Starbloom and Prism wear **the Sprout's face** at the owner's request (2026-11-28; the refs are
faceless): one `sproutFace()` spec in `PetRig.ts` scales the Sprout's measured numbers to each chibi head, and the 2D
`SproutFace` in `StagePortrait.tsx` mirrors it. Starbloom's face is **white** (eyes, mouth, closed/happy arcs; no
sparkle; pink-lilac blush #ff9fcf) and its open/"o" mouths get a white rim so they read on the night-sky body. Prism's
rainbow arch moved up over the eyes so it never crosses the face. Blossom keeps its own face: tall brown ovals, no
sparkle, shallow brown smile, blush hidden until delighted. Expressions: open, wide, half, happy ∩, closed ∪, blink;
mouths: smile, small, open, grin, "o".

## Evolution realms
`src/game/world/realms.ts` — a place per later form, opened when the companion grows into it (catalog `minStage`,
free) and moved into automatically at the evolution reveal ("Wonderful!"). Each realm swaps the meadow's trees and
distant islets (and, for Starbloom and Prism, the cottage) for its own pieces, re-tints the palette
(`palette.ts`), and adds one Points layer of motes.
| Realm | Look (from the form's sheet) | Pieces |
|---|---|---|
| Honey bloom garden (`env-blossom`, stage 3) | golden hour all day: a honey horizon #fbd06c over an amber haze #c8782a (on Home the haze sits behind the Blossom; `SKY_SHAPE` reach 6.5, curve 1.4 gives it full colour 9° below the horizon), warm sun held ≤34°, purple shade #6e5070 (fill ×0.72), creamy honey clouds, a rosy apricot dawn and dusk, an indigo and plum night (#1f1b4d / #6a4a72) | giant cookie blooms (#fff6dc / #f38d9a / #a47bca / #82d9f4, centres #ffd63c) on tall stalks with gold #fbc624 leaves, small blooms in the lawn, flower islets, falling petals |
| Starlight grove (`env-starbloom`, stage 4) | navy #0a1238 → indigo #3b3f9c, stars always on, aurora (sky `uAurora`), night held at 0.62 by day (below the nap threshold) | glowing crystal spires (#d152d3 / #3986de / #37d4e0) on slate with green #52a442 leaves, a grand cluster where the cottage was, floating gold stars, crystal islets, rising star motes |
| Prism isle (`env-prism`, stage 5) | periwinkle #a9b9ff → blush #ffdcea, mint-tinted grass, a periwinkle night (#232c6c / #7363a6) | pastel rainbow arch behind the island (dims at night), teal glitter trees (#a8ecd4 → #3f8b93) with gem fruit, amber / rose / periwinkle gems, a floating pale diamond (#fffbe8 @ 74%), gems drifting on the far side, rainbow sparkles |

The come-back batch changed the realms' skies and dressing (round 2, D-140; round 3, D-151 … D-155): see "Come back for
a year" below. Budget: phone 150 draw calls / 300k triangles, desktop 300 / 750k, all passes (main + shadow). Measured
2026-12-03 on the round-3 build, with year-in saves on Home and in Watch (`docs/status/PERF-2026-12-03.md`): the
heaviest states a person can reach, about a year in, are at most 268.1k on a phone and 271.0k on a short phone, at
110–128 calls; a full year of steps at most 281.2k; fully dressed (every decor slot and a hat) at most 296.7k; desktop
at most 306.8k. (Measured 2026-11-30, with strolls: phone ≤127 calls / ≤276k, desktop ≤152 / ≤291k.) The cottage is one
vertex-coloured material (≈14 draws → 3), which pays for the visitors' ink hull and Prism's diamond hull. World blooms
use a lighter `puffyFlowerGeometry` (fewer segments) than the companion's; realm bloom heads cast no shadows.

## Living island (2026-11-29)
- **Week in bloom bed** (`weeklyBed.ts`): two staggered rows of soil mounds with wooden edging by the cottage, one
  puffy flower per day you showed up this week, Monday → Sunday in `WEEK_COLORS` (#ff9fb6 · #ffb98a · #ffe07a ·
  #9fe6c8 · #8fd3f4 · #b9a3ee · #fff4e2). Soil and edging join the island's static batch; the flowers are 1 call.
  Phones can't see the bed on Home (the care column covers the cottage), so the Today sheet shows the same seven
  colours as a small strip.
- **Garden visitors** (`world/visitors.ts`): frog, owl, hedgehog, songbird, bunny, ladybug and snail, smooth-shaded
  with one merged ink hull like the companion (2 calls + 1 shadow), ×1.25; fixed spots checked in screen space against
  the face, the path, the care buttons and the sheet for every form on phone and desktop; still under reduced motion.
- **Winter** (`seasons.ts`, `atmosphere.ts`, `palette.ts`): GPU snowfall (1 call, 18% speed under reduced motion,
  dimmed at night), grass and lawn frosted toward #dfeee6, the pond frozen to #d8ecf5 ice, 70% of the meadow resting
  (the 6 newest blooms always stay), snow on canopies, pine skirts and the cottage roof, lawn drifts, a small snowman,
  warm window light.

## Companion fidelity (2026-11-29 polish)
- One oval gloss per body (the half-vector glint stays only on gems, crystals and leaves); sparkle motes never cross
  the face.
- Feet are carved into the welded lathe (flat-topped arch, one ink hull): no outline band across the feet, no claws.
  Arm ink is 0.6× the body's.
- Proportions were measured against the sheets with fitted head ellipses (body height in head widths ≈ Budling 1.13,
  Blossom 1.11, Starbloom 1.09, Prism 1.10, Sprout 0.91), within ~1% of the sheets.
- Ink as % of head width ≈ the sheets: Sprout 3.8, Budling 3.0, Blossom 3.4, Prism 3.1 (Starbloom 2.0 dark + 3.1 gold,
  still lighter than its sheet). Sprout eyes and mouth #2a3d2c; a crisp jelly crescent with a #f0ffcc inner rim.
- Night: the hero dims with the world and gets a moonlight fresnel rim, so its ink still reads.
- Cinematics: a radial flash on the companion (no full-screen white-out), 9 feathered rays, a ≥9° camera pitch (the
  island's underside never fills the frame), reveal cards only once the hero faces the camera. Reduced motion: a
  400 ms crossfade, flash ≤ 0.2, no rays, spin or jump.
- Prism glass: alpha 0.9, softer facets, a sky reflection; the diamond is clearly drawn (0.85 + a thin hull).
- Point sprites are clamped (`POINT_MAX`) and fade near the lens; companion shaders clamp NaNs (they had flashed
  whole frames grey through the bloom).

## 2D sticker set (2026-11-29)
`src/design-system/stickers/`: wardrobe hats, places, achievements, 50 postcard stamp motifs, 6 postcard scenes, a
perforated stamp frame, 69 habit icons (`habits*.tsx`, shown through `HabitIcon`), 43 story stickers including the
hedgehog and bunny visitors (`story*.tsx`, `visitors.tsx`) and 16 UI stickers (`uiArt.tsx`, shown through `UiArt`). All are inline SVG in the
portraits' look: #244b3a ink, two-tone fills, a white gloss, and a cream #fff8ec die-cut rim that keeps them crisp on
dark tiles. People habits are acted out by a "sprout buddy", a simplified Sprout with its face.

Platform emoji no longer appear as art. Data keeps emoji strings as keys (saved habits, templates, stories) and the UI
draws the matching sticker. Emoji remain only in share text, the calendar reminder's title, and as a text fallback for
an emoji the set doesn't know. Plain UI chrome (lock, warning, copy) uses lucide line icons. Toast art is 26 px
(`TOAST_ART_SIZE`). Import rules for keeping art out of the first load are in `stickers/index.ts`.

## Strolls (2026-11-30)
- **Gaits** (`pet/gait.ts`, posed in `PetRig.applyGait` from the brain's phase): Sprout hops (crouch → 0.12 arc → squash, a beat of rest; 1.5 hops/s), Budling waddles (rolls ±0.11 onto the planted foot, a 0.026 lift, arms out for balance; 2.5 steps/s), Blossom skips (a 0.07 skip each step, arms up on alternate sides, ears perk; 2.2/s), Starbloom drifts (lifts 0.12 off the grass, bobs, leans, arms trail), Prism glides (0.08 up, banks into turns, arms out). All lean into starts and stop with a small settle; stepping forms move and turn only while lifted.
- **Activities** (quiet, no sounds; not the bond tricks): smell (bend to the flowers in front), peek (lean over the water; a few drops), sky (gaze up; a twinkle), sit, stretch, greet (bounce, wave, hearts; the visitor hops), admire (look up, wide-eyed), knock (two taps, a curious tilt), look (a gentle look around). Activity facing turns ≤ 0.6 rad toward the viewer for a three-quarter face.
- **Visitors** move in the vertex shader: `aVis` (visitor slot, −1 for fixed scenery such as lily pads and the daisy; a head flag for the owl) and per-visitor uniforms (offset + yaw, squash, head yaw). Roam radii: bunny 0.2, frog its 3 lily pads, hedgehog 0.1, songbird 0.09 along the backrest, snail 0.08, ladybug 0.035 on its daisy, owl head only.
- **Night**: pale forms take the moonlight's brightness but less of its blue (toon shader, by body luma); Blossom's aura ×0.6 at night.

## Places by night (2026-11-30)
Each place leans to its own day look × (1 − night) and to its own night colours × 0.8·night (`dayNight` in
`palette.ts`); day colours are never mixed into navy. Greenhouse nights are slate (#141c30 / #34405a), the woodland
deep teal (#2a4f66), Honey bloom indigo and plum, Prism periwinkle. In winter the daylight tint fades out by night and
a moonlit snowy night (#18275a / #5d6aa6) leans in; realms keep their own sky (×0.2 of the winter tint).

World kit (2026-11-30): canopy lumps at detail 6/5/4 by size with buried triangles dropped and a ±4.5% wobble at 2.2
per unit; tapered trunks with roots that dip under the lawn, inside the old body reach; the lantern is a rounded kit
piece (one kit draw plus its glass); the mailbox is a soft coral loaf; snow drifts follow the lawn. Footprints are
kept, because the walk map (`world/walkMap.ts`) measures the meshes.

## Splash (2026-12-01, D-083)
`src/app/splash/` (looks.ts, SplashArt.tsx, lift.ts), the boot sky in `index.html`, and the "Splash v3" block in index.css.
- **Skies** (also WorldSky's): dawn #a9a3d8 → #d9b1cf → #f7c4b6 → #ffdcb4 → #fff0cc with a low sun; day #80c0f0 → #a9d6f6 →
  #d4ecf8 → #f4f5e6 → #edf4d6, sun top-right with six soft beams; dusk #4b4f9e → #8a63a8 → #d9708a → #f6875f → #ffb06b →
  #ffcf8a with a low sun; night #081236 → #0f1d52 → #18306f → #25418a → #2f4c95 (saturated navy, never grey-purple), a
  crescent moon, stars only above the lockup, fireflies only in the side margins.
- **Clouds at three depths:** far banks (painted by the boot sky), mid clouds as one shaded silhouette with a rim of light
  toward the sun or moon (kept out of the text band), soft near clouds at the edges.
- **Hero:** StagePortrait of the current form on a floating islet (grass top, carved rock, a root and a vine) with
  per-sky palettes (night: teal grass, periwinkle rock) and a soft halo; blinks by crossfading to its `sleeping` portrait.
- **Lockup:** Fredoka 700, "Tiny" #2b6a3c and "Coach" #3e912f with a cream sticker rim and a white gloss; night #f3ffe6 /
  #c9f09a with a navy rim. Tagline colours per sky (dawn #562b43, day #21463a, dusk #2e1230, night #eef0ff), each with a halo.
- **Progress:** the brand Dewdrop at 26 × 34; its level is the real load signals.
- **Motion:** CSS keyframes on transform and opacity only; hand-off 0.82 s (returning 0.48 s), reduced motion a still
  frame and a 0.22 s crossfade.

## A living year (2026-12-01, D-085, D-091 … D-096)
All procedural and in the vinyl-toy kit (vertex colour, rounded, soft bevels); 2D art in the sticker style (inked
outline, flat fills, one soft highlight). Static pieces merge into their layer's single mesh; repeated pieces instance.
- **Seasons** (`world/seasonDressing.ts`): spring tints greens fresher with pink/white blossom clusters on the big tree
  and bushes, tulips by the cottage door and bench, drifting petals; summer deepens greens and warms the light, with
  sunflowers, tall grass and fireflies from dusk (they reuse the motes); autumn turns crowns amber, rust and gold (the
  blossom tree ember-red), the grass golden, leaves falling, pumpkins and leaf piles; winter is the existing snow,
  frost and snowman. Realms keep their own look. One dressing mesh plus its shadow per season (+2–3 phone calls).
- **Dated moments** (`world/datedMoments.ts`): solstice paper lanterns (instanced, warm glow, still under reduced
  motion), the year grove beside the cottage path (a sapling growing a step a month; past years' trees wear a ribbon),
  and the full moon (big on wide screens, mirrored in the pond, silver light), done in the sky, pond and cloud shaders.
- **Mailbox flag** (`world/mailboxFlag.ts`): lies along the box when nothing waits, swings up on a spring with a small
  flutter when a story does; a tiny wiggle when tapped empty. Its own small group (+2 calls, +1 shadow).
- **Islets** (`world/islandsKit.ts`, `world/islets.ts`): small floating islands past the back and side rims, each with
  one landmark (a lighthouse, a teapot cottage, a wind-chime arch, puffy fruit trees, bell flowers, a star well) and a
  rope-and-plank bridge that steps along the rim around props. All islets share one draw.
- **Rooted plants** (`world/rooted.ts`): by habit category, reeds with a pink water lily, a young birch with catkins,
  lavender, a moonflower that glows at night, a berry bush, a round shrub; a tiny wooden name tag; bloom variants at
  66 days. One draw plus shadows. Spots on the outer ring stay clear of the decor slots, the mailbox and the lantern.
- **Island decor** (`world/decor.ts`): bench, lantern and flower-bed variants built from the existing kit; cottage
  paints (sage, butter, rose, sky; classic is the default) recolour walls, roof, door and trim; extras are a wind chime,
  bunting, a birdbath and a picnic blanket; framed postcard sets hang on the cottage. One merged draw (+2 calls).
- **Stickers:** finds (36, `stickers/finds*.tsx`), pressed flowers (16, flattened and slightly translucent), decor
  pieces (27), seasonal hats and season badges, islet portraits, and 12 more story stickers, all lazy chunks.

## Richer days (2026-12-02, D-104 … D-106)
- **Care dock:** icons only (D-097), 52/48/44 px; five buttons. Play is a striped beach ball tilted −20° (tint
  #d4553e), Feed a bowl with a berry and a leaf (green), both in the dock's 24 px, 2.4-stroke line style. The 3D toy is
  the same striped ball, tilted, spinning as it flies.
- **Snacks:** 24 drawn snack stickers in the sticker style (lazy); in 3D a small vertex-coloured snack that arcs to the
  companion; the eat clip puffs the cheeks (the blush grows into round cheeks).
- **Touch reactions:** squash-and-stretch clips in the kit's style: spin like a top, jump with a stretch, pancake
  squish and boing, dizzy spiral with circling stars, giggle, hug lean with hearts, boop, content hum notes. Each form
  adds its own touch (leaves flutter, petals, a sparkle trail, crystal chimes). Reduced motion: a nod, a blink, a lean.
- **Low stimulation (Calm mode):** saturation −0.14, bloom 0.35, about a third of the particles, no sway or flashes.
- **Splash v4:** a slow push (≤ 1.08×) with depth per layer, a rising sun or moon bloom, one slow glint on the title,
  a fly-through hand-off; the first-run camera descends from the clouds to the island (~3 s) and lights the seed.

## The island grows (2026-12-02, D-107 … D-114)
- **Habit plants:** young stages share the rooted plant's one mesh (0 new draw calls): a seedling (two leaves on a soil
  cap; since round 3 on a finished plot, D-144), leafy (five leaves), in bud (a closed bud whose colour hints at the
  kind), then the existing rooted and bloom looks. A tend is a wiggle and a few sparkles; a new stage pops (scale
  overshoot) when Mallow arrives. Drawn stage stickers for the Today row's badge and the Plants page, in the sticker
  style.
- **Finds on the island:** 36 tiny vinyl-toy models (≤ 420 triangles each) in one merged mesh, grown in with a small
  overshoot (faded under reduced motion); three seeds grow into poppies, a sunflower and a little maple (≤ 700 each).
  Finds sit on the ground in walk-free areas; the rubber duck floats on the pond. "Show me where" frames a find close
  and from above (≈52°; since round 3 lower, ≈35°, from a view whose line of sight to the find is clear, D-146) and
  lets four small bursts of warm-white sparkles (#fff6c8, #ffe27a, #ffffff, #c9f0ff) rise from it (D-115).
- **The Island journal:** 12 drawn page stickers in the sticker style (lazy), one per page, on calm tiles; one page
  template (sticker, noun title, one sentence, cards, one detail sheet). No padlocks, silhouettes or empty slots.
- **Frame:** a drawn Island tab icon in the nav icon style; the HUD keeps the name, form, growth bar and joy hearts only.
- **Watch mode:** a drawn telescope in the care dock's line style; a 96 s drift (orbit ±22°, pitch ±3.5°) with Mallow
  small in the middle of the frame; the Done pill fades in on touch and out after a few seconds.
- **Voice on screen:** Mallow's lines fit the speech chip in two lines (≤ 56 characters; see `docs/design/VOICE.md`).

## Come back for a year (2026-12-03, D-126 … D-161)
- **Light (`world/grade.ts`, `palette.ts SEASON_GRADES`):** five bands a day (night until 4:30, dawn 6:00–7:12, day
  8:30–15:12, golden 16:18–17:18, dusk 18:12–19:30, night from 21:00; smoothstepped crossfades). Each season × band sets
  the sun, a cool directional fill (shade is blue, never grey), a rim light behind the island, sky, fog colour and
  distance, post saturation and bloom, lamps and frost. Winter keeps colour at every hour: peach and periwinkle dawns,
  clear blue days with frost on the grass tips, honey golden hours, indigo and rose dusks with the lantern and windows
  already warm. Calm's low stimulation is always 0.2 less saturated and ×0.62 bloom relative to the grade. Noon
  (round 3, D-154): in the day band the sun stands at most 46° high and 28° further round to the side, with the key
  ×1.09, the sky light ×0.84 and a cooler, softer fill (#c4d8ff), so props show a lit and a shaded side; the places'
  own looks apply on top.
- **Mallow in any light:** its own key takes only 12–30 % of the hour's tint plus a soft rim of the hour's colour, so
  each form stays within ΔE00 ≈ 4 of its day colour in daylight grades; at night it dims a little and its shade side
  turns moonlit blue. Never olive.
- **First impression:** onboarding and the hatch are a clear 9:45 morning whatever the clock says; a first run opens on
  the day sky; day one's first Home holds that morning through the tour, then eases into the real hour over 16 s, and
  the greeting says the hour the world shows (round 2, D-140).
- **Sunshine:** a golden shaft behind Mallow and a warm pool at its feet (one draw while it shines); nothing veils the face.
- **Particles:** snow, rain, petals, leaves and motes keep a disc around Mallow's face clear (`FACE_CLEAR`).
- **The world kit (`world/kit.ts`):** everything on the island shades like Mallow: the scene's lights through a soft
  two-tone ramp (props lean 0.62, the lawn 0.28), painted vertex colour with baked occlusion where parts meet, and a
  faint world-anchored painterly noise. Props carry ink shells matching Mallow's sticker outline: flat ink dimmed with
  the scene, a few pixels wide at any distance, batched with their props, never casting shadows, dropped when the
  camera sits inside a crown or against a prop. No ink on sky, clouds, grass, water, snow or finds (small pickups).
- **Rocks and crowns:** chiselled kit rocks with grassy caps (`world/rocks.ts`), sunlit tops and moss up close (stepping
  stones keep their sand); the floating rocks are one instanced draw; crowns are fewer, bigger leaf clusters in two
  tones (a lit top, a shaded underside) inside the old canopy envelopes, so the walk map and snow caps still fit, and a
  crown's ink takes the season's colour (rust in autumn). A light rim on the crowns was tried and dropped: it lit every
  clump's edge and washed them pale (round 2, D-142).
- **Stones and crystals up close (round 3, D-158):** the rim and stepping stones, the floating rocks and the islets'
  rock are smooth-shaded with crisp chisel cuts (creases past 38°) and short crevices, and painted per vertex: blended
  strata, a sun-bleached top, lighter worn edges, a slightly darker crevice, and moss in the crevices, the hollows and
  over the damp foot by the water (stepping stones keep their sand, with a little moss in their creases). A
  world-anchored stone grain with darker flecks (±10 %, `kit.ts` `stone`) shows only up close and fades out by its own
  size on screen. The pond's rim stones draw a finer level only within 3.2 units of the pond (one geometry, one draw).
  Prism isle's gems and orbiting gems and the Starlight grove's crystals (`world/crystals.ts` `crystalize`): deeper at
  the base and lighter toward the tip, a fresnel rim on the facet's flat normal, a soft bevel line along true facet
  edges, brightest toward the silhouette and fading where facets are a few pixels across, and a faint inner band from a
  refracted view ray, which moves only with the view. New crystal or gem geometry needs `paintGem(...)`, or it draws an
  edge line everywhere. The realms' sky islets keep the old faceted paint.
- **Nothing visible lost (round 3, D-157):** Mallow's ink hulls come from a lighter body than the one they outline
  (`pet/geometry.ts` `HULL_DETAIL`: 48 segments, the profile thinned above the feet, the feet carved the same;
  Starbloom's two lines 28.5k → 10.4k triangles, every form's about a third), and the drawn line moves at most 0.0023
  (0.0031 for Starbloom's gold line), at the arch between the feet. A meadow flower is 76 triangles (was 224): five
  petals, each a low dome over the same hexagon with tilted rim normals and a flat underside (10 triangles), a domed
  centre (18) and a stem (8); the outline from above is the same, and up close a petal is a touch flatter at its very
  rim. In winter only the snowman casts a shadow: the snow caps lie on crowns, pine tiers and a roof that cast already,
  and the drifts are flat.
- **Water and islets:** the pond has a deep middle, lighter shallows, shade under the rim stones and a ripple ring that
  brightens in place; in winter, clear ice over deep teal with frozen rings. The islets carry the island's ink, with a
  mossy outer rock face (round 2, D-142).
- **Skies (round 2, D-140):** by day a season tints the sky only within the zenith's blue family; just below the
  horizon three receding rows of far cloud banks (−1° to −11°: a desktop sees them; a phone looks lower, so round 3
  added nearer rows). Honey bloom's day sky is honey-gold
  (`#d4941e` haze, `#ffd36e` horizon). The Prism isle stays pastel at every hour (periwinkle sky light and a pink sun
  held above 24° when the sun is low; its teal crowns never go slate). The Starlight grove glows violet at dawn and
  golden hour. Fog is for the far islets and the island's far rim only.
- **Skies where a phone looks (round 3, D-151):** a phone's Home camera (a −28° pitch, a 30° field of view) looks
  13.5°–23° below the horizon, so it never sees the dome's gradient, round 2's rows, the stars or the aurora. Two nearer
  rows of far cloud banks sit at about −15° and −20°: wide, low lumps, each lighter at its middle and shading toward the
  gaps. Stars come below the horizon where a place asks for them (`uStarsLow`: the Starlight grove), between the banks
  and fewer toward the island. Still one draw. These rows and Honey bloom's billows were placed for this camera:
  re-measure them if its pitch changes.
- **Honey bloom by season (round 3, D-151, D-152):** nine far billows in two tiers rise out of the cloud sea far behind
  the island (z −17 … −25; their tops 17–22° below the horizon from a phone's Home camera), each a broad flattened dome
  with a smaller one on a shoulder: lit tops in the palette's cloud colour, shaded bodies, a little more light on the
  sun's side, and the dome's own haze over the far tier, the edges and the feet. They are unlit by the scene (dawn
  paints them apricot, dusk rose) and take half the night's haze after dark (soft plum shapes, not lit lavender); one
  mesh, one draw, no shadow, 1,161 triangles (`realmLooks.ts` `honeyBillows`). The horizon leans to a lighter honey
  #ffe4a4, and by day the season shows in the horizon, the haze, the far banks and a little in the light: spring rosier
  (a peach horizon, a rose-apricot haze, rosy banks), summer bright gold, autumn deep amber, winter pale honey-cream;
  the plum-indigo night is unchanged. Cloud tops are a deeper honey, never the interface's near-white: #fde6c0 (spring
  #fadcd0, summer #fde4b6, autumn #f8dcb4, winter #f6e8d4). The haze behind the Blossom stays at least 1.6:1 darker than
  its ears in every season and daytime hour.
- **The Starlight grove by hour and season (round 3, D-153):** always almost night. Four hour looks over its indigo,
  weighted by the hour (`realmGrades.ts` `groveHours`): a violet-rose morning; a periwinkle blue hour by day with the
  moon low (the key at 22°) and periwinkle-lavender clouds (#b4b6f0); a violet golden hour and dusk; deep indigo at
  night. Each look colours the sky (the dome, the fog, the far banks: what a phone sees) at 0.8–0.85 and the island's
  light more lightly (rose 0.4, violet 0.55, day 0.75, night 0.8): a rose sky light at full strength turned the lawn
  olive. Stars below the horizon at 0.35 by day and 1 at night, the aurora at 0.4 and 1. The seasons, adapted to the
  night (`realmLooks.ts` `GroveSeasons`: one vertex-coloured, softly glowing mesh, one draw, no shadow; each season
  built the first time it shows and swapped at once, with no crossfade): spring's luminous blossoms (pink, lilac, rose)
  at every crystal cluster's foot, on its slate base and in drifts on the lawn, with glowing pink petals falling;
  summer's glowing bells (mint, lime, gold, sky) in tufts, with bigger, more fireflies; autumn's amber-glowing leaves
  drifted round the clusters and falling; winter's snow on every crystal's tip (a cap with a soft drip ring) and a
  frosted ground. All clear of the path, the pond, Mallow's spot and the strip in front of it, inside the rim: 2,280,
  1,212, 992 and 810 triangles (spring, summer, autumn, winter). Petals and leaves fall luminous there (no night
  dimming), 45 % bigger and about twice as many; the seasons reach its lawn, grass and fireflies at 0.4.
- **The Prism isle's diamond (round 3, D-155):** the isle's floating diamond stands 0.35 higher over its shrine, clear
  of every form's crown from the Home camera; the Prism Guardian's own pale diamond halo stays behind its gems, as the
  owner's reference draws it.
- **Mallow's face is never covered (round 2, D-138, D-141):** Home's cards rest low on phones with Mallow framed alone
  above them, and dock on the right on wide screens; any kit prop between the camera and the face dithers to a faint
  ghost (a 4×4 screen door, up to 86 %), on every view; lawn-level pieces never fade. Round 3: on phones the open
  Today sheet rests at its peek while the tiny step's moment or a Home card plays, then comes back (D-147); on wide
  screens the snack tray opens above the care dock (D-149); the Design studio frames Mallow in the band its panel
  leaves (D-159).
- **The outline under the feet:** hull vertices below the lawn are lifted onto it along their own view ray, so every
  form's line closes under its feet.
- **Phone Home composition (`cameraFit.ts phoneHomeShot`, `homeLayout.ts`):** the island takes ≥ 60 % of the screen at
  rest (measured 64–72 %). Mallow is about 42 % of the width tall, a little left of centre, at a 28° pitch (22° until
  round 2, D-139) with its middle halfway down the band, with the
  place's landmark (cottage, greenhouse, crystal cluster, gem shrine) in view on the right. One message lane under the
  48 px HUD; one round care button; Today rests as a one-row peek. Nothing covers the face.
- **The tiny step:** Mallow faces the camera within ~0.2 s, one glad beat (hop, squint or leaf wiggle; never the same
  twice in a row; no spin, no confetti), a wave and a short sparkle trail to the habit's plant. When the plant is small
  on screen (on phones, always) the camera glances to a close shot of it from its own side, its name tag beside it, and
  holds there 1.4 s with the plant about a sixth of the screen's height (at least 12 %; the glance runs from 0.6 to
  2.95 s, round 3, D-145); the plant itself springs to 1.4× at 1.55 s with a small burst of leaves while its plot and
  tag stay put (round 2, D-135); the moment is over at 3.0 s. Calm: a 1.2× pop and a few slow leaves; reduced motion:
  the face, and the plant glows softly with a few still sparkles (no pop). In both the camera never moves: a soft dip
  into the scene's own haze cuts to a still close view of the plant for about 1.9 s, and a second dip cuts back (round
  3, D-145); at night the veil is toned toward the haze's grey and dimmed (D-161).
- **The plot and the lawn up close (round 3, D-144):** the habit's plot (`world/rooted.ts` `plot`, merged into the
  plants' mesh, casting no shadow, 196 triangles) is a low dome of crumbly tilled soil with an uneven hand-dug outline
  and clods, lighter dry crumbs on top, a darker turned rim where the soil was heaped, moss creeping up its foot from
  the lawn, three pebbles and a ring of small dark-green leaves at its edge (the name tag's corner left clear). Up close
  the soil shows crumbs at two sizes and a few shallow furrows from the kit's world-anchored noise, faded out by Home's
  distance so far plots never shimmer. One size through the young stages: the plant grows on it, the soil doesn't jump.
  The seedling's two leaves have a finer outline (12 × 6), a curl toward the tip, a darker base, a lighter tip and a
  pale midrib. The lawn makes room (`world/lawnClear.ts`): no blade or meadow flower grows on a plot; during a close-up
  the blades and flowers between the lens and the subject are mown short toward the lens, those round it are cut to a
  tidy patch, and every blade is slimmer, so the background reads as grass.
- **Toasts and the level star (round 3, D-150):** toasts are stickers like Home's cards and the Today peek (`index.css`
  `tc-toast`): paper #fffaf0 inside the kit's 2 px ink line #244b3a, a 3 px cream die-cut rim #fff8ec and a soft offset
  shadow; the small sticker seated in a round 40 px tile (#e2f2d1, turned −6°); the Undo a candy pill drawn in ink
  (#e0f2cc, at least 44 px tall). Dark: night paper #1c3024, its rim the cream line #e6f0dc (ink can't show there). Text
  at least 4.5:1 on its paper (measured 7.0–12.9:1). The level-up wears a fat sun-gold star (#ffd23f, shaded #f2b322)
  with a pale coin (#fff4c4) carrying the level in ink (`uiArt` `level-star`, 48 px; three digits get a smaller number),
  settling in from 0.7× and −16° to 1× and −5°: no flash, only a fade under reduced motion. Desktop's level-up banner
  wears the same star.
- **The Design studio (round 3, D-159):** Mallow stands whole in the free band its panel leaves
  (`features/studio/studioFrame.ts`): the panel docks on the right as a full-height column on wide screens (at least
  1024 px, or 640 px held sideways) and rests at the bottom on phones (at most 46 % of the screen), each section
  scrolling inside it; the form, a 30 % hop room above it and its widest leaves fit the band, no bigger than 56 % of the
  screen's height (42 % in portrait). Desktop shows Mallow at 53 % of the screen's height. Rows that scroll fade at the
  edge where there is more; on phones the four sections sit two to a row.
- **Switches (round 3, D-160):** the design system's switch keeps its 52 × 32 drawing, pixel for pixel, inside a 52 × 44
  touch target; the focus ring still hugs the drawing.

## Naming
`pet__{stage}__{emotion}__{pose}__v{n}`, `fx__{type}__{variant}__v{n}`, `env__{scene}__layer-{depth}`,
`ui__icon__{name}`. Current assets are procedural (code) and SVG; generated assets (Tripo/Gemini) are not used because
credentials were not available (probe: TRIPO/GEMINI/ELEVENLABS = MISSING). Importing approved art later only requires a
loader wrapper exposing the same `PetRig` interface.

## 2D portraits
`src/features/home/StagePortrait.tsx` — sticker-style SVG of every stage for badges, gallery, avatars, and no-WebGL
fallback. Toddler art kit lives in `src/game/toddler/art/`.
