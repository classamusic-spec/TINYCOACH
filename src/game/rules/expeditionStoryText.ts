/**
 * The words of every trip and dream story (titles and panels), in their own chunk. Story ids, their order, worlds,
 * the winter set and the picking rules stay in the first load (expeditionStories.ts); this text loads at idle soon
 * after start, or at once when a story is waiting (services/storyText.ts), so it never rides in the first load.
 *
 * - Every id in expeditionStories.ts has text here and nothing else does (tests/unit/stories.test.ts).
 * - Each panel is ≤ PANEL_MAX_CHARS characters in the companion's own voice; `{name}` is its name (filled by
 *   `fillName`). A panel names its drawn art by key (`sticker`, STORY_STICKERS); its `emoji` stays for share text and
 *   as a fallback.
 * - Copy rules (tests/unit/expeditions.test.ts, stories.test.ts): a gentle, varied picture book. Small explorations,
 *   kindness and curiosity, each world's own landmarks, now and then a light nod to rest, water, moving or breathing.
 *   Never peril or sadness, never guilt, never a hint that anyone was away too long.
 * - Explore (flavor pass): trips explore the island itself (rules/tripPlaces.ts), so no trip story leaves it; the few
 *   that did (a far hill, a cave, hopping planets to the moon) were anchored to the island with the smallest edit, and
 *   "planet" (another product's word) is gone (the planet hop's stepping stones are tiny moons). Dreams stay dreams.
 */
import type { StorySticker } from '@/design-system/stickers/story';
import type { ExpeditionStory, StoryMeta, StoryPanel } from './expeditionStories';

type PanelSeed = [emoji: string, sticker: StorySticker, text: string];
type StoryWords = [title: string, panels: [PanelSeed, PanelSeed, PanelSeed]];

export const STORY_TEXT: Readonly<Record<string, StoryWords>> = {
  /* ------------------------------------------------------------ Sunny meadow */
  'trip-meadow-dandelion': ['The dandelion clock', [
    ['🌼', 'dandelion', 'I found a dandelion clock and blew. It said: snack time.'],
    ['🧺', 'basket', 'So I had a picnic with a beetle. He brought one crumb.'],
    ['🌤️', 'sun', 'We shared it twice. Somehow there was plenty for both.'],
  ]],
  'trip-meadow-far-hill': ['The far side', [
    ['⛰️', 'mountain', 'I hiked up the far side of our island. Four hundred tiny steps!'],
    ['🐞', 'ladybug', 'A ladybug rode on my leaf the whole way. Very good company.'],
    ['🧁', 'cupcake', 'From the top, the cottage looked like a cupcake. A small one.'],
  ]],
  'trip-meadow-butterfly-school': ['Butterfly school', [
    ['🦋', 'butterfly', 'I visited butterfly school. Today’s lesson: floating.'],
    ['⭐', 'star', 'The teacher gave {name} a gold star for wobbling with style.'],
    ['🌸', 'flower-daisy', 'Graduation is next spring. I’m practicing on daisies.'],
  ]],
  'trip-meadow-cloud-names': ['Naming clouds', [
    ['☁️', 'cloud', 'I lay in the grass and named every cloud that drifted by.'],
    ['🐑', 'sheep', 'One looked like a sheep. Then a teapot. Then a sheep again.'],
    ['😊', 'heart', 'A real sheep agreed with every name. We’re pals now.'],
  ]],
  'trip-meadow-bee-choir': ['The bee choir', [
    ['🐝', 'bee', 'The bees were practicing a song, so I hummed the low part.'],
    ['🎶', 'notes', 'They said I was a bit flat, but wonderfully enthusiastic.'],
    ['🍯', 'honey', 'They paid me one drop of honey. My first paid show.'],
  ]],
  'trip-meadow-ribbon-stream': ['The ribbon stream', [
    ['💧', 'dew', 'I followed a stream no wider than a ribbon.'],
    ['🐸', 'frog', 'A frog lent me a leaf boat. I steered, mostly.'],
    ['🌻', 'flower-sun', 'We drifted past sunflowers who all waved. I waved back.'],
  ]],
  'trip-meadow-kite': ['The kite in the tree', [
    ['🪁', 'kite', 'A kite was caught in the old tree, flapping hello.'],
    ['🐦', 'bird', 'A bird and I wiggled it free, one string at a time.'],
    ['☁️', 'cloud', 'Then we flew it together. It waved at every cloud.'],
  ]],
  'trip-meadow-strawberry': ['The giant strawberry', [
    ['🍓', 'strawberry', 'I found a strawberry as big as my whole head.'],
    ['🐞', 'ladybug', 'Six ladybugs and one ant had the very same idea.'],
    ['😊', 'heart', 'So we shared it. Everyone got a bite, even the ant.'],
  ]],
  'trip-meadow-lily-nap': ['A lily pad nap', [
    ['💧', 'dew', 'The pond was so still, the lily pads looked like little beds.'],
    ['😴', 'pillow', 'I curled up on the biggest one. The water rocked it softly.'],
    ['🌤️', 'sun', 'I woke up warm and rested. A nap is a tiny trip too.'],
  ]],
  'trip-meadow-duck-parade': ['The duck parade', [
    ['🦆', 'duck', 'Ducks were marching down the sandy path, so I joined the end.'],
    ['🎶', 'notes', 'They quacked a marching song. I hummed. Close enough.'],
    ['🌼', 'flower-daisy', 'They made me an honorary duck. It’s a very big honor.'],
  ]],
  'trip-meadow-morning-sip': ['The morning sip', [
    ['🍀', 'clover', 'At dawn, every clover leaf holds one round drop of dew.'],
    ['💧', 'dew', 'I had a tiny sip from each one. Very refreshing.'],
    ['💚', 'heart-green', 'A sip of water makes {name} feel extra green. You too?'],
  ]],
  'trip-meadow-far-islets': ['Waving at the islets', [
    ['🏝️', 'sunny-meadow', 'From the edge of our island, I waved at the far islets.'],
    ['🐦', 'bird', 'A bird offered to carry my hello across. Very kind.'],
    ['💌', 'envelope-heart', 'She came back with three hellos. Islets are friendly.'],
  ]],
  'trip-meadow-turtle-walk': ['The slow way round', [
    ['🐢', 'turtle', 'A turtle asked me to walk around the pond with her.'],
    ['🌸', 'flower-pink', 'We went very slowly and noticed eleven new flowers.'],
    ['🌿', 'leafy-sprig', 'A slow walk is still a walk. She says it counts twice.'],
  ]],
  'trip-meadow-bench-club': ['The bench club', [
    ['🐦', 'bird', 'A bird and I sat on the garden bench to watch the sunset.'],
    ['🐌', 'snail', 'A snail set off to join us. It got there as the sky went pink.'],
    ['💛', 'heart-gold', 'Perfect timing. We named ourselves the bench club.'],
  ]],

  /* -------------------------------------------------------- Moonlight garden */
  'trip-moonlight-lanterns': ['Firefly lanterns', [
    ['✨', 'firefly', 'The fireflies asked me to help light the paths tonight.'],
    ['🏮', 'lantern', 'I held a lantern and stood very still. Very important job.'],
    ['🌙', 'moon', 'Every path glowed. A moth whispered, “Thank you, {name}.”'],
  ]],
  'trip-moonlight-mushroom-steps': ['Mushroom stepping stones', [
    ['🍄', 'mushroom', 'I hopped across glowing mushrooms like stepping stones.'],
    ['💜', 'notes', 'Each one went “boop” in a new color, so I made a song.'],
    ['🦉', 'owl', 'The owls asked for an encore. I booped it again, softer.'],
  ]],
  'trip-moonlight-moth-tea': ['Moth tea party', [
    ['🫖', 'teapot', 'The moths threw a moonlight tea party. Dress code: fuzzy.'],
    ['🍪', 'flower-cookie', 'We had moonbeam biscuits. They tasted like a quiet hum.'],
    ['💤', 'pillow', 'Then everyone yawned at once. The perfect party ending.'],
  ]],
  'trip-moonlight-moon-pond': ['The moon pond', [
    ['🌕', 'pebble', 'I found a pond holding the whole moon in it.'],
    ['🪞', 'mirror', 'I said hello. My reflection said it back, a bit sleepier.'],
    ['🌙', 'moon', 'I left the moon right where it was. It looked so comfy.'],
  ]],
  'trip-moonlight-owl-library': ['The owl library', [
    ['🦉', 'owl', 'An old owl runs a tiny library inside a hollow tree.'],
    ['📚', 'book', 'I borrowed a book about clouds. It was mostly pictures.'],
    ['🌟', 'star', 'It’s due back whenever. Owls are very relaxed about that.'],
  ]],
  'trip-moonlight-glow-map': ['The glowworm map', [
    ['🐛', 'caterpillar', 'Glowworms spelled out a map on the rocks under the island.'],
    ['🗺️', 'map', 'It led {name} to a soft patch of moss. Real treasure.'],
    ['😴', 'pillow', 'I counted glowworms there. I got to seven. Then: nap.'],
  ]],
  'trip-moonlight-firefly-shapes': ['Firefly pictures', [
    ['✨', 'firefly', 'The fireflies asked me what shape they should make next.'],
    ['🐰', 'bunny', 'I said a bunny. They made one with very long ears.'],
    ['💛', 'heart-gold', 'Then a heart, just for you. It glowed for ages.'],
  ]],
  'trip-moonlight-glow-snail': ['The glowing snail', [
    ['🐌', 'snail', 'I met a snail whose shell glows softly, like a night-light.'],
    ['🍄', 'mushroom', 'We strolled past the toadstools at snail speed. Lovely pace.'],
    ['🌟', 'star', 'She says slow walks are best by moonlight. I agree.'],
  ]],
  'trip-moonlight-owl-lullaby': ['The breathing song', [
    ['🦉', 'owl', 'An owl taught me her bedtime song. It has no words.'],
    ['🌬️', 'breeze', 'You breathe in for the moon, then out for the stars.'],
    ['🌙', 'moon', 'We did it four times. Even the fireflies slowed down.'],
  ]],
  'trip-moonlight-frog-choir': ['The frog choir', [
    ['🐸', 'frog', 'The frogs by the moon pond sing every evening at eight.'],
    ['🎶', 'notes', 'I kept the beat by tapping a mushroom. Boop, boop.'],
    ['🌟', 'star-white', 'They said I have natural rhythm. I said, so do you.'],
  ]],
  'trip-moonlight-moonflower': ['The midnight bloom', [
    ['🌙', 'moon', 'A moonflower opens only at midnight, so I stayed up to see.'],
    ['🌸', 'flower-lilac', 'Its petals unfolded like a slow, sleepy yawn.'],
    ['😴', 'pillow', 'Then I yawned too. Yawns are catching, even from flowers.'],
  ]],
  'trip-moonlight-hedgehog': ['An evening stroll', [
    ['🦔', 'hedgehog', 'A hedgehog takes the same evening stroll every night.'],
    ['🍄', 'mushroom', 'She let me come along. We said hello to each toadstool.'],
    ['💚', 'heart-green', 'There are twenty-two. She knows every one by name.'],
  ]],
  'trip-moonlight-shadow-puppets': ['Shadow puppets', [
    ['🌕', 'moon', 'The moon was so bright, my leaves made shadows on the path.'],
    ['🦊', 'fox', 'I made a shadow fox, a shadow bird and a shadow teapot.'],
    ['🦉', 'owl', 'An owl clapped her wings. The teapot was her favorite.'],
  ]],
  'trip-moonlight-moss-nap': ['The moss nap', [
    ['🌿', 'leafy-sprig', 'Under the glowing toadstools there’s a patch of soft moss.'],
    ['😴', 'pillow', 'I lay down for a rest and listened to the night hum.'],
    ['✨', 'sparkles', 'The fireflies dimmed their lights so I could doze.'],
  ]],

  /* -------------------------------------------------------- Rainy greenhouse */
  'trip-greenhouse-raindrop-race': ['Raindrop races', [
    ['🌧️', 'rain-cloud', 'I watched raindrops race down the glass. I clapped for all.'],
    ['🏁', 'dew', 'The littlest one won by a whisker. It was very pleased.'],
    ['☕', 'teacup', 'We celebrated with tea in a thimble. {name} had two.'],
  ]],
  'trip-greenhouse-snail-post': ['The snail post', [
    ['🐌', 'snail', 'A snail carries the mail between the pots. Very slow mail.'],
    ['✉️', 'envelope-heart', 'I helped deliver a letter to a fern. It took all afternoon.'],
    ['🌿', 'leafy-sprig', 'The fern unrolled one whole frond just to say thanks.'],
  ]],
  'trip-greenhouse-puddle': ['The best puddle', [
    ['💦', 'dew', 'I found the best puddle in the greenhouse. Perfect splash.'],
    ['🍅', 'tomato', 'A tomato plant got splashed too. It said it was thirsty.'],
    ['😄', 'watering-can', 'So really, I was helping. That’s my story, anyway.'],
  ]],
  'trip-greenhouse-seedling-village': ['The seedling village', [
    ['🪴', 'sprout-soil', 'Behind the big pots, there’s a tiny village of seedlings.'],
    ['🌱', 'leafy-sprig', 'They asked how to grow tall. I said: one tiny step a day.'],
    ['💚', 'heart-green', 'They all stretched a little. So did {name}.'],
  ]],
  'trip-greenhouse-leaf-umbrella': ['The leaf umbrella', [
    ['☂️', 'umbrella', 'I used a big leaf as an umbrella and went for a stroll.'],
    ['🐞', 'ladybug', 'Two ladybugs asked to share. Then four. Then a beetle.'],
    ['🌈', 'rainbow', 'We all fit, somehow. The rain sounded like applause.'],
  ]],
  'trip-greenhouse-foggy-glass': ['Foggy windows', [
    ['🌫️', 'cloud', 'The windows were all foggy, so I drew pictures on them.'],
    ['✏️', 'pencil', 'I drew our island, a sun, and you. You looked great.'],
    ['🪟', 'rain-cloud', 'When the fog fades, the drawings nap until the next rain.'],
  ]],
  'trip-greenhouse-watering-can': ['The watering can’s day off', [
    ['🚿', 'watering-can', 'When it rains, the watering can gets the day off.'],
    ['👒', 'sun-hat', 'I gave it a polish and a sun hat. It looked so pleased.'],
    ['😊', 'heart', 'Then we sat together and watched the rain do the work.'],
  ]],
  'trip-greenhouse-fern': ['The fern that unrolled', [
    ['🌿', 'fern', 'A curly fern was rolled up tight, like a sleepy snail.'],
    ['👀', 'peek', 'I sat with it all morning. It unrolled one whole curl.'],
    ['🎉', 'sparkles', 'That’s fast, for a fern. We were both very pleased.'],
  ]],
  'trip-greenhouse-rain-drum': ['The rain drum', [
    ['🌧️', 'rain-cloud', 'Rain on the glass roof sounds like a soft, slow drum.'],
    ['🌬️', 'breeze', 'I breathed along with it. In, two, three. Out, two, three.'],
    ['💚', 'heart-green', 'By the end, the drum and {name} were both very calm.'],
  ]],
  'trip-greenhouse-tomato-blush': ['The blushing tomato', [
    ['🍅', 'tomato', 'I told a little green tomato it was doing wonderfully.'],
    ['😊', 'heart', 'By the next morning, it had blushed bright red.'],
    ['🌱', 'leafy-sprig', 'Kind words help things grow. I’m almost sure of it.'],
  ]],
  'trip-greenhouse-plant-drink': ['A drink with the plants', [
    ['🪴', 'sprout-soil', 'Everyone in the greenhouse was having a drink of rain.'],
    ['🥛', 'teacup', 'So I had a cup of water too. Plants know what they’re doing.'],
    ['💚', 'heart-green', 'We all said “ahh” at the same time. Very refreshing.'],
  ]],
  'trip-greenhouse-drip-band': ['The drip-drop band', [
    ['💧', 'dew', 'Drips from the roof land in the flowerpots below.'],
    ['🎶', 'notes', 'Each pot makes a different note: plip, plop, plink.'],
    ['🌧️', 'rain-cloud', 'I moved them around until the rain played a lullaby.'],
  ]],
  'trip-greenhouse-snail-race': ['The great snail race', [
    ['🐌', 'snail', 'Three snails had a race from the pots to the door.'],
    ['🍃', 'leaves', 'It took all afternoon. I clapped the whole time.'],
    ['🏆', 'rosette-5', 'They crossed the line together, so everyone won a ribbon.'],
  ]],
  'trip-greenhouse-rainbow': ['The rainbow through the glass', [
    ['🌦️', 'rain-cloud', 'The rain stopped all at once, and the glass went sparkly.'],
    ['🌈', 'rainbow', 'A rainbow shone right through the roof onto the pots.'],
    ['🌷', 'tulip', 'Every flower got a stripe of color. The tulips loved it.'],
  ]],

  /* -------------------------------------------------------- Magical woodland */
  'trip-woodland-acorn-trade': ['The acorn trade', [
    ['🐿️', 'squirrel', 'A squirrel offered me one acorn for one good joke.'],
    ['😄', 'log', 'I told the one about the shy tree. It was a little stumped.'],
    ['🌰', 'acorn', 'It laughed so hard it gave {name} two acorns. Fair trade.'],
  ]],
  'trip-woodland-spore-stars': ['Spore stars', [
    ['✨', 'sparkles', 'The woodland spores drift up like tiny green stars.'],
    ['🍃', 'leaves', 'I caught one on my leaf. It giggled and floated off.'],
    ['🌲', 'pine', 'I think it went to tell the pines that {name} says hi.'],
  ]],
  'trip-woodland-fox-shortcut': ['The fox’s shortcut', [
    ['🦊', 'fox', 'A fox showed me a secret shortcut under the ferns.'],
    ['🌿', 'leafy-sprig', 'It was longer than the usual way, but much prettier.'],
    ['💚', 'heart-green', 'The fox says that’s the whole point of shortcuts. Wise fox.'],
  ]],
  'trip-woodland-hollow-log': ['The hollow log', [
    ['🪵', 'log', 'I crawled through a hollow log. It smelled like rain.'],
    ['🍄', 'mushroom', 'Inside, the mushrooms were having a meeting. I took notes.'],
    ['📝', 'pencil', 'Item one: more moss. Item two: also more moss. Agreed!'],
  ]],
  'trip-woodland-deer': ['A quiet hello', [
    ['🦌', 'deer', 'A deer stepped out of the pines, quiet as a breath.'],
    ['👀', 'peek', 'We looked at each other for a long, peaceful moment.'],
    ['🌲', 'pine', 'Then it nodded and went on its way. So did {name}.'],
  ]],
  'trip-woodland-mushroom-ring': ['The mushroom ring', [
    ['🍄', 'mushroom', 'I found a ring of mushrooms and stepped in to say hello.'],
    ['💃', 'notes', 'They started a slow dance, so I joined. Two left leaves.'],
    ['🌅', 'sunrise', 'We danced until the teal light turned gold. Lovely.'],
  ]],
  'trip-woodland-echo': ['The polite echo', [
    ['🪵', 'log', 'I said hello into a hollow tree, very quietly.'],
    ['🔔', 'bell', 'The echo said hello back. Then hello again, more softly.'],
    ['😊', 'heart', 'A very polite echo. I said thank you. So did it.'],
  ]],
  'trip-woodland-leaf-pile': ['The fox’s leaf pile', [
    ['🦊', 'fox', 'The fox swept the fallen leaves into one big, fluffy pile.'],
    ['🍂', 'leaf-autumn', 'We counted to three and jumped right in. Crunch!'],
    ['💚', 'heart-green', 'Then we swept it up again, so we could jump once more.'],
  ]],
  'trip-woodland-pine-breath': ['Three big breaths', [
    ['🌲', 'pine', 'The pines smell like a fresh, green morning.'],
    ['🌬️', 'breeze', 'I took three big breaths of it. In… and out… and ahh.'],
    ['✨', 'sparkles', 'The spores floated up as if they were breathing too.'],
  ]],
  'trip-woodland-squirrel-hide': ['Hide-and-seek', [
    ['🐿️', 'squirrel', 'A squirrel and I played hide-and-seek in the pines.'],
    ['🌰', 'acorn', 'She hid behind an acorn. Her tail gave her away.'],
    ['🌲', 'pine', 'I hid behind a pine. My leaves gave me away. A tie.'],
  ]],
  'trip-woodland-berry-picking': ['Berry picking', [
    ['🫐', 'berries', 'The blueberry bushes in the woods are full right now.'],
    ['🧺', 'basket', 'Some went in my basket, some went in me. Mostly me.'],
    ['🦌', 'deer', 'A deer shared the low branches with me. Very gentle.'],
  ]],
  'trip-woodland-moss-pillow': ['The moss pillow', [
    ['🌿', 'leafy-sprig', 'Deep in the woods, there’s moss as soft as a pillow.'],
    ['😴', 'pillow', 'I rested my head on it and listened to the pines creak.'],
    ['🦔', 'hedgehog', 'A hedgehog tucked in beside me. A rest is nicer shared.'],
  ]],
  'trip-woodland-owl-question': ['The owl’s question', [
    ['🦉', 'owl', 'An owl looked down at me and asked, “Who?”'],
    ['🌱', 'sprout-soil', 'I said, “{name}! I live on the floating island.”'],
    ['💚', 'heart-green', 'The owl nodded. I think that was the right answer.'],
  ]],
  'trip-woodland-tall-pine': ['The tallest pine', [
    ['🌲', 'pine', 'I climbed the tallest pine, one branch at a time.'],
    ['🏝️', 'sunny-meadow', 'From the top, I could see the whole island, tiny and green.'],
    ['💛', 'heart-gold', 'Climbing down took longer. A lovely stretch, top to toe.'],
  ]],

  /* ------------------------------------------------------ Honey bloom garden */
  'trip-blossom-petal-boat': ['The petal boat', [
    ['🌸', 'petal', 'I sailed a petal boat down a stream of golden light.'],
    ['🐝', 'bee', 'A bee was my first mate. Very bossy. Very good at it.'],
    ['🌼', 'flower-daisy', 'We docked at a giant daisy and had tea in a flower bud.'],
  ]],
  'trip-blossom-tulip-nap': ['A nap in a tulip', [
    ['🌷', 'tulip', 'I climbed into a tulip for a little nap.'],
    ['☀️', 'pillow', 'The petals closed around me like a warm blanket.'],
    ['😊', 'sun', 'I woke up smelling like sunshine. {name} still does, a bit.'],
  ]],
  'trip-blossom-hummingbird': ['The hummingbird race', [
    ['🐦', 'bird', 'A hummingbird asked me to race her around the blooms.'],
    ['💨', 'twirl', 'She did twelve laps. I did one. We both had a great time.'],
    ['🌺', 'flower-pink', 'She says {name} has excellent form. I agree completely.'],
  ]],
  'trip-blossom-honey-tea': ['Honey tea', [
    ['🍯', 'honey', 'The bees invited me to honey tea under the biggest bloom.'],
    ['🫖', 'teapot', 'I poured. Only a little spilled. Bees love sticky things.'],
    ['💛', 'little-crown', 'They called me {name} the Golden. It’s the honey, mostly.'],
  ]],
  'trip-blossom-pollen': ['The golden sneeze', [
    ['🌼', 'flower-sun', 'I sniffed the biggest flower in the whole garden.'],
    ['🤧', 'pollen', 'Achoo! A cloud of golden pollen went everywhere.'],
    ['✨', 'sparkles', 'Now everything sparkles a little. The flowers love it.'],
  ]],
  'trip-blossom-golden-hour': ['Golden hour', [
    ['🌅', 'sunrise', 'At golden hour, the whole garden glows like warm honey.'],
    ['🍃', 'leaves', 'I sat on a leaf and watched the petals drift down.'],
    ['💭', 'heart', 'I thought about you and all our tiny steps. So warm.'],
  ]],
  'trip-blossom-petal-snow': ['Petal snow', [
    ['🌸', 'petal', 'A breeze shook the big blooms, and petals fell like snow.'],
    ['😊', 'twirl', 'I spun around and around and caught three on my nose.'],
    ['💛', 'heart-gold', 'They smelled of honey. I saved one to show you.'],
  ]],
  'trip-blossom-butterfly-landing': ['The butterfly landing', [
    ['🦋', 'butterfly', 'A butterfly landed on my leaf and stayed right there.'],
    ['🌺', 'flower-pink', 'Then another, and another. I stood as still as a bloom.'],
    ['😊', 'sparkles', 'For a minute, I was the prettiest flower in the garden.'],
  ]],
  'trip-blossom-tall-stalk': ['Up the tall stalk', [
    ['🌼', 'flower-daisy', 'I climbed a bloom stalk as tall as a tree. Big stretch.'],
    ['🏝️', 'honey-bloom-garden', 'From the top, I could see the little flower islets.'],
    ['🐝', 'bee', 'A bee gave me a lift down. Much quicker. Very buzzy.'],
  ]],
  'trip-blossom-queen-bee': ['A crown for the queen bee', [
    ['🐝', 'bee', 'It was the queen bee’s birthday, so I made her a gift.'],
    ['🌼', 'daisy-crown', 'A crown of tiny lawn flowers, just her size.'],
    ['💛', 'hearts', 'She wore it all afternoon and hummed her happiest hum.'],
  ]],
  'trip-blossom-nectar-sip': ['A sip from each bloom', [
    ['🌸', 'flower-pink', 'Each giant bloom holds a drop of sweet morning dew.'],
    ['💧', 'dew', 'I took a tiny sip from every color. Pink was the coolest.'],
    ['💛', 'heart-gold', 'A drink of water makes everything glow a little more.'],
  ]],
  'trip-blossom-lilac-swing': ['The lilac swing', [
    ['💜', 'flower-lilac', 'A lilac bloom hangs low on a long, bendy stalk.'],
    ['🌈', 'swing', 'I sat in it and swung back and forth, back and forth.'],
    ['🐝', 'bee', 'The bees took turns pushing. Then everyone wanted a go.'],
  ]],
  'trip-blossom-bee-dance': ['The bee dance map', [
    ['🐝', 'bee', 'Bees tell each other where the flowers are by dancing.'],
    ['🗺️', 'map', 'One danced me a map to the sweetest bloom in the garden.'],
    ['🌻', 'flower-sun', 'I followed it, wiggling the whole way. It was perfect.'],
  ]],
  'trip-blossom-sky-bloom': ['The sky-blue bloom', [
    ['💙', 'flower-cookie', 'One giant bloom is as blue as the sky and soft as a cushion.'],
    ['☁️', 'cloud', 'I lay in it and looked up. I couldn’t tell where it ended.'],
    ['😴', 'pillow', 'Half sky, half flower, all soft. I rested a long while.'],
  ]],

  /* --------------------------------------------------------- Starlight grove */
  'trip-starbloom-wish-crystal': ['The wishing crystal', [
    ['🔮', 'gem-violet', 'I found a crystal that hums whenever you make a wish.'],
    ['⭐', 'star', 'I wished for your day to be gentle. It hummed extra loud.'],
    ['💫', 'sparkles', 'I think that means yes. Crystals are hard to read.'],
  ]],
  'trip-starbloom-comet-net': ['Comet catching', [
    ['☄️', 'shooting-star', 'I tried to catch a shooting star with a tiny net.'],
    ['🌌', 'sparkles', 'It zoomed right past, but it left a sparkly trail.'],
    ['✨', 'leaves', 'I caught some of the sparkle. It’s in my leaves now.'],
  ]],
  'trip-starbloom-dot-to-dot': ['Dot to dot', [
    ['🌟', 'star-white', 'I joined up the stars with my leaf, like dot-to-dot.'],
    ['🫖', 'teacup', 'I made a new constellation: a sprout holding a teacup.'],
    ['🔭', 'telescope', 'It’s called {name}’s Tea Time. Look up, you might see it.'],
  ]],
  'trip-starbloom-aurora-slide': ['The aurora slide', [
    ['🌈', 'rainbow', 'The aurora dipped down low tonight, like a soft slide.'],
    ['🌠', 'shooting-star', 'I slid all the way down, then climbed up to go again.'],
    ['💚', 'heart-green', 'Eleven times! My leaves are still a little bit wavy.'],
  ]],
  'trip-starbloom-telescope': ['A wave from a star', [
    ['🔭', 'telescope', 'I peeked through a crystal telescope at a small, far star.'],
    ['⭐', 'star', 'Something on the star waved back. So I waved bigger.'],
    ['👋', 'envelope-heart', 'I think we’re pen pals now. It writes very slowly.'],
  ]],
  'trip-starbloom-star-chimes': ['Star chimes', [
    ['🎐', 'bell', 'The crystals in the grove ring like chimes in the breeze.'],
    ['🎶', 'notes', 'I tapped out a tune. A sleepy owl hummed along.'],
    ['🌙', 'moon', 'I named it after you. It goes: ting, ting, tiny step.'],
  ]],
  'trip-starbloom-floating-star': ['A star that drifted low', [
    ['⭐', 'star', 'One of the floating gold stars drifted down to my height.'],
    ['🎈', 'balloon', 'I gave it a gentle boost, like a balloon, back up high.'],
    ['✨', 'sparkles', 'It twinkled twice. I’m fairly sure that means thanks.'],
  ]],
  'trip-starbloom-crystal-whisper': ['The whispering crystal', [
    ['💎', 'starbloom-crystals', 'I whispered a secret to the grand crystal cluster.'],
    ['💜', 'gem-violet', 'It glowed pink, then blue, then aqua. It keeps secrets well.'],
    ['🤫', 'heart', 'I won’t tell you the secret. Okay, it was: I like you.'],
  ]],
  'trip-starbloom-star-breath': ['Breathing with the stars', [
    ['🌟', 'star-white', 'The stars here twinkle slowly, as if they’re breathing.'],
    ['🌬️', 'breeze', 'So I breathed with them. In… twinkle. Out… twinkle.'],
    ['💙', 'gem-blue', 'After ten twinkles, I felt calm and sparkly inside.'],
  ]],
  'trip-starbloom-planet-hop': ['Moon hopscotch', [
    ['🌙', 'moon', 'Tiny moons floated in a line, like stepping stones.'],
    ['🌠', 'shooting-star', 'I hopped from one to the next. One, two, three, hop!'],
    ['🌙', 'moon', 'I landed back on the grass. Soft, like a cushion.'],
  ]],
  'trip-starbloom-aurora-scarf': ['The aurora scarf', [
    ['🌈', 'rainbow', 'The aurora rippled low across the sky like a long scarf.'],
    ['🧣', 'scarf', 'I pretended to wrap it around me. Warm and shimmery.'],
    ['💚', 'heart-green', 'It’s green, pink and a bit of blue. My favorite scarf.'],
  ]],
  'trip-starbloom-star-motes': ['Catching star motes', [
    ['✨', 'sparkles', 'Little star motes rise from the grass here, like bubbles.'],
    ['🫙', 'jar', 'I caught one in a jar, said hello, then let it float up.'],
    ['🌌', 'starlight-grove', 'It joined the others in the sky. I think it waved.'],
  ]],
  'trip-starbloom-owl-astronomer': ['The owl astronomer', [
    ['🦉', 'owl', 'An owl showed me her favorite stars through her telescope.'],
    ['🔭', 'telescope', 'One star looks just like a teacup. Another like a sprout.'],
    ['🌟', 'star-white', 'She says she’ll name the sprout one after {name}.'],
  ]],
  'trip-starbloom-sleepy-star': ['The sleepy little star', [
    ['⭐', 'star', 'A tiny star was yawning, so I tucked it into a cloud.'],
    ['☁️', 'cloud', 'It snuggled right in and dimmed to a soft glow.'],
    ['😴', 'pillow', 'Even stars need a rest. Then they shine all the brighter.'],
  ]],

  /* -------------------------------------------------------------- Prism isle */
  'trip-prism-rainbow-walk': ['The rainbow walk', [
    ['🌈', 'rainbow', 'I walked along the rainbow, one color at a time.'],
    ['💜', 'berries', 'Purple tasted like grapes. Orange felt like a hug.'],
    ['💚', 'heart-green', 'Green was my favorite, of course. It matches {name}.'],
  ]],
  'trip-prism-gem-catch': ['Catch with the gems', [
    ['💎', 'gem-cyan', 'The floating gems were playing catch with the sunlight.'],
    ['✨', 'sparkles', 'They let me join. I caught a beam and tossed it back.'],
    ['🌈', 'rainbow', 'Tiny rainbows landed everywhere. Even on my nose.'],
  ]],
  'trip-prism-pale-diamond': ['The pale diamond', [
    ['💠', 'gem-pale', 'I visited the pale diamond that floats above the isle.'],
    ['🪞', 'mirror', 'Inside it, I saw a hundred tiny {name}s, all waving.'],
    ['👋', 'star-white', 'I waved back at every single one. It took a while.'],
  ]],
  'trip-prism-mirror-lake': ['The mirror lake', [
    ['🏞️', 'rainbow', 'The lake here reflects everything in rainbow colors.'],
    ['🌱', 'sprout-soil', 'I saw myself as a pink sprout, a blue one, a gold one.'],
    ['😊', 'star', 'I liked them all. The gold one winked at me.'],
  ]],
  'trip-prism-light-jar': ['A jar of light', [
    ['✨', 'jar', 'I filled a little jar with rainbow light to keep.'],
    ['🌈', 'rainbow', 'When I open it, the room fills with colors. Like magic!'],
    ['☀️', 'sun', 'I’ll save some for a grey day. Sharing is the best part.'],
  ]],
  'trip-prism-gem-song': ['The gem song', [
    ['🎵', 'notes', 'Every gem on the isle hums its own little note.'],
    ['💎', 'gem-blue', 'I hopped from gem to gem and played a whole song.'],
    ['💝', 'heart', 'It’s called “Thank You for Every Tiny Step.” Long title.'],
  ]],
  'trip-prism-gem-fruit': ['Polishing the gem fruit', [
    ['💎', 'gem-teal', 'The teal glitter trees here grow little gem fruit.'],
    ['🍃', 'leaves', 'I polished every one I could reach with my leaf.'],
    ['🌟', 'star', 'Now the whole tree twinkles. It looks very pleased.'],
  ]],
  'trip-prism-drifting-gem': ['A gem came to visit', [
    ['💠', 'gem-blue', 'The gems on the far side usually drift a long way out.'],
    ['👀', 'peek', 'But one floated over today, just to peek at me.'],
    ['💜', 'gem-violet', 'We bobbed together a while. It hummed. I hummed back.'],
  ]],
  'trip-prism-sparkle-breath': ['Sparkly breaths', [
    ['🌸', 'flower-pink', 'The air on Prism isle smells faintly of rosewater.'],
    ['🌬️', 'breeze', 'I breathed the pink air in slowly, and out slowly.'],
    ['✨', 'sparkles', 'My breath came out in tiny rainbows. Probably. It felt like it.'],
  ]],
  'trip-prism-rainbow-puddle': ['The rainbow puddle', [
    ['🌦️', 'rain-cloud', 'After a sun shower, a puddle formed under the arch.'],
    ['🌈', 'rainbow', 'It held the whole rainbow, folded up small.'],
    ['🐸', 'frog', 'A frog and I jumped in at once. A splash of every color!'],
  ]],
  'trip-prism-amber-warmth': ['The warm amber gem', [
    ['🟠', 'gem-amber', 'One amber gem stays warm all day, like a sunbeam.'],
    ['😴', 'pillow', 'I curled up next to it for a warm little rest.'],
    ['🌤️', 'sun', 'When I woke, I felt toasty all the way to my leaves.'],
  ]],
  'trip-prism-diamond-light': ['The diamond’s morning light', [
    ['🌅', 'sunrise', 'At sunrise, the light shines through the pale diamond.'],
    ['💎', 'gem-pale', 'It paints rainbow stripes all across the mint lawn.'],
    ['🦋', 'butterfly', 'The butterflies sat in their favorite colors. So did I.'],
  ]],
  'trip-prism-glitter-shower': ['Glitter shower', [
    ['🌳', 'round-tree', 'When the breeze blows, the glitter trees shake softly.'],
    ['✨', 'sparkles', 'Glitter drifted down on me like the gentlest snow.'],
    ['💖', 'hearts', 'Now I sparkle a little when I twirl. Just a little.'],
  ]],
  'trip-prism-mint-hill': ['The mint hill', [
    ['🌿', 'leafy-sprig', 'The grass here is mint green, and it smells minty too.'],
    ['😄', 'twirl', 'I rolled down the hill twice. Then a third time, slower.'],
    ['💚', 'heart-green', 'A good wiggle wakes everything up. Even my leaves.'],
  ]],

  /* -------------------------------------------------- Winter (any place, winter only) */
  'trip-winter-first-snowflake': ['The first snowflake', [
    ['❄️', 'snowflake', 'I caught the very first snowflake of winter on my leaf.'],
    ['👀', 'peek', 'It had six points and a sparkle in the middle. Tiny art.'],
    ['💧', 'dew', 'Then it turned into a dewdrop. Still sparkly, just wetter.'],
  ]],
  'trip-winter-snowman-scarf': ['A scarf for the snowman', [
    ['⛄', 'snowman', 'Our snowman looked a little chilly around the neck.'],
    ['🧣', 'scarf', 'So I tied my stripy scarf on him. A double knot.'],
    ['😊', 'heart', 'He looks very dashing now. I think he’s smiling more.'],
  ]],
  'trip-winter-cloud-breath': ['Little clouds', [
    ['🌬️', 'breeze', 'On cold mornings, my breath makes tiny clouds.'],
    ['🐑', 'sheep', 'I breathed out slowly and made a small cloud sheep.'],
    ['☁️', 'cloud', 'Then a whole flock. Slow breaths make the fluffiest ones.'],
  ]],
  'trip-winter-sled': ['The little sled', [
    ['🛷', 'sled', 'I found a little sled at the top of a snowy slope.'],
    ['❄️', 'snowflake', 'Whoosh! Down I went, then trudged back up for another go.'],
    ['🧤', 'mitten', 'Eight goes later, my mittens were full of snow. Worth it.'],
  ]],
  'trip-winter-icicle-music': ['Icicle music', [
    ['🧊', 'icicle', 'Icicles hung from a branch, all different lengths.'],
    ['🎶', 'notes', 'I tapped each one gently. Ting, tang, tong, tink.'],
    ['🦉', 'owl', 'An owl asked for a winter song, so I played her one.'],
  ]],
  'trip-winter-snow-angel': ['Snow angels', [
    ['❄️', 'snowflake', 'I lay in the fresh snow and swished my leaves back and forth.'],
    ['✨', 'sparkles', 'When I got up, there was a snow angel with leaf wings.'],
    ['💚', 'heart-green', 'It looked just like {name}, only flatter and sparklier.'],
  ]],
  'trip-winter-footprints': ['Footprints in the snow', [
    ['👣', 'footprints', 'I found a line of tiny footprints in the new snow.'],
    ['🐿️', 'squirrel', 'They led to a squirrel, digging up a nut she’d saved.'],
    ['🌰', 'acorn', 'She shared it with me. Then we made footprints together.'],
  ]],
  'trip-winter-cocoa': ['Cocoa with a bunny', [
    ['🐰', 'bunny', 'A bunny with frosty whiskers asked if I’d like some cocoa.'],
    ['☕', 'mug', 'We sipped it slowly, all warm and quiet, by the lantern.'],
    ['😴', 'pillow', 'Then we had a slow rest. Winter is very good at those.'],
  ]],

  /* ------------------------------------------------------------------ Dreams */
  'dream-cloud-bed': ['The cloud bed', [
    ['☁️', 'cloud', 'I dreamed I slept on a cloud drifting over the sea.'],
    ['🐋', 'whale', 'A whale sang me a lullaby. It was very, very low.'],
    ['🎶', 'notes', 'I woke up humming it. It goes: mmmmmmm.'],
  ]],
  'dream-tall-tree': ['Tall as a tree', [
    ['🌳', 'round-tree', 'I dreamed {name} was as tall as the tallest tree.'],
    ['🐦', 'bird', 'Birds built a nest in my leaves. They were very polite.'],
    ['🌱', 'sprout-soil', 'Then I woke up tiny again. Tiny is cozier, I think.'],
  ]],
  'dream-moon-bakery': ['The moon bakery', [
    ['🌙', 'moon', 'In my dream, the moon ran a little bakery.'],
    ['🥐', 'croissant', 'It baked croissants shaped like crescents, of course.'],
    ['☀️', 'sun', 'I saved you one. It turned into a sunbeam when I woke.'],
  ]],
  'dream-leaf-wings': ['Leaf wings', [
    ['🍃', 'leaves', 'I dreamed I could fly by flapping my two little leaves.'],
    ['🏔️', 'mountain', 'I flew over mountains, lakes and a field of sleepy cows.'],
    ['🛏️', 'pillow', 'Then I landed right back in bed. Perfect landing.'],
  ]],
  'dream-sea-sprout': ['The sea sprout', [
    ['🌊', 'bubbles', 'I dreamed I was a little seaweed sprout under the sea.'],
    ['🐠', 'fish', 'Tiny fish swam through my leaves. It tickled!'],
    ['🐚', 'shell', 'A shell told me a secret: you’re doing great.'],
  ]],
  'dream-snow-globe': ['The snow globe', [
    ['❄️', 'snowflake', 'I dreamed our whole island was inside a snow globe.'],
    ['✨', 'sparkles', 'Someone gave it a gentle shake, and it snowed glitter.'],
    ['⛄', 'snowman', 'I built a tiny snow sprout. It looked just like {name}.'],
  ]],
  'dream-star-count': ['Counting stars', [
    ['⭐', 'star', 'I dreamed I was counting stars to fall asleep.'],
    ['🌟', 'star-white', 'The stars started counting me back. We tied at one.'],
    ['💤', 'pillow', 'Then we all dozed off together. A sky-wide nap.'],
  ]],
  'dream-pillow-train': ['The pillow train', [
    ['🚂', 'train', 'I rode a little train made of pillows through the night.'],
    ['🌌', 'map', 'Every stop was a different dream. I waved at each one.'],
    ['🌅', 'sunrise', 'The last stop was my own bed. Good morning, by the way!'],
  ]],
  'dream-teapot': ['Tea with a teapot', [
    ['🫖', 'teapot', 'I dreamed I had tea with a teapot. It poured itself.'],
    ['🍰', 'cupcake', 'We chatted about clouds and cake and nothing at all.'],
    ['💌', 'envelope-heart', 'It asked {name} to say good morning to you. Good morning!'],
  ]],
  'dream-frog-band': ['The frog band', [
    ['🎺', 'trumpet', 'I dreamed I played trumpet in a band of sleepy frogs.'],
    ['🐸', 'frog', 'We knew one song: “Ribbit, Then Nap.” A classic.'],
    ['😴', 'pillow', 'The crowd loved it, then napped too. Huge success.'],
  ]],
  'dream-moon-swing': ['The moon swing', [
    ['🌙', 'moon', 'I dreamed the moon hung down low, like a swing.'],
    ['🌠', 'swing', 'I swung on it across the whole sky, slow and high.'],
    ['⭐', 'star', 'The stars pushed me gently. I waved to you on the way past.'],
  ]],
  'dream-balloon-ride': ['The balloon ride', [
    ['🎈', 'balloon', 'I dreamed I held a balloon and floated up and up.'],
    ['☁️', 'cloud', 'I said hello to a cloud. It said hello back, in a puff.'],
    ['🛏️', 'pillow', 'Then I drifted down and landed softly in bed. Hi again.'],
  ]],
  'dream-turtle-island': ['The turtle island', [
    ['🐢', 'turtle', 'I dreamed our island sat on the back of a giant turtle.'],
    ['🌊', 'bubbles', 'She swam us slowly through a warm, bubbly sea.'],
    ['😊', 'heart', 'She said we were the comfiest island she’s ever carried.'],
  ]],
  'dream-star-cookies': ['Star cookies', [
    ['⭐', 'star-white', 'I dreamed I baked cookies with real stars for sprinkles.'],
    ['🍪', 'cupcake', 'They twinkled on the plate and tasted like vanilla light.'],
    ['🌙', 'moon', 'The moon ate three. I saved one for you. It’s glowing.'],
  ]],
  'dream-yawning-garden': ['The yawning garden', [
    ['🌱', 'sprout-soil', 'I dreamed that every time I yawned, a flower bloomed.'],
    ['🌷', 'tulip', 'I yawned all night. The garden got very, very full.'],
    ['💐', 'heart', 'I picked you the sleepiest bunch. They smell like naps.'],
  ]],
  'dream-bubble-boat': ['The bubble boat', [
    ['🫧', 'bubbles', 'I dreamed I sailed off inside a giant soap bubble.'],
    ['⛵', 'boat', 'It bobbed down a river of warm milk, gentle as a cradle.'],
    ['🐟', 'fish', 'Fish waved their fins as I floated past. So polite.'],
  ]],
  'dream-kite-flight': ['The kite that flew me', [
    ['🪁', 'kite', 'I dreamed I held on to a kite, and it flew me instead.'],
    ['🏔️', 'mountain', 'We drifted over hills and over sleepy little towns.'],
    ['🌅', 'sunrise', 'It set me down just in time to wake up. Very thoughtful.'],
  ]],
  'dream-upside-down': ['The upside-down day', [
    ['🙃', 'twirl', 'I dreamed everything was upside down. Even me.'],
    ['☁️', 'cloud', 'I walked on the clouds, and the grass was the sky.'],
    ['🌼', 'flower-daisy', 'The flowers hung down to say hi. Then I flipped back.'],
  ]],
  'dream-firefly-dance': ['Dancing with fireflies', [
    ['✨', 'firefly', 'I dreamed the fireflies held a dance in the meadow.'],
    ['💃', 'twirl', 'I twirled with them until I glowed a little too.'],
    ['🌙', 'moon', 'At the end we all bowed, and the moon clapped softly.'],
  ]],
  'dream-reading-book': ['The book that read to me', [
    ['📖', 'book', 'I dreamed of a book that read itself aloud, very softly.'],
    ['🦉', 'owl', 'It told a story about an owl who loved bedtime.'],
    ['😴', 'pillow', 'I fell asleep inside my dream. Double sleepy.'],
  ]],
};

const cache = new Map<string, ExpeditionStory>();

/** A story with its words, or null for an id that has none (a newer version's story, say). */
export function withText(meta: StoryMeta): ExpeditionStory | null {
  const hit = cache.get(meta.id);
  if (hit) return hit;
  const words = STORY_TEXT[meta.id];
  if (!words) return null;
  const [title, panels] = words;
  const story: ExpeditionStory = {
    ...meta,
    title,
    panels: panels.map(([emoji, sticker, text]): StoryPanel => ({ emoji, sticker, text })) as unknown as ExpeditionStory['panels'],
  };
  cache.set(meta.id, story);
  return story;
}
