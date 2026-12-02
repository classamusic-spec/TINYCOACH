/**
 * Focus batch: what the companion says around Today's helpers — a timer starting, the minute heads-up, a timer's
 * end, a first step, every step, and a thought written down.
 *
 * Literal and short: say what is happening, no idioms or hints, never pressure, a deadline or a "missed"
 * (tests/unit/focus-tools.test.ts checks every line). Lines take turns in a fixed order (no randomness).
 */

export const FOCUS_LINES = {
  timerStart: ['I’ll work alongside you.', 'I’m here with you while it runs.', 'Let’s do this together.'],
  headsUp: ['One minute left.', 'About one minute to go.'],
  timerEnd: ['The timer is done.', 'That’s the time done. You kept going.'],
  firstStep: ['You started. That counts.', 'One step done. Starting counts.'],
  allSteps: ['Every step is done.', 'All the steps are done. Lovely.'],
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
