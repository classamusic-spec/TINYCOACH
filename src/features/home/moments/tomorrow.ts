/**
 * Day one's promise (audit 2026-12-02, retention 1): the first day used to end with no reason to come back, because
 * trips (and their "hello tomorrow" offer) are shown from the 2nd day showed up. Now, once a tiny step is taken on
 * the first day, Mallow mentions its own plan for tomorrow, once ever: said on Home at a calm moment (TomorrowLine in
 * the moments chunk), or carried by the tuck-in card when Mallow is tucked in first (memories/TuckNoteOffer.tsx).
 * Today's reminder card offers "a hello tomorrow" beside it (home/ReminderNudge.tsx).
 *
 * Light on imports: the tuck-in card is part of Home's first load.
 */
import { isUnlocked } from '@/features/disclosure/unlocks';
import { useMoments } from '@/stores/momentsStore';
import { useProgress } from '@/stores/progressStore';

/** The first day (no earlier day with a step) and a step taken today. */
export function firstDayWithStep(p: { showedUpDays: readonly string[]; sunbeam: Readonly<Record<string, { keys: readonly string[] } | undefined>> }, today: string): boolean {
  return (p.sunbeam[today]?.keys.length ?? 0) > 0 && p.showedUpDays.every((d) => d === today);
}

/** Mallow's plan for tomorrow is due: day one with a step, trips not shown yet, and not said before. */
export function tomorrowDue(today: string): boolean {
  return !useMoments.getState().tomorrowSaid && firstDayWithStep(useProgress.getState(), today) && !isUnlocked('trips');
}

export function markTomorrowSaid(): void {
  useMoments.getState().markTomorrowSaid();
}
