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

/** Is today's question due (the moment still waits for a calm Home and its turn)? */
export function energyQuestionDue({ today, since, asked, answer }: QuestionWhen): boolean {
  return since !== null && since < today && asked !== today && answer === null;
}
