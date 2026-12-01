/**
 * The companion's lines for the quiet milestones (moments scope): waking up in the morning, a visitor's first
 * arrival, a collection completed, an anniversary. Same rules as petLines.ts: warm, short, curious, never guilt,
 * never about time away or anything missed. Spoken through `say()` (ThoughtBubble), so they respect the bubble or
 * speech chip, sleep and cinematics. Loaded with the moments chunk, never in the first load.
 */
import type { CollectionKey } from '@/game/rules/moments';
import type { VisitorId } from '@/game/rules/visitors';

/** After waking up by itself in the morning (a stretch first). */
export const MORNING_LINES: readonly string[] = [
  'Good morning! I slept like a seed.',
  'Morning! What a cozy sleep.',
  'Good morning. The garden’s waking up too.',
  'Mmm, good morning! All stretched out now.',
  'Good morning! Ready whenever you are.',
];

/** A visitor's first arrival: the companion's line, and the toast's title. */
export const VISITOR_FIRST: Readonly<Record<VisitorId, { line: string; title: string }>> = {
  frog: { line: 'A frog hopped by! It likes your water days.', title: 'A frog came to visit' },
  owl: { line: 'An owl is perched nearby. It likes your focus time.', title: 'An owl came to visit' },
  hedgehog: { line: 'A hedgehog curled up for a nap. It loves a rest day.', title: 'A hedgehog came to visit' },
  songbird: { line: 'A songbird came to sing. It likes your check-ins.', title: 'A songbird came to visit' },
  bunny: { line: 'A bunny bounded by! It likes it when you move.', title: 'A bunny came to visit' },
  ladybug: { line: 'A ladybug landed on a daisy. It likes your tidy days.', title: 'A ladybug came to visit' },
  snail: { line: 'A snail came by. Slow days suit it just fine.', title: 'A snail came to visit' },
};

/** Now and then, when a visitor already met is around again (at most one a day, on some days). */
export const VISITOR_AGAIN: Readonly<Record<VisitorId, readonly string[]>> = {
  frog: ['The frog’s back on its lily pad.', 'Ribbit. The frog says hi.'],
  owl: ['The owl is keeping watch again.', 'Hoo! The owl’s here.'],
  hedgehog: ['The hedgehog is napping by the path.', 'Shh. The hedgehog is snoozing.'],
  songbird: ['The songbird is humming along.', 'Hear that? The songbird’s back.'],
  bunny: ['The bunny is bouncing around again.', 'Boing! The bunny’s here.'],
  ladybug: ['The ladybug is back on its daisy.', 'The ladybug came to say hi.'],
  snail: ['The snail is taking its time today. Me too.', 'The snail’s here. No rush at all.'],
};

/** A collection's moment: the companion's line (set names are filled in for `{set}`). */
export const COLLECTION_LINES: Readonly<Record<'set' | 'album' | 'shelf', string>> = {
  set: 'Every one of the {set}. I love this set!',
  album: 'Every postcard, from every corner of our world. Look at that!',
  shelf: 'The keepsake shelf is full. Every trip brought something home.',
};

/** The line for a collection moment (its lead collection). */
export function collectionLine(lead: CollectionKey, setLabel: string): string {
  if (lead === 'album' || lead === 'shelf') return COLLECTION_LINES[lead];
  return COLLECTION_LINES.set.replace('{set}', setLabel.toLowerCase());
}

/** An anniversary's card and line. `{pet}` is the companion's name. */
export const ANNIVERSARY_COPY: Readonly<Record<number, { title: string; body: string; line: string }>> = {
  50: {
    title: '50 days together',
    body: 'Fifty days since {pet} hatched. Thank you for every tiny step, and every rest too.',
    line: 'Fifty days of us! I’m so glad it’s you.',
  },
  100: {
    title: '100 days together',
    body: 'A hundred little days with {pet}. Look how much you’ve both grown.',
    line: 'A hundred days together. My leaves are all wiggly about it.',
  },
  200: {
    title: '200 days together',
    body: 'Two hundred days with {pet}. Thank you for coming back to the garden, again and again.',
    line: 'Two hundred days! Thank you for growing with me.',
  },
  365: {
    title: 'One year together',
    body: 'A whole year with {pet}: tiny steps, naps, postcards and sunshine. Thank you.',
    line: 'One whole year together. Thank you for growing with me.',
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
