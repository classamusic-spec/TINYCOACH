/**
 * The companion's lines for the quiet milestones (moments scope): waking up in the morning, a visitor's first
 * arrival, a collection completed, an anniversary. In Mallow's voice (docs/design/VOICE.md): literal, short, curious,
 * never guilt, never about time away or anything missed. Spoken through `say()` (ThoughtBubble), so they respect the
 * bubble or speech chip, sleep and cinematics. The toast titles and the anniversary cards are interface copy (third
 * person, literal). Loaded with the moments chunk, never in the first load.
 */
import type { CollectionKey } from '@/game/rules/moments';
import type { VisitorId } from '@/game/rules/visitors';

/** After waking up by itself in the morning (a stretch first). Every one says "morning". */
export const MORNING_LINES: readonly string[] = [
  'Good morning. I slept all the way through.',
  'Morning. My leaves are open again.',
  'Good morning. The dew is on everything.',
  'Good morning. I stretched. Both leaves.',
  'Morning. I dreamed about the pond. The same pond.',
];

/**
 * Day one, once, after a tiny step (moments/tomorrow.ts): Mallow's own small plan for tomorrow — trips are shown from
 * the 2nd day showed up. A plan, never a request (VOICE.md rule 5).
 */
export const TOMORROW_LINE = 'Tomorrow I might pack my bag and explore.';

/** A visitor's first arrival: the companion's line (which of your days brings it), and the toast's title. */
export const VISITOR_FIRST: Readonly<Record<VisitorId, { line: string; title: string }>> = {
  frog: { line: 'A frog! It sits by the pond on your water days.', title: 'A frog came by' },
  owl: { line: 'An owl is on the fence. It comes on focus days.', title: 'An owl came by' },
  hedgehog: { line: 'A hedgehog is asleep by the path. It likes rest days.', title: 'A hedgehog came by' },
  songbird: { line: 'A songbird is here. It comes when you check in.', title: 'A songbird came by' },
  bunny: { line: 'A bunny! It comes on days when you move around.', title: 'A bunny came by' },
  ladybug: { line: 'A ladybug is on a daisy. It likes tidy days.', title: 'A ladybug came by' },
  snail: { line: 'The snail came over. It lives next door, slowly.', title: 'A snail came by' },
};

/** Now and then, when a visitor already met is around again (at most one a day, on some days). */
export const VISITOR_AGAIN: Readonly<Record<VisitorId, readonly string[]>> = {
  frog: ['The frog is on the lily pad again.', 'The frog blinked at me. I blinked back.'],
  owl: ['The owl is on the fence again. It is very still.', 'The owl turned its head a long way round.'],
  hedgehog: ['The hedgehog is asleep by the path again.', 'The hedgehog is a round shape today. Asleep.'],
  songbird: ['The songbird is on the mailbox. Short songs.', 'The songbird is here. Same song as last time.'],
  bunny: ['The bunny is here. Its nose does not stop.', 'The bunny hopped past the bench. Twice.'],
  ladybug: ['The ladybug is on its daisy again.', 'The ladybug has seven spots. I counted again.'],
  snail: ['The snail is here. It is taking its time. Me too.', 'The snail is on the damp side of the stone.'],
};

/** A collection's moment: the companion's line (set names are filled in for `{set}`). */
export const COLLECTION_LINES: Readonly<Record<'set' | 'album' | 'shelf', string>> = {
  set: 'All of the {set}. I lined them up.',
  album: 'Every postcard is here now. I counted them twice.',
  shelf: 'The keepsake shelf is full. I dusted it.',
};

/** The line for a collection moment (its lead collection). */
export function collectionLine(lead: CollectionKey, setLabel: string): string {
  if (lead === 'album' || lead === 'shelf') return COLLECTION_LINES[lead];
  return COLLECTION_LINES.set.replace('{set}', setLabel.toLowerCase());
}

/** An anniversary's card and line. `{pet}` is the companion's name (filled once: one `{pet}` per body). */
export const ANNIVERSARY_COPY: Readonly<Record<number, { title: string; body: string; line: string }>> = {
  50: {
    title: '50 days together',
    body: 'Fifty days since {pet} hatched. Thank you for every tiny step, and every rest too.',
    line: 'Fifty days together. I ran out of leaves to count on.',
  },
  100: {
    title: '100 days together',
    body: 'A hundred days with {pet}: steps, rests, naps and postcards.',
    line: 'A hundred days together. Three digits now.',
  },
  200: {
    title: '200 days together',
    body: 'Two hundred days with {pet}. The island has grown a little with every one.',
    line: 'Two hundred days together. Still counting.',
  },
  365: {
    title: 'One year together',
    body: 'A whole year with {pet}: tiny steps, naps, postcards and sunshine. Thank you.',
    line: 'A whole year together. Four seasons. I saw them all.',
  },
};

/** Every line here, for the copy checks (tests/unit/moments.test.ts). */
export const ALL_MOMENT_LINES: readonly string[] = [
  ...MORNING_LINES,
  ...Object.values(VISITOR_FIRST).flatMap((v) => [v.line, v.title]),
  ...Object.values(VISITOR_AGAIN).flat(),
  ...Object.values(COLLECTION_LINES),
  ...Object.values(ANNIVERSARY_COPY).flatMap((a) => [a.title, a.body, a.line]),
];
