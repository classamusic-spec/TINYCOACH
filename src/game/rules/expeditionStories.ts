/**
 * Little Expeditions — the stories your companion brings home.
 *
 * - The day's first tiny step packs a little bag for a trip around the current world; the trip's story arrives on a
 *   later visit, with that day's postcard when its Sunbeam filled (and, every KEEPSAKE_EVERY-th trip, a keepsake).
 * - A tuck-in at night starts a dream; the next morning brings a dream story (no postcard).
 *
 * Fixed value only: no rarity, no odds, nothing random. Stories rotate in a fixed order per world, keepsakes
 * arrive in a fixed order (the trip's own world first) and none repeats until every one is on the shelf.
 *
 * Every panel is ≤ PANEL_MAX_CHARS characters, written in the companion's own voice; `{name}` is its name.
 * Copy rules (tests/unit/expeditions.test.ts): warm, never guilt, loss, streaks or urgency.
 * Each panel names its drawn art by key (`sticker`, see src/design-system/stickers/story.tsx); its `emoji` stays
 * for share text and as a fallback.
 */
import type { StorySticker } from '@/design-system/stickers/story';
import type { PostcardStamp } from './postcards';

export type WorldId =
  | 'env-meadow'
  | 'env-moonlight'
  | 'env-greenhouse'
  | 'env-woodland'
  | 'env-blossom'
  | 'env-starbloom'
  | 'env-prism';

export const WORLD_IDS: readonly WorldId[] = [
  'env-meadow',
  'env-moonlight',
  'env-greenhouse',
  'env-woodland',
  'env-blossom',
  'env-starbloom',
  'env-prism',
];

export const DEFAULT_WORLD: WorldId = 'env-meadow';

/** A keepsake rides home with every third trip (trips 3, 6, 9 …). Dreams never count. */
export const KEEPSAKE_EVERY = 3;

/** Longest a story panel may be (with `{name}`, which is as long as "Mallow"). */
export const PANEL_MAX_CHARS = 70;

export interface StoryPanel {
  /** Platform emoji, kept for share text and as a last-resort fallback (the app draws `sticker`). */
  emoji: string;
  /** The panel's drawn art (src/design-system/stickers/story.tsx: STORY_STICKERS). */
  sticker: StorySticker;
  text: string;
}

export interface ExpeditionStory {
  id: string;
  kind: 'trip' | 'dream';
  /** The world a trip story belongs to (dreams belong to no world). */
  world: WorldId | null;
  title: string;
  panels: readonly [StoryPanel, StoryPanel, StoryPanel];
}

export interface Keepsake {
  id: string;
  /** The world it comes from first; `null` = it can turn up on any trip. */
  world: WorldId | null;
  /** Drawn art: a stamp motif key (src/design-system/stickers: STAMP_STICKERS). */
  sticker: PostcardStamp;
  /** Platform emoji, kept for the shelf and as a fallback. */
  emoji: string;
  name: string;
  note: string;
}

type PanelSeed = [emoji: string, sticker: StorySticker, text: string];
type Seed = [id: string, title: string, panels: [PanelSeed, PanelSeed, PanelSeed]];

const build = (kind: 'trip' | 'dream', world: WorldId | null, seeds: readonly Seed[]): ExpeditionStory[] =>
  seeds.map(([id, title, panels]) => ({
    id: `${kind}-${id}`,
    kind,
    world,
    title,
    panels: panels.map(([emoji, sticker, text]) => ({ emoji, sticker, text })) as unknown as ExpeditionStory['panels'],
  }));

/* ------------------------------------------------------------------ trips */

const MEADOW: Seed[] = [
  ['meadow-dandelion', 'The dandelion clock', [
    ['🌼', 'dandelion', 'I found a dandelion clock and blew. It said: snack o’clock.'],
    ['🧺', 'basket', 'So I had a picnic with a beetle. He brought one crumb.'],
    ['🌤️', 'sun', 'We shared it twice. Somehow there was plenty for both.'],
  ]],
  ['meadow-far-hill', 'The far hill', [
    ['⛰️', 'mountain', 'I hiked all the way to the far hill. Four hundred tiny steps!'],
    ['🐞', 'ladybug', 'A ladybug rode on my leaf the whole way. Very good company.'],
    ['🧁', 'cupcake', 'From the top, our island looked like a cupcake. A cozy one.'],
  ]],
  ['meadow-butterfly-school', 'Butterfly school', [
    ['🦋', 'butterfly', 'I visited butterfly school. Today’s lesson: floating.'],
    ['⭐', 'star', 'The teacher gave {name} a gold star for wobbling with style.'],
    ['🌸', 'flower-daisy', 'Graduation is next spring. I’m practicing on daisies.'],
  ]],
  ['meadow-cloud-names', 'Naming clouds', [
    ['☁️', 'cloud', 'I lay in the grass and named every cloud that drifted by.'],
    ['🐑', 'sheep', 'One looked like a sheep. Then a teapot. Then a sheep again.'],
    ['😊', 'heart', 'A real sheep agreed with every name. We’re pals now.'],
  ]],
  ['meadow-bee-choir', 'The bee choir', [
    ['🐝', 'bee', 'The bees were practicing a song, so I hummed the low part.'],
    ['🎶', 'notes', 'They said I was a bit flat, but wonderfully enthusiastic.'],
    ['🍯', 'honey', 'They paid me one drop of honey. Best show {name} ever did.'],
  ]],
  ['meadow-ribbon-stream', 'The ribbon stream', [
    ['💧', 'dew', 'I followed a stream no wider than a ribbon.'],
    ['🐸', 'frog', 'A frog lent me a leaf boat. I steered, mostly.'],
    ['🌻', 'flower-sun', 'We drifted past sunflowers who all waved. I waved back.'],
  ]],
];

const MOONLIGHT: Seed[] = [
  ['moonlight-lanterns', 'Firefly lanterns', [
    ['✨', 'firefly', 'The fireflies asked me to help light the paths tonight.'],
    ['🏮', 'lantern', 'I held a lantern and stood very still. Very important job.'],
    ['🌙', 'moon', 'Every path glowed. A moth whispered, “Thank you, {name}.”'],
  ]],
  ['moonlight-mushroom-steps', 'Mushroom stepping stones', [
    ['🍄', 'mushroom', 'I hopped across glowing mushrooms like stepping stones.'],
    ['💜', 'notes', 'Each one went “boop” in a new color, so I made a song.'],
    ['🦉', 'owl', 'The owls asked for an encore. I booped it again, softer.'],
  ]],
  ['moonlight-moth-tea', 'Moth tea party', [
    ['🫖', 'teapot', 'The moths threw a moonlight tea party. Dress code: fuzzy.'],
    ['🍪', 'flower-cookie', 'We had moonbeam biscuits. They tasted like a quiet hum.'],
    ['💤', 'pillow', 'Then everyone yawned at once. The perfect party ending.'],
  ]],
  ['moonlight-moon-pond', 'The moon pond', [
    ['🌕', 'pebble', 'I found a pond holding the whole moon in it.'],
    ['🪞', 'mirror', 'I said hello. My reflection said it back, a bit sleepier.'],
    ['🌙', 'moon', 'I left the moon right where it was. It looked so comfy.'],
  ]],
  ['moonlight-owl-library', 'The owl library', [
    ['🦉', 'owl', 'An old owl runs a tiny library inside a hollow tree.'],
    ['📚', 'book', 'I borrowed a book about clouds. It was mostly pictures.'],
    ['🌟', 'star', 'It’s due back whenever. Owls are very relaxed about that.'],
  ]],
  ['moonlight-glow-map', 'The glowworm map', [
    ['🐛', 'caterpillar', 'Glowworms spelled out a map across the cave ceiling.'],
    ['🗺️', 'map', 'It led {name} to a soft patch of moss. Real treasure.'],
    ['😴', 'pillow', 'I counted glowworms there. I got to seven. Then: nap.'],
  ]],
];

const GREENHOUSE: Seed[] = [
  ['greenhouse-raindrop-race', 'Raindrop races', [
    ['🌧️', 'rain-cloud', 'I watched raindrops race down the glass. I cheered for all.'],
    ['🏁', 'dew', 'The littlest one won by a whisker. It was very proud.'],
    ['☕', 'teacup', 'We celebrated with tea in a thimble. {name} had two.'],
  ]],
  ['greenhouse-snail-post', 'The snail post', [
    ['🐌', 'snail', 'A snail carries the mail between the pots. Very slow mail.'],
    ['✉️', 'envelope-heart', 'I helped deliver a letter to a fern. It took all afternoon.'],
    ['🌿', 'leafy-sprig', 'The fern unrolled one whole frond just to say thanks.'],
  ]],
  ['greenhouse-puddle', 'The best puddle', [
    ['💦', 'dew', 'I found the best puddle in the greenhouse. Perfect splash.'],
    ['🍅', 'tomato', 'A tomato plant got splashed too. It said it was thirsty.'],
    ['😄', 'watering-can', 'So really, I was helping. That’s my story, anyway.'],
  ]],
  ['greenhouse-seedling-village', 'The seedling village', [
    ['🪴', 'sprout-soil', 'Behind the big pots, there’s a tiny village of seedlings.'],
    ['🌱', 'leafy-sprig', 'They asked how to grow tall. I said: one tiny step a day.'],
    ['💚', 'heart-green', 'They all stretched a little. So did {name}.'],
  ]],
  ['greenhouse-leaf-umbrella', 'The leaf umbrella', [
    ['☂️', 'umbrella', 'I used a big leaf as an umbrella and went for a stroll.'],
    ['🐞', 'ladybug', 'Two ladybugs asked to share. Then four. Then a beetle.'],
    ['🌈', 'rainbow', 'We all fit, somehow. The rain sounded like applause.'],
  ]],
  ['greenhouse-foggy-glass', 'Foggy windows', [
    ['🌫️', 'cloud', 'The windows were all foggy, so I drew pictures on them.'],
    ['✏️', 'pencil', 'I drew our island, a sun, and you. You looked great.'],
    ['🪟', 'rain-cloud', 'When the fog fades, the drawings nap until the next rain.'],
  ]],
];

const WOODLAND: Seed[] = [
  ['woodland-acorn-trade', 'The acorn trade', [
    ['🐿️', 'squirrel', 'A squirrel offered me one acorn for one good joke.'],
    ['😄', 'log', 'I told the one about the shy tree. It was a little stumped.'],
    ['🌰', 'acorn', 'It laughed so hard it gave {name} two acorns. Fair trade.'],
  ]],
  ['woodland-spore-stars', 'Spore stars', [
    ['✨', 'sparkles', 'The woodland spores drift up like tiny green stars.'],
    ['🍃', 'leaves', 'I caught one on my leaf. It giggled and floated off.'],
    ['🌲', 'pine', 'I think it went to tell the pines that {name} says hi.'],
  ]],
  ['woodland-fox-shortcut', 'The fox’s shortcut', [
    ['🦊', 'fox', 'A fox showed me a secret shortcut under the ferns.'],
    ['🌿', 'leafy-sprig', 'It was longer than the usual way, but much prettier.'],
    ['💚', 'heart-green', 'The fox says that’s the whole point of shortcuts. Wise fox.'],
  ]],
  ['woodland-hollow-log', 'The hollow log', [
    ['🪵', 'log', 'I crawled through a hollow log. It smelled like rain.'],
    ['🍄', 'mushroom', 'Inside, the mushrooms were having a meeting. I took notes.'],
    ['📝', 'pencil', 'Item one: more moss. Item two: also more moss. Agreed!'],
  ]],
  ['woodland-deer', 'A quiet hello', [
    ['🦌', 'deer', 'A deer stepped out of the pines, quiet as a breath.'],
    ['👀', 'peek', 'We looked at each other for a long, peaceful moment.'],
    ['🌲', 'pine', 'Then it nodded and went on its way. So did {name}.'],
  ]],
  ['woodland-mushroom-ring', 'The mushroom ring', [
    ['🍄', 'mushroom', 'I found a ring of mushrooms and stepped in to say hello.'],
    ['💃', 'notes', 'They started a slow dance, so I joined. Two left leaves.'],
    ['🌅', 'sunrise', 'We danced until the teal light turned gold. Lovely.'],
  ]],
];

const BLOSSOM: Seed[] = [
  ['blossom-petal-boat', 'The petal boat', [
    ['🌸', 'petal', 'I sailed a petal boat down a stream of golden light.'],
    ['🐝', 'bee', 'A bee was my first mate. Very bossy. Very good at it.'],
    ['🌼', 'flower-daisy', 'We docked at a giant daisy and had tea in a flower bud.'],
  ]],
  ['blossom-tulip-nap', 'A nap in a tulip', [
    ['🌷', 'tulip', 'I climbed into a tulip for a little nap.'],
    ['☀️', 'pillow', 'The petals closed around me like a warm blanket.'],
    ['😊', 'sun', 'I woke up smelling like sunshine. {name} still does, a bit.'],
  ]],
  ['blossom-hummingbird', 'The hummingbird race', [
    ['🐦', 'bird', 'A hummingbird asked me to race her around the blooms.'],
    ['💨', 'twirl', 'She did twelve laps. I did one. We both had a great time.'],
    ['🌺', 'flower-pink', 'She says {name} has excellent form. I agree completely.'],
  ]],
  ['blossom-honey-tea', 'Honey tea', [
    ['🍯', 'honey', 'The bees invited me to honey tea under the biggest bloom.'],
    ['🫖', 'teapot', 'I poured. Only a little spilled. Bees love sticky things.'],
    ['💛', 'little-crown', 'They called me {name} the Golden. It’s the honey, mostly.'],
  ]],
  ['blossom-pollen', 'The golden sneeze', [
    ['🌼', 'flower-sun', 'I sniffed the biggest flower in the whole garden.'],
    ['🤧', 'pollen', 'Achoo! A cloud of golden pollen went everywhere.'],
    ['✨', 'sparkles', 'Now everything sparkles a little. The flowers love it.'],
  ]],
  ['blossom-golden-hour', 'Golden hour', [
    ['🌅', 'sunrise', 'At golden hour, the whole garden glows like warm honey.'],
    ['🍃', 'leaves', 'I sat on a leaf and watched the petals drift down.'],
    ['💭', 'heart', 'I thought about you and all our tiny steps. So cozy.'],
  ]],
];

const STARBLOOM: Seed[] = [
  ['starbloom-wish-crystal', 'The wishing crystal', [
    ['🔮', 'gem-violet', 'I found a crystal that hums whenever you make a wish.'],
    ['⭐', 'star', 'I wished for your day to be gentle. It hummed extra loud.'],
    ['💫', 'sparkles', 'I think that means yes. Crystals are hard to read.'],
  ]],
  ['starbloom-comet-net', 'Comet catching', [
    ['☄️', 'shooting-star', 'I tried to catch a shooting star with a tiny net.'],
    ['🌌', 'sparkles', 'It zoomed right past, but it left a sparkly trail.'],
    ['✨', 'leaves', 'I caught some of the sparkle. It’s in my leaves now.'],
  ]],
  ['starbloom-dot-to-dot', 'Dot to dot', [
    ['🌟', 'star-white', 'I joined up the stars with my leaf, like dot-to-dot.'],
    ['🫖', 'teacup', 'I made a new constellation: a sprout holding a teacup.'],
    ['🔭', 'telescope', 'It’s called {name}’s Tea Time. Look up, you might see it.'],
  ]],
  ['starbloom-aurora-slide', 'The aurora slide', [
    ['🌈', 'rainbow', 'The aurora dipped down low tonight, like a soft slide.'],
    ['🌠', 'shooting-star', 'I slid all the way down, then climbed up to go again.'],
    ['💚', 'heart-green', 'Eleven times! My leaves are still a little bit wavy.'],
  ]],
  ['starbloom-telescope', 'A far-off wave', [
    ['🔭', 'telescope', 'I peeked through a crystal telescope at a faraway planet.'],
    ['🪐', 'planet', 'Something on the planet waved back. So I waved bigger.'],
    ['👋', 'envelope-heart', 'I think we’re pen pals now. It writes very slowly.'],
  ]],
  ['starbloom-star-chimes', 'Star chimes', [
    ['🎐', 'bell', 'The crystals in the grove ring like chimes in the breeze.'],
    ['🎶', 'notes', 'I tapped out a tune. A sleepy owl hummed along.'],
    ['🌙', 'moon', 'I named it after you. It goes: ting, ting, tiny step.'],
  ]],
];

const PRISM: Seed[] = [
  ['prism-rainbow-walk', 'The rainbow walk', [
    ['🌈', 'rainbow', 'I walked along the rainbow, one color at a time.'],
    ['💜', 'berries', 'Purple tasted like grapes. Orange felt like a hug.'],
    ['💚', 'heart-green', 'Green was my favorite, of course. It matches {name}.'],
  ]],
  ['prism-gem-catch', 'Catch with the gems', [
    ['💎', 'gem-cyan', 'The floating gems were playing catch with the sunlight.'],
    ['✨', 'sparkles', 'They let me join. I caught a beam and tossed it back.'],
    ['🌈', 'rainbow', 'Tiny rainbows landed everywhere. Even on my nose.'],
  ]],
  ['prism-pale-diamond', 'The pale diamond', [
    ['💠', 'gem-pale', 'I visited the pale diamond that floats above the isle.'],
    ['🪞', 'mirror', 'Inside it, I saw a hundred tiny {name}s, all waving.'],
    ['👋', 'star-white', 'I waved back at every single one. It took a while.'],
  ]],
  ['prism-mirror-lake', 'The mirror lake', [
    ['🏞️', 'rainbow', 'The lake here reflects everything in rainbow colors.'],
    ['🌱', 'sprout-soil', 'I saw myself as a pink sprout, a blue one, a gold one.'],
    ['😊', 'star', 'I liked them all. The gold one winked at me.'],
  ]],
  ['prism-light-jar', 'A jar of light', [
    ['✨', 'jar', 'I filled a little jar with rainbow light to keep.'],
    ['🌈', 'rainbow', 'When I open it, the room fills with colors. Like magic!'],
    ['☀️', 'sun', 'I’ll save some for a grey day. Sharing is the best part.'],
  ]],
  ['prism-gem-song', 'The gem song', [
    ['🎵', 'notes', 'Every gem on the isle hums its own little note.'],
    ['💎', 'gem-blue', 'I hopped from gem to gem and played a whole song.'],
    ['💝', 'heart', 'It’s called “Thank You for Every Tiny Step.” Long title.'],
  ]],
];

export const TRIP_STORIES: Readonly<Record<WorldId, readonly ExpeditionStory[]>> = {
  'env-meadow': build('trip', 'env-meadow', MEADOW),
  'env-moonlight': build('trip', 'env-moonlight', MOONLIGHT),
  'env-greenhouse': build('trip', 'env-greenhouse', GREENHOUSE),
  'env-woodland': build('trip', 'env-woodland', WOODLAND),
  'env-blossom': build('trip', 'env-blossom', BLOSSOM),
  'env-starbloom': build('trip', 'env-starbloom', STARBLOOM),
  'env-prism': build('trip', 'env-prism', PRISM),
};

/* ----------------------------------------------------------------- dreams */

export const DREAM_STORIES: readonly ExpeditionStory[] = build('dream', null, [
  ['cloud-bed', 'The cloud bed', [
    ['☁️', 'cloud', 'I dreamed I slept on a cloud drifting over the sea.'],
    ['🐋', 'whale', 'A whale sang me a lullaby. It was very, very low.'],
    ['🎶', 'notes', 'I woke up humming it. Want to hear? Mmmmmmm.'],
  ]],
  ['tall-tree', 'Tall as a tree', [
    ['🌳', 'round-tree', 'I dreamed {name} was as tall as the tallest tree.'],
    ['🐦', 'bird', 'Birds built a nest in my leaves. They were very polite.'],
    ['🌱', 'sprout-soil', 'Then I woke up tiny again. Tiny is cozier, I think.'],
  ]],
  ['moon-bakery', 'The moon bakery', [
    ['🌙', 'moon', 'In my dream, the moon ran a little bakery.'],
    ['🥐', 'croissant', 'It baked croissants shaped like crescents, of course.'],
    ['☀️', 'sun', 'I saved you one. It turned into a sunbeam when I woke.'],
  ]],
  ['leaf-wings', 'Leaf wings', [
    ['🍃', 'leaves', 'I dreamed I could fly by flapping my two little leaves.'],
    ['🏔️', 'mountain', 'I flew over mountains, lakes and a field of sleepy cows.'],
    ['🛏️', 'pillow', 'Then I landed right back in bed. Perfect landing.'],
  ]],
  ['sea-sprout', 'The sea sprout', [
    ['🌊', 'bubbles', 'I dreamed I was a little seaweed sprout under the sea.'],
    ['🐠', 'fish', 'Tiny fish swam through my leaves. It tickled!'],
    ['🐚', 'shell', 'A shell told me a secret: you’re doing great.'],
  ]],
  ['snow-globe', 'The snow globe', [
    ['❄️', 'snowflake', 'I dreamed our whole island was inside a snow globe.'],
    ['✨', 'sparkles', 'Someone gave it a gentle shake, and it snowed glitter.'],
    ['⛄', 'snowman', 'I built a tiny snow sprout. It looked just like {name}.'],
  ]],
  ['star-count', 'Counting stars', [
    ['⭐', 'star', 'I dreamed I was counting stars to fall asleep.'],
    ['🌟', 'star-white', 'The stars started counting me back. We tied at one.'],
    ['💤', 'pillow', 'Then we all dozed off together. A sky-wide nap.'],
  ]],
  ['pillow-train', 'The pillow train', [
    ['🚂', 'train', 'I rode a little train made of pillows through the night.'],
    ['🌌', 'map', 'Every stop was a different dream. I waved at each one.'],
    ['🌅', 'sunrise', 'The last stop was my own bed. Good morning, by the way!'],
  ]],
  ['teapot', 'Tea with a teapot', [
    ['🫖', 'teapot', 'I dreamed I had tea with a teapot. It poured itself.'],
    ['🍰', 'cupcake', 'We chatted about clouds and cake and nothing at all.'],
    ['💌', 'envelope-heart', 'It asked {name} to say good morning to you. Good morning!'],
  ]],
  ['frog-band', 'The frog band', [
    ['🎺', 'trumpet', 'I dreamed I played trumpet in a band of sleepy frogs.'],
    ['🐸', 'frog', 'We knew one song: “Ribbit, Then Nap.” A classic.'],
    ['😴', 'pillow', 'The crowd loved it, then napped too. Huge success.'],
  ]],
]);

/* -------------------------------------------------------------- keepsakes */

export const KEEPSAKES: readonly Keepsake[] = [
  { id: 'ks-clover-button', world: 'env-meadow', sticker: 'clover', emoji: '🍀', name: 'Clover button', note: 'A button that grew in the grass. Somehow.' },
  { id: 'ks-dandelion-wish', world: 'env-meadow', sticker: 'dandelion', emoji: '🌼', name: 'Dandelion wish', note: 'One fluffy seed, saved for a rainy day.' },
  { id: 'ks-firefly-lantern', world: 'env-moonlight', sticker: 'firefly', emoji: '🏮', name: 'Firefly lantern', note: 'It glows a little brighter when you smile.' },
  { id: 'ks-glow-mushroom', world: 'env-moonlight', sticker: 'mushroom', emoji: '🍄', name: 'Glow mushroom', note: 'A tiny night-light that hums.' },
  { id: 'ks-raindrop-jar', world: 'env-greenhouse', sticker: 'dew', emoji: '💧', name: 'Raindrop in a jar', note: 'It goes plink when you tilt it.' },
  { id: 'ks-snail-stamp', world: 'env-greenhouse', sticker: 'snail', emoji: '🐌', name: 'Snail stamp', note: 'From the slowest post office anywhere.' },
  { id: 'ks-lucky-acorn', world: 'env-woodland', sticker: 'acorn', emoji: '🌰', name: 'Lucky acorn', note: 'The squirrel’s second-best acorn. An honor.' },
  { id: 'ks-fox-map', world: 'env-woodland', sticker: 'map', emoji: '🦊', name: 'Fox map', note: 'It shows the long, pretty way to everywhere.' },
  { id: 'ks-honey-bead', world: 'env-blossom', sticker: 'honey', emoji: '🍯', name: 'Honey bead', note: 'One golden drop, sealed up to keep.' },
  { id: 'ks-pressed-petal', world: 'env-blossom', sticker: 'petal', emoji: '🌸', name: 'Pressed petal', note: 'Flattened in a book. Still smells sweet.' },
  { id: 'ks-pocket-crystal', world: 'env-starbloom', sticker: 'gem-violet', emoji: '🔮', name: 'Pocket crystal', note: 'It hums one note. A happy one.' },
  { id: 'ks-comet-sparkle', world: 'env-starbloom', sticker: 'shooting-star', emoji: '☄️', name: 'Comet sparkle', note: 'A pinch of shooting star in a thimble.' },
  { id: 'ks-rainbow-ribbon', world: 'env-prism', sticker: 'rainbow', emoji: '🎀', name: 'Rainbow ribbon', note: 'Tied in a bow. Every color stayed.' },
  { id: 'ks-prism-pebble', world: 'env-prism', sticker: 'gem-pale', emoji: '💎', name: 'Prism pebble', note: 'It tosses little rainbows on the wall.' },
  { id: 'ks-tiny-compass', world: null, sticker: 'compass', emoji: '🧭', name: 'Tiny compass', note: 'It always points toward home.' },
  { id: 'ks-bag-patch', world: null, sticker: 'star', emoji: '🎒', name: 'Bag patch', note: 'Sewn onto the little bag. Very official.' },
  { id: 'ks-pocket-kite', world: null, sticker: 'kite', emoji: '🪁', name: 'Pocket kite', note: 'It folds up small and flies on a whisper.' },
  { id: 'ks-little-bell', world: null, sticker: 'bell', emoji: '🔔', name: 'Little bell', note: 'It rings when something nice happens.' },
];

/* ---------------------------------------------------------------- lookups */

const ALL_STORIES: readonly ExpeditionStory[] = [...WORLD_IDS.flatMap((w) => TRIP_STORIES[w]), ...DREAM_STORIES];
const STORY_BY_ID = new Map(ALL_STORIES.map((s) => [s.id, s]));
const KEEPSAKE_BY_ID = new Map(KEEPSAKES.map((k) => [k.id, k]));

export const isWorldId = (id: unknown): id is WorldId => typeof id === 'string' && (WORLD_IDS as readonly string[]).includes(id);

/** Any environment id → a world with stories (unknown or future places use the home meadow). */
export function normalizeWorld(envId: unknown): WorldId {
  return isWorldId(envId) ? envId : DEFAULT_WORLD;
}

export function storyById(id: string): ExpeditionStory | undefined {
  return STORY_BY_ID.get(id);
}

export function keepsakeById(id: string): Keepsake | undefined {
  return KEEPSAKE_BY_ID.get(id);
}

export function allStories(): readonly ExpeditionStory[] {
  return ALL_STORIES;
}

/** The story for a trip to `world`, given how many earlier trips went there: a fixed rotation, no dice. */
export function tripStoryFor(world: WorldId, earlierTripsThere: number): ExpeditionStory {
  const list = TRIP_STORIES[world];
  const i = Math.max(0, Math.floor(earlierTripsThere)) % list.length;
  return list[i]!;
}

/** The dream after `earlierDreams` dreams: the same fixed rotation. */
export function dreamStoryFor(earlierDreams: number): ExpeditionStory {
  const i = Math.max(0, Math.floor(earlierDreams)) % DREAM_STORIES.length;
  return DREAM_STORIES[i]!;
}

/** Trip number n (1-based) brings a keepsake when n is a multiple of KEEPSAKE_EVERY. */
export function earnsKeepsake(tripNumber: number): boolean {
  return Number.isInteger(tripNumber) && tripNumber > 0 && tripNumber % KEEPSAKE_EVERY === 0;
}

/**
 * The keepsake a trip to `world` brings home: the first one not on the shelf yet, looking at the world's own
 * keepsakes first, then the "anywhere" ones, then the rest. Once every keepsake is on the shelf, the one with
 * the fewest copies (same order) — so nothing repeats until the whole shelf is full.
 */
export function nextKeepsakeId(owned: readonly string[], world: WorldId): string {
  const copies = new Map<string, number>();
  for (const id of owned) copies.set(id, (copies.get(id) ?? 0) + 1);
  const order = [
    ...KEEPSAKES.filter((k) => k.world === world),
    ...KEEPSAKES.filter((k) => k.world === null),
    ...KEEPSAKES.filter((k) => k.world !== world && k.world !== null),
  ];
  let best = order[0]!;
  let fewest = Number.POSITIVE_INFINITY;
  for (const k of order) {
    const n = copies.get(k.id) ?? 0;
    if (n < fewest) {
      best = k;
      fewest = n;
    }
  }
  return best.id;
}

/** Put the companion's name into a story line. */
export function fillName(text: string, name: string): string {
  return text.replaceAll('{name}', name);
}

/* ------------------------------------------------------------------- copy */

/**
 * Every visible line of the feature lives here, so one copy check covers all of it. `name` is the companion's
 * name; `place` is a world's display name from the garden catalog (e.g. "Sunny meadow").
 */
export const EXPEDITION_COPY = {
  // The packing card (the day's first step; its return time and the other trip moments: features/home/lines/trips.ts).
  packKicker: 'Today’s Sunbeam is full!',
  packTitle: (name: string) => `${name} packed a little bag!`,
  packDestination: (place: string) => `Off to the ${place}`,
  packPostcardHint: 'There’s a postcard in the bag, just for you.',
  packButton: 'Have a lovely trip',
  // The return card.
  tripKicker: (place: string) => `Back from the ${place}`,
  tripTitle: (name: string) => `${name} is home!`,
  dreamKicker: 'Good morning!',
  dreamTitle: (name: string) => `${name} had a dream`,
  panelOf: (i: number, n: number) => `Page ${i} of ${n}`,
  postcardKicker: 'A postcard for you',
  postcardStamp: 'Sunbeam post',
  postcardFrom: (name: string) => `— ${name}`,
  postcardKept: 'It’s in your postcard album.',
  keepsakeKicker: 'A keepsake for the shelf',
  keepsakeKept: (name: string) => `It’s on ${name}’s keepsake shelf now.`,
  next: 'Next',
  back: 'Back',
  finish: (name: string) => `Thank you, ${name}!`,
  close: 'Close the story',
  swipeHint: 'Swipe or tap Next',
  // A tuck-in at night.
  dreamToastTitle: (name: string) => `Sweet dreams, ${name}`,
  dreamToastBody: 'A dream story will be ready in the morning.',
  // The keepsake shelf (Garden).
  shelfTitle: 'Keepsake shelf',
  shelfCount: (owned: number, total: number) => `${owned} of ${total}`,
  shelfIntro: (name: string) => `Every third trip, ${name} brings home a little keepsake.`,
  shelfEmpty: (name: string) => `Take a tiny step and ${name} packs a little bag for a trip.`,
  shelfUnfound: 'Still out there',
  shelfUnfoundHint: 'On a future trip',
  shelfCopies: (n: number) => `×${n}`,
  shelfFoundOn: (place: string, date: string) => `Found on a trip to the ${place}${date ? ` · ${date}` : ''}`,
  shelfFoundAnywhere: (date: string) => `Found on a trip${date ? ` · ${date}` : ''}`,
  shelfBack: 'Back to the shelf',
  tripsTitle: 'Trips & dreams',
  tripsCount: (trips: number, dreams: number) =>
    `${trips} ${trips === 1 ? 'trip' : 'trips'} · ${dreams} ${dreams === 1 ? 'dream' : 'dreams'}`,
  tripsEmpty: (name: string) => `${name}’s first story will be here.`,
  dreamLine: 'A dream',
  readAgain: 'Read again',
  hideStory: 'Hide',
  showAll: (n: number) => `Show all ${n}`,
  showFewer: 'Show fewer',
  packedNote: (name: string, place: string) => `${name}’s bag is packed for the ${place}. It sets off when you step away.`,
  awayNote: (name: string) => `${name} has a story brewing. It’ll be ready on a later visit.`,
  waitingNote: (name: string) => `${name} has a story for you in the mailbox on Home.`,
} as const;
