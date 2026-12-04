/**
 * Mallow's hellos as phone notifications (b4/native: the iPhone and Android apps only; loaded with
 * src/native/reminders, never by the web build). Each notification's body is Mallow speaking, in the register of the
 * calendar notes (docs/design/VOICE.md: one small fact from the island, then the step as an offer): 64 characters or
 * fewer, no names, nothing about time running out or anything missed. The title is interface copy: the habit's own
 * name, or the companion's name.
 *
 * The daily hello reuses the calendar notes' weekday lines (features/settings/reminderIcs.ts `REMINDER_LINES`), so a
 * hello from the calendar and a hello from the phone read the same.
 */

/** A hello at a habit's own time (the habit's name is the title). Picked by day, so the words change through the week. */
export const HABIT_HELLO_LINES: readonly string[] = [
  'The bees are out. A tiny step, if you like.',
  'I sorted the pebbles by size. A small step, any time.',
  'The pond is very still. One tiny step, if it suits you.',
  'A cloud like a spoon went by. A tiny step, if you like.',
  'The snail is on the path. One small step, if you like.',
  'I counted the bees. Four. A tiny step, when you like.',
  'The flat pebble is first in the row. A small step, any time.',
];

/** A trip or a dream is home with its story (the companion's name is the title). */
export const MAILBOX_LINES: Readonly<Record<'trip' | 'dream', readonly string[]>> = {
  trip: ['I am back. There is a story in the mailbox.', 'Back home. I put a story in the mailbox.', 'I came back with a story. It is in the mailbox.'],
  dream: ['I had a dream. It is in the mailbox now.', 'Good morning. I put my dream in the mailbox.'],
};

/** Settings → "Send a test hello". */
export const TEST_HELLO_LINE = 'Hello. This is what a hello from me looks like.';

/**
 * b7 native: the island note, a morning hello when the island's own weather is special (rules/weather.ts
 * `SPECIAL_WEATHER`), on the first day of it. The companion's name is the title. Rainbows and snow show by day; shooting
 * stars and the aurora show after dark, so their notes say "tonight". A special kind added later without its own lines
 * uses the fallback for its time of day (`night`).
 */
export const ISLAND_NOTE_LINES: Readonly<Record<'rainbow' | 'snow' | 'shooting-stars' | 'aurora', readonly string[]>> = {
  rainbow: ['A rainbow came out over the pond this morning.', 'There is a rainbow this morning. I counted the colors twice.'],
  snow: ['It snowed on the island. The pebbles have white hats.', 'Snow this morning. I made one small footprint.'],
  'shooting-stars': ['Shooting stars tonight. I am going to count them.', 'There will be shooting stars tonight. I checked the sky twice.'],
  aurora: ['Tonight the sky over the island has colored lights in it.', 'Colored lights in the sky tonight. I will watch from the bench.'],
};

export const ISLAND_NOTE_FALLBACK: Readonly<Record<'day' | 'night', readonly string[]>> = {
  day: ['Something new in the sky this morning. I looked twice.'],
  night: ['Something new in the sky tonight. I will look up.'],
};
