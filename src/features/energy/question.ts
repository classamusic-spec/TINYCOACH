/**
 * When Home asks "How’s your energy today?" (batch b7, energy), the pure rule (tests/unit/energy-store.test.ts): on the
 * first calm open of a day (the moment waits for that: EnergyMoment.tsx), from the day after this device first knew
 * the question (a first day, or the day the app updates, stays quiet), once a day at most (answered or skipped), and
 * never once there is an answer (Today's chip answers it too).
 */
import type { DateKey } from '@/utils/time';
import type { Energy } from '@/stores/energyStore';

export interface QuestionWhen {
  today: DateKey;
  /** The first day this device knew the question (null: not yet noted). */
  since: DateKey | null;
  /** The last day it came by itself. */
  asked: DateKey | null;
  /** Today's answer, if any. */
  answer: Energy | null;
}

/**
 * Is today's question due (the moment still waits for a calm Home and its turn)? Only once the last day it came is
 * behind today: when the day moves back (a later day start, a zone further west, a flight, a backup from a device that
 * was ahead) `asked` can be ahead of today, and a skip must still hold until that day has passed (b7 audit).
 */
export function energyQuestionDue({ today, since, asked, answer }: QuestionWhen): boolean {
  return since !== null && since < today && (asked === null || asked < today) && answer === null;
}
