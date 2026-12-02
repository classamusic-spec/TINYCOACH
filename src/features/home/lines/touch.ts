/**
 * Mallow's lines when someone plays with it by touch (touch scope): about one gesture in three brings one (rules/touch.ts
 * `LINE_CHANCE`), spoken through the usual `say()` once no other line is showing (game/services/touch.ts waits, the
 * way the visitors' `sayWhenFree` does). Short, warm, literal; never about how often someone plays. The sleepy ones are
 * mumbled while it keeps sleeping (only a plain tap wakes it).
 */
import type { TouchLineKey } from '@/game/rules/touch';

export const TOUCH_LINES: Readonly<Record<TouchLineKey, readonly string[]>> = {
  spin: ['Wheee! Round and round!', 'I can spin like a top!', 'Spinning is fun. Again?', 'Look at my leaves fly!'],
  dizzy: ['Whoa… the island is spinning.', 'I see little stars!', 'So dizzy… hehe.', 'Everything is going round and round.'],
  jump: ['Up I go!', 'That was a big jump!', 'I almost touched a cloud!', 'Hop! I like jumping.'],
  squish: ['Squish! I’m a pancake now.', 'Pop! I’m back to my shape.', 'Squashy! Boing!', 'All flat… and back again!'],
  giggle: ['Hehe! That tickles!', 'Tickles! Hehehe.', 'Hee hee hee!', 'My leaves are ticklish!'],
  hug: ['A big hug. Thank you.', 'Warm and cozy.', 'I like hugs.', 'Hugs make my leaves happy.'],
  boop: ['Boop! You found my nose.', 'Boop! Hehe.', 'Oh! A boop!', 'Boop! That was my nose.'],
  content: ['Mmm… that’s nice.', 'Hmm hmm hmm…', 'So calm. Thank you.', 'I like this a lot.'],
  boing: ['Boing-oing-oing!', 'Stretchy! And back again.', 'I bounced right back!', 'Boing! That was springy.'],
  sleepy: ['Mmm… five more minutes…', 'Zzz… still sleepy…', 'Mm? …just a little longer…', 'Sleepy… zzz…'],
};
