/**
 * Trips (retention batch): the lines of the new trip moments — when the bag is back (the packing card), the postcard
 * that rides along, the first trip's reminder offer, the mailbox and "Read later", a repeat story's one page, a
 * tuck-in while a trip is out, and the night-start hint.
 *
 * Warm, short, second person, typographic apostrophes; never guilt, loss, urgency or a countdown
 * (tests/unit/trips.test.ts checks every line). `name` is the companion's name.
 */
import type { WorldId } from '@/game/rules/expeditionStories';
import type { ReturnBand } from '@/game/services/expeditions';

/** A repeat story's one page ends on its world, as it is now. */
const STILL: Readonly<Record<WorldId | 'dream', string>> = {
  'env-meadow': 'The meadow’s still sunny.',
  'env-moonlight': 'The garden’s still glowing.',
  'env-greenhouse': 'The greenhouse is still cozy.',
  'env-woodland': 'The woods are still magical.',
  'env-blossom': 'The blooms are still sweet.',
  'env-starbloom': 'The grove’s still twinkling.',
  'env-prism': 'The isle’s still shimmering.',
  dream: 'Still just as dreamy.',
};

const BACK: Readonly<Record<ReturnBand, string>> = {
  lunch: 'Back by lunchtime with a story for you.',
  afternoon: 'Back this afternoon with a story for you.',
  evening: 'Back this evening with a story for you.',
  morning: 'Back by morning with a story for you.',
};

export const TRIP_COPY = {
  // The packing card (the day's first step). Its title stays EXPEDITION_COPY.packTitle.
  packStepKicker: 'Your first tiny step today',
  packReturn: (band: ReturnBand) => BACK[band],
  // The postcard that rides along (a later step filled the Sunbeam while today's bag is packed or away).
  rideKicker: 'Today’s Sunbeam is full!',
  rideTitle: 'A postcard rides along',
  rideBody: (name: string) => `${name} tucked it in the little bag. It comes home with the story.`,
  rideButton: 'Lovely',
  // The first trip's reminder offer (no "Not now": closing the card skips it).
  offer: (name: string, morning: boolean) => `Want a hello from ${name} tomorrow${morning ? ' morning' : ''}?`,
  offerButton: 'Yes, please',
  // The mailbox: a story waiting on Home.
  mailbox: (name: string, n: number) =>
    n > 1 ? `${name}’s home — there are ${n} stories in the mailbox.` : `${name}’s home — there’s a story in the mailbox.`,
  mailboxRead: 'Read it',
  readLater: 'Read later',
  // A story told before: one short page made from its title and world.
  repeatLine: (title: string, world: WorldId | 'dream') => `${title}, again! ${STILL[world]}`,
  // A tuck-in at night while a trip is packed or away (no dream starts: one at a time).
  tuckTripTitle: (name: string) => `Sweet dreams, ${name}`,
  tuckTripBody: 'The trip story will be ready in the morning.',
  // The night start: the last tip of the first-run tour, and Mallow's own line when the tour is skipped.
  nightTitle: 'It’s late',
  nightBody: (name: string) => `Tuck ${name} in, and there’ll be a dream to tell you in the morning.`,
  nightLine: 'It’s late — tuck me in and I’ll have a dream to tell you in the morning.',
  nightTuck: (name: string) => `Tuck ${name} in`,
  nightLater: 'Not tonight',
} as const;
