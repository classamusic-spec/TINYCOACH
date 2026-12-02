/**
 * Trips: the lines of the trip moments — when the bag is back (the packing card), the postcard in the bag, the first
 * trip's reminder offer, the mailbox and "Read later", a repeat story's one page, a tuck-in while a trip is out, and
 * the night-start hint.
 *
 * Explore (flavor pass): rewritten by docs/design/VOICE.md. Card copy is plain and literal, with a verb on every
 * button; Mallow's own lines (the repeat page, the night line) are first person, small and a little odd. Trips go to
 * a named place on the island (rules/tripPlaces.ts), which the mailbox names. Never guilt, loss, urgency, a countdown,
 * or "adventure"/"journey" framing (tests/unit/trips.test.ts and explore-places.test.ts check every line). `name` is
 * the companion's name. CoachMarks imports `TRIP_COPY` (the night keys): keep the export's name and keys.
 */
import type { ReturnBand } from '@/game/services/expeditions';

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
  // The postcard in the bag (a later step filled the Sunbeam while today's bag is packed or away).
  rideKicker: 'Today’s Sunbeam is full!',
  rideTitle: 'The postcard is in the bag',
  rideBody: (name: string) => `${name} put it in the little bag. It comes home with the story.`,
  rideButton: 'Close',
  // The first trip's reminder offer (no "Not now": closing the card skips it).
  offer: (name: string, morning: boolean) => `Want a hello from ${name} tomorrow${morning ? ' morning' : ''}?`,
  offerButton: 'Set it up',
  /**
   * The mailbox: a story waiting on Home. `from` is the oldest waiting trip's place ("the reeds"), null for a dream or
   * a trip saved before places existed; `dream` when the oldest is a dream.
   */
  mailbox: (name: string, n: number, from: string | null = null, dream = false) =>
    n > 1
      ? `${name} has ${n} stories in the mailbox${from ? `, the first from ${from}` : ''}.`
      : dream
        ? `${name} had a dream. It’s in the mailbox.`
        : from
          ? `${name} is back from ${from}. Its story is in the mailbox.`
          : `${name} is home. Its story is in the mailbox.`,
  mailboxRead: 'Read it',
  readLater: 'Read later',
  // A story told before: one short page, in Mallow's words.
  repeatLine: (title: string, kind: 'trip' | 'dream') =>
    kind === 'dream' ? `${title}: I dreamed it again. Same dream, same ending.` : `${title}: it happened again. I didn’t mind.`,
  // A tuck-in at night while a trip is packed or away (no dream starts: one at a time).
  tuckTripTitle: (name: string) => `Sleep well, ${name}`,
  tuckTripBody: 'The trip’s story will be ready in the morning.',
  // The night start: the last tip of the first-run tour, and Mallow's own line when the tour is skipped.
  nightTitle: 'It’s late',
  nightBody: (name: string) => `Tuck ${name} in, and there’ll be a dream to tell you in the morning.`,
  nightLine: 'It’s dark now. When I’m tucked in, I have dreams.',
  nightTuck: (name: string) => `Tuck ${name} in`,
  nightLater: 'Not tonight',
} as const;
