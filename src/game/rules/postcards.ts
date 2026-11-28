/**
 * Sunbeam postcards — tiny keepsakes your companion "brings back" when the
 * day's Sunbeam fills. Deterministic sequence (no random rewards).
 */
export interface Postcard {
  id: string;
  title: string;
  emoji: string;
  text: string;
  tint: string;
}

export const POSTCARDS: readonly Postcard[] = [
  { id: 'pc-pebble', title: 'A shiny pebble', emoji: '🪨', text: 'Found by the pond. It looks like a tiny moon.', tint: '#DCE6F2' },
  { id: 'pc-feather', title: 'A blue feather', emoji: '🪶', text: 'A bird left it on the fence. Very fancy.', tint: '#D8ECF7' },
  { id: 'pc-acorn', title: 'Acorn hat', emoji: '🌰', text: 'It fits perfectly. Do not tell the squirrels.', tint: '#F3E3CF' },
  { id: 'pc-cloud', title: 'Cloud shaped like you', emoji: '☁️', text: 'It floated by and waved. Probably.', tint: '#EEF2FA' },
  { id: 'pc-snail', title: 'A slow friend', emoji: '🐌', text: 'We walked together for a while. No rush at all.', tint: '#EAF2DA' },
  { id: 'pc-clover', title: 'Four-leaf clover', emoji: '🍀', text: 'Counted the leaves three times. Still four!', tint: '#DDF0D5' },
  { id: 'pc-rainbow', title: 'Half a rainbow', emoji: '🌈', text: 'The other half is probably on its way.', tint: '#F6E6F2' },
  { id: 'pc-shell', title: 'A spiral shell', emoji: '🐚', text: 'If you listen closely it sounds like a nap.', tint: '#F7E7DF' },
  { id: 'pc-mushroom', title: 'Polite mushroom', emoji: '🍄', text: 'It said nothing, which felt very respectful.', tint: '#F6DCD8' },
  { id: 'pc-firefly', title: 'A firefly hello', emoji: '✨', text: 'It blinked twice. That means “good job” in firefly.', tint: '#FFF4CC' },
  { id: 'pc-leaf', title: 'The perfect leaf', emoji: '🍁', text: 'Crunchy level: maximum. Kept it for you.', tint: '#F9E1C8' },
  { id: 'pc-bee', title: 'A busy bee', emoji: '🐝', text: 'It was very busy. We waved anyway.', tint: '#FFF0BF' },
  { id: 'pc-dew', title: 'Morning dew', emoji: '💧', text: 'Each drop had a tiny sunrise inside.', tint: '#DDF0F8' },
  { id: 'pc-star', title: 'A wishing star', emoji: '🌟', text: 'I wished for your day to feel a little lighter.', tint: '#FFF2C7' },
  { id: 'pc-ladybug', title: 'Ladybug parade', emoji: '🐞', text: 'Seven spots. Seven tiny steps. Coincidence?', tint: '#F8D9D6' },
  { id: 'pc-moon', title: 'Moon puddle', emoji: '🌙', text: 'The moon took a bath in the pond tonight.', tint: '#E1E1F6' },
];
