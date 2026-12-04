/**
 * The energy record's writes beyond the shared `setEnergy` (batch b7, energy): the person's answer, the day the question
 * came, the first day this device knew it, and a good day's offer. Here rather than in the store, so they load with the
 * lazy card and moment, not with the first load (stores/energyStore.ts).
 */
import { useEnergy, type Energy } from '@/stores/energyStore';
import { dayKey } from '@/stores/shape';
import type { DateKey } from '@/utils/time';

/** The answers, in their order on the card. */
export const ENERGIES: readonly Energy[] = ['low', 'okay', 'good'];

/** The answers' plain words (the card, the chip, the journal). */
export const ENERGY_WORDS: Readonly<Record<Energy, string>> = { low: 'Low', okay: 'Okay', good: 'Good' };

const later = (a: DateKey | null, b: DateKey): DateKey => (a && a > b ? a : b);

/** The question came that day (shown, whatever happens next): it doesn't come again that day. */
export function markAsked(day: DateKey): void {
  const { asked } = useEnergy.getState();
  if (dayKey(day) && asked !== later(asked, day)) useEnergy.setState({ asked: later(asked, day) });
}

/** The person answered (the question or Today's chip): the answer, and the question counts as asked that day. */
export function answerEnergy(day: DateKey, energy: Energy | null): void {
  if (!dayKey(day)) return;
  useEnergy.getState().setEnergy(day, energy);
  markAsked(day);
}

/** Remember the first day this device knew the question (the earliest one is kept). */
export function noteSince(day: DateKey): void {
  const { since } = useEnergy.getState();
  if (dayKey(day) && (since === null || day < since)) useEnergy.setState({ since: day });
}

/** A good day's one offer was made that day. */
export function markOffered(day: DateKey): void {
  const { offered } = useEnergy.getState();
  if (dayKey(day) && offered !== later(offered, day)) useEnergy.setState({ offered: later(offered, day) });
}
