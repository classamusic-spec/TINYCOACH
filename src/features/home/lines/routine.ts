/**
 * b9 routine, "One at a time": what Mallow says around a run through one of Today's routines (features/routine). One
 * line as the run starts (said in the message lane, never over another reply) and one at its end (on the end card,
 * beside "That’s the morning."). Nothing in between: each check already has its own line and moment.
 *
 * In Mallow's voice (docs/design/VOICE.md): it says what it is doing, literally, and never grades the run, counts how
 * many are left, hurries you or asks you to do something. Each line is its own (none repeats a step's line). Lines take
 * turns in a fixed order (no randomness). Checked by tests/unit/voice-lint.test.ts (tests/unit/voice/pools.ts).
 */

export const ROUTINE_LINES = {
  /** The run starts. */
  start: ['One at a time. I will watch from here.', 'The snail does one thing at a time too.', 'I found a good spot to watch from.'],
  /** Every task in the routine is done (the end card): about the strip, every picture ticked. */
  end: ['Every picture has a tick now. I checked.', 'The whole row is done. I counted each one.', 'Done, every one. I like a full row.'],
} as const;

export type RoutineLineKind = keyof typeof ROUTINE_LINES;

const turns: Partial<Record<RoutineLineKind, number>> = {};

/** The next line of a kind (they take turns). */
export function routineLine(kind: RoutineLineKind): string {
  const pool = ROUTINE_LINES[kind];
  const n = turns[kind] ?? 0;
  turns[kind] = n + 1;
  return pool[n % pool.length]!;
}

/** Every line (tests). */
export const allRoutineLines = (): string[] => Object.values(ROUTINE_LINES).flat();
