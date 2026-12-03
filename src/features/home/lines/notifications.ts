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
  'The snail is on the path. One small step is plenty.',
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
