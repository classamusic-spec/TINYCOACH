/**
 * The words of the seasons' postcards (arc batch): nine cards a season, in Mallow's voice (docs/design/VOICE.md, Mallow's
 * words on a card: 80 characters at most). Their own chunk: rules/postcards.ts keeps only the ids (SEASONAL_CARD_IDS,
 * in the first load with the deck); this module is fetched at idle soon after start and registered there
 * (services/seasonalPostcards.ts). Checked by tests/unit/voice-lint.test.ts and tests/unit/arc-postcards.test.ts.
 */
import type { Postcard } from './postcards';

export const SEASONAL_POSTCARDS: readonly Postcard[] = [
  { id: 'pc-spring-tulips', set: 'spring', title: 'First tulips', emoji: '🌷', stamp: 'tulip', text: 'Three tulips came up by the path. One is still closed.', tint: '#FBE0E6' },
  { id: 'pc-spring-petals', set: 'spring', title: 'Petal rain', emoji: '🌸', stamp: 'petal', text: 'The blossom tree let go of some petals. I caught two.', tint: '#FCE4EE' },
  { id: 'pc-spring-dandelion', set: 'spring', title: 'A dandelion clock', emoji: '🌬️', stamp: 'dandelion', text: 'I blew on a dandelion. Eleven seeds flew off. I watched all eleven.', tint: '#FFF6D6' },
  { id: 'pc-spring-nest', set: 'spring', title: 'A busy bird', emoji: '🐦', stamp: 'bird', text: 'A bird carried a long piece of grass past me. It is building something.', tint: '#E2F0F7' },
  { id: 'pc-spring-bee', set: 'spring', title: 'The first bee', emoji: '🐝', stamp: 'bee', text: 'The first bee of spring. It went to every flower once.', tint: '#FFF1C4' },
  { id: 'pc-spring-rain', set: 'spring', title: 'Spring rain', emoji: '🌧️', stamp: 'dew', text: 'It rained for ten minutes. Everything smells green now.', tint: '#DDF0F2' },
  { id: 'pc-spring-ladybug', set: 'spring', title: 'Up and down', emoji: '🐞', stamp: 'ladybug', text: 'A ladybug climbed to the top of a leaf. Then all the way back down.', tint: '#F9DEDA' },
  { id: 'pc-spring-daisies', set: 'spring', title: 'Daisy count', emoji: '🌼', stamp: 'flower-daisy', text: 'I counted the daisies on the lawn. Twenty-two.', tint: '#FFF4CF' },
  { id: 'pc-spring-clover', set: 'spring', title: 'New clover', emoji: '☘️', stamp: 'clover', text: 'The clover is back. I checked the leaves. Three on each, so far.', tint: '#E0F2D8' },
  { id: 'pc-summer-long-day', set: 'summer', title: 'The longest day', emoji: '☀️', stamp: 'sun', text: 'The sun stayed up for a very long time today. So did I.', tint: '#FFEBC2' },
  { id: 'pc-summer-fireflies', set: 'summer', title: 'Firefly night', emoji: '✨', stamp: 'firefly', text: 'The fireflies came out after sunset. I counted nine blinks.', tint: '#FFF3C8' },
  { id: 'pc-summer-strawberries', set: 'summer', title: 'Strawberry patch', emoji: '🍓', stamp: 'strawberry', text: 'Four strawberries. Two were red. I left the green ones to finish.', tint: '#FBDCDF' },
  { id: 'pc-summer-kite', set: 'summer', title: 'Kite weather', emoji: '🪁', stamp: 'kite', text: 'There was enough wind for a kite. The kite went up very high.', tint: '#DFEEFB' },
  { id: 'pc-summer-sunflower', set: 'summer', title: 'Taller than me', emoji: '🌻', stamp: 'flower-sun', text: 'A sunflower grew taller than me. I have to look up at it now.', tint: '#FFF0BC' },
  { id: 'pc-summer-pond', set: 'summer', title: 'The warm edge', emoji: '🐸', stamp: 'frog', text: 'The pond is warm at the edge. The frog sits in the warm part.', tint: '#DDF0DA' },
  { id: 'pc-summer-bubbles', set: 'summer', title: 'One bubble', emoji: '🫧', stamp: 'bubbles', text: 'I made one bubble. It floated over the cottage roof.', tint: '#DDEFF6' },
  { id: 'pc-summer-shade', set: 'summer', title: 'A patch of shade', emoji: '🌿', stamp: 'leaf-gold', text: 'I sat in the shade of a big leaf. The shade moved, so I moved.', tint: '#E8F1CB' },
  { id: 'pc-summer-shell', set: 'summer', title: 'A warm shell', emoji: '🐚', stamp: 'shell', text: 'I found a shell on the bank. It was warm from the sun.', tint: '#F8E6DD' },
  { id: 'pc-autumn-leaves', set: 'autumn', title: 'Leaf pile', emoji: '🍂', stamp: 'leaf-autumn', text: 'I made a pile of leaves. Then I sat in it. It crunched.', tint: '#F9DFC4' },
  { id: 'pc-autumn-acorns', set: 'autumn', title: 'Six acorns', emoji: '🌰', stamp: 'acorn', text: 'Six acorns under the big tree. I left five for someone else.', tint: '#F1E2CD' },
  { id: 'pc-autumn-mushrooms', set: 'autumn', title: 'Overnight', emoji: '🍄', stamp: 'mushroom', text: 'Three new mushrooms came up in the night. They stand in a line.', tint: '#F5DDD7' },
  { id: 'pc-autumn-gold', set: 'autumn', title: 'The first gold leaf', emoji: '🍁', stamp: 'leaf-gold', text: 'One leaf turned gold before the others. I noticed it first.', tint: '#FCEBC0' },
  { id: 'pc-autumn-owl', set: 'autumn', title: 'An early owl', emoji: '🦉', stamp: 'owl', text: 'It gets dark earlier now. The owl came out at teatime.', tint: '#E8E0D4' },
  { id: 'pc-autumn-berries', set: 'autumn', title: 'Red berries', emoji: '🫐', stamp: 'berries', text: 'The bush by the fence has red berries now. The birds know.', tint: '#F6DCE0' },
  { id: 'pc-autumn-wind', set: 'autumn', title: 'A windy day', emoji: '🌬️', stamp: 'cloud', text: 'The wind moved every cloud to the left. Then the leaves went too.', tint: '#E7EDF5' },
  { id: 'pc-autumn-moon', set: 'autumn', title: 'A big orange moon', emoji: '🌕', stamp: 'moon', text: 'The moon came up big and orange. It looked very close.', tint: '#FCE5CC' },
  { id: 'pc-autumn-pebbles', set: 'autumn', title: 'Cold pebbles', emoji: '🪨', stamp: 'pebble', text: 'The pebbles are cold in the mornings now. I sorted them anyway.', tint: '#E3E6EC' },
  { id: 'pc-winter-first-snow', set: 'winter', title: 'First snow', emoji: '❄️', stamp: 'star-white', text: 'The first snow. It landed on my leaves and stayed there.', tint: '#E6F0FA' },
  { id: 'pc-winter-frost', set: 'winter', title: 'Frost on the fence', emoji: '🧊', stamp: 'gem-pale', text: 'Frost on the fence this morning. Every post had some.', tint: '#E2EEF6' },
  { id: 'pc-winter-pond', set: 'winter', title: 'A frozen edge', emoji: '🧊', stamp: 'gem-cyan', text: 'The pond froze at the edges. The middle is still water.', tint: '#DCF0F4' },
  { id: 'pc-winter-long-night', set: 'winter', title: 'The long night', emoji: '🌙', stamp: 'moon', text: 'The longest night of the year. I slept in two pieces.', tint: '#E0E0F4' },
  { id: 'pc-winter-bell', set: 'winter', title: 'A bell in the wind', emoji: '🔔', stamp: 'bell', text: 'The wind rang the little bell. Three times, then it stopped.', tint: '#FBEBCB' },
  { id: 'pc-winter-holly', set: 'winter', title: 'Holly berries', emoji: '🫐', stamp: 'berries', text: 'Holly berries by the path. Red on white.', tint: '#F7DDE2' },
  { id: 'pc-winter-stars', set: 'winter', title: 'A clear cold sky', emoji: '⭐', stamp: 'star', text: 'A cold, clear night. I could see more stars than usual.', tint: '#E3E6F6' },
  { id: 'pc-winter-footprints', set: 'winter', title: 'Small footprints', emoji: '🐦', stamp: 'bird', text: 'Small footprints in the snow. A bird’s, I think. They go to the bench.', tint: '#E8EEF4' },
  { id: 'pc-winter-window', set: 'winter', title: 'A yellow window', emoji: '🏠', stamp: 'heart', text: 'The cottage window was yellow and warm. I stood near it.', tint: '#FCEAD0' },
];
