/**
 * Mallow's lines when someone plays with it by touch (touch scope): about one gesture in three brings one (rules/touch.ts
 * `LINE_CHANCE`), spoken through the usual `say()` once no other line is showing (game/services/touch.ts waits, the
 * way the visitors' `sayWhenFree` does). In Mallow's voice (docs/design/VOICE.md): what its body did, exactly, or the
 * part that felt it; never about how often someone plays, and no strings of sounds. The sleepy ones are mumbled while
 * it keeps sleeping (only a plain tap wakes it).
 */
import type { TouchLineKey } from '@/game/rules/touch';

export const TOUCH_LINES: Readonly<Record<TouchLineKey, readonly string[]>> = {
  spin: ['Round and round. Like a top.', 'I spun four times. I counted on the way.', 'My leaves stick out when I spin.', 'That was a good spin. Very round.'],
  dizzy: ['The island is still spinning. I think.', 'Dizzy. There are two snails now.', 'I see little stars. They are not real stars.', 'Everything is going round. Except the pond.'],
  jump: ['Up. I could see the mailbox from there.', 'That was a high one. Higher than the bench.', 'I almost touched a cloud. Almost.', 'Jump. My leaves landed after me.'],
  squish: ['Squished. I am flat now. Now I am not.', 'Flat. Then round again. I am good at round.', 'Squish. I popped back into shape.', 'I was very flat for a second.'],
  giggle: ['That tickles. It is the leaves.', 'My leaves are the ticklish part.', 'Tickles. I am trying not to wiggle. I am wiggling.', 'Ha. That tickles.'],
  hug: ['A hug. I like hugs.', 'Warm. I like this.', 'A long hug. I counted to ten.', 'Hugs make my leaves go still.'],
  boop: ['Boop. That was my nose.', 'You found my nose.', 'Boop. I have a nose. It is small.', 'Boop. Boop. That was two.'],
  content: ['Mm. That is nice.', 'Slow is good. I like slow.', 'Hmm hmm. I am humming.', 'That is the right speed.'],
  boing: ['Boing. I stretched out and back.', 'Stretchy. Then not stretchy.', 'I went long and then I went back.', 'Boing. That was springy.'],
  sleepy: ['Mm… still sleeping…', 'Zzz… still asleep…', 'Mm? …the pond… zzz…', 'Sleepy… a bit longer…'],
};
