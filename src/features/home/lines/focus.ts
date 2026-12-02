/**
 * Focus batch: what the companion says around Today's helpers — a timer starting, the minute heads-up, a timer's
 * end, a first step, every step, and a thought written down.
 *
 * In Mallow's voice (docs/design/VOICE.md): say what is happening with the timer, exactly, and nothing more. Time
 * facts stay word for word ("One minute left."). Never pressure, a deadline or a "missed" (tests/unit/focus-tools.test.ts
 * and tests/unit/voice-lint.test.ts check every line). Lines take turns in a fixed order (no randomness).
 */

export const FOCUS_LINES = {
  timerStart: ['I will sit here while the timer runs.', 'Timer on. I am watching a cloud meanwhile.', 'I will be quiet while you work. Mostly.'],
  headsUp: ['One minute left.', 'About one minute to go.'],
  timerEnd: ['The timer is done.', 'The timer finished. I stayed the whole time.'],
  firstStep: ['You started. That counts.', 'First step done. Starting is a real thing.'],
  allSteps: ['Every step is done.', 'All the steps are done. I checked each one.'],
  dump: ['It’s written down now. You can sort it later.', 'Saved. You don’t have to remember it now.'],
} as const;

export type FocusLineKind = keyof typeof FOCUS_LINES;

const turns: Partial<Record<FocusLineKind, number>> = {};

/** The next line of a kind (they take turns). */
export function focusLine(kind: FocusLineKind): string {
  const pool = FOCUS_LINES[kind];
  const n = turns[kind] ?? 0;
  turns[kind] = n + 1;
  return pool[n % pool.length]!;
}

/** Every line (tests). */
export const allFocusLines = (): string[] => Object.values(FOCUS_LINES).flat();
