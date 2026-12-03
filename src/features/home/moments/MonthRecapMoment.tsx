/**
 * The monthly recap's turn (arc batch): after the first open of a new month, last month's recap card, once, at the
 * first calm moment on Home (rules: features/memories/monthRecap.ts; `tc.memories.v1` `recapDue`, `recapMonth`).
 * This small part rides in Home's moments chunk and decides only from what is already loaded (the progress ledger
 * and the memories record); the card and what it reads (finds, islands, visitors) load in their own chunk when a
 * recap is due (MonthRecapCard.tsx).
 *
 * It waits its turn like every moment (calm.ts `useWhenCalm`): never over a dialog, a story, a cinematic, an evolution
 * about to play, the tour or Watch mode; with fewer surprises (Calm mode) it waits behind the Today note. A month with
 * fewer than 3 things to say, or with no day showed up, is set aside quietly. Nothing here runs in Little Sprouts.
 */
import { useEffect, useState, type ComponentType } from 'react';
import { recapDecision, recapWorthShowing, monthBeforeDay, type MonthRecap } from '@/features/memories/monthRecap';
import { seasonalPostcardsReady } from '@/game/services/seasonalPostcards';
import { sound } from '@/sound/soundEngine';
import { useMemories } from '@/stores/memoryStore';
import { useProgress } from '@/stores/progressStore';
import { hatchDayKey } from './AnniversaryMoment';
import { useWhenCalm } from './calm';
import { host } from './host';

type CardModule = typeof import('./MonthRecapCard');
export type RecapCardComponent = ComponentType<{ recap: MonthRecap | null; onClose: () => void }>;

/** The card's chunk, with the seasons' postcard words (so a seasonal card is named), and the month's recap. */
export async function loadRecap(month: string): Promise<{ recap: MonthRecap; Card: RecapCardComponent; noteShown: () => void } | null> {
  try {
    const [m] = await Promise.all([import('./MonthRecapCard') as Promise<CardModule>, seasonalPostcardsReady()]);
    return { recap: m.buildRecap(month), Card: m.MonthRecapCard, noteShown: m.noteRecapShown };
  } catch {
    return null; // (a chunk that can't load: the recap waits for the next visit)
  }
}

export function MonthRecapMoment() {
  const recapMonth = useMemories((s) => s.recapMonth);
  // (set by the memories store on the first open of a new month)
  const recapDue = useMemories((s) => s.recapDue);
  const showedUp = useProgress((s) => s.showedUpDays);
  // (re-read when the progress changes: a hatch)
  useProgress((s) => s.evolutionHistory);
  const today = host().todayKey();
  const month = recapDue ?? monthBeforeDay(today);
  const daysInMonth = showedUp.filter((d) => d.startsWith(month)).length;
  const decision = recapDecision({ today, recapMonth, recapDue, hatchDay: hatchDayKey(), daysInMonth });
  const [ready, setReady] = useState<{ recap: MonthRecap; Card: RecapCardComponent; noteShown: () => void } | null>(null);
  const [shown, setShown] = useState<MonthRecap | null>(null);

  // Nothing to look back on this month (it hatched this month, or last month had no day showed up): set it aside.
  useEffect(() => {
    if (decision === 'skip') useMemories.getState().markRecap(month);
  }, [decision, month]);

  // Due: load the card and work out the month; too little to say → set aside quietly.
  useEffect(() => {
    if (decision !== 'show' || ready) return;
    let live = true;
    void loadRecap(month).then((r) => {
      if (!live || !r) return;
      if (!recapWorthShowing(r.recap)) useMemories.getState().markRecap(month);
      else setReady(r);
    });
    return () => {
      live = false;
    };
  }, [decision, month, ready]);

  useWhenCalm(
    !!ready && !shown && decision === 'show',
    () => {
      if (!ready) return;
      useMemories.getState().markRecap(ready.recap.month);
      ready.noteShown();
      setShown(ready.recap);
      sound.play('success_soft_chime');
    },
    // One celebration at a time (moment batch, moments/sequence.ts): the recap's turn comes after a season's arrival —
    // seasons begin on the 1st of a month — whose loop starts asking after its 3.5 s settle, so at 4.5 s the season is
    // always already waiting and goes first; then the calm gap, then this card. Calm: fewer surprises waits for "Show me".
    { afterMs: 4500, settleMs: 1400, gate: 'recap', seq: 'recap', extra: () => host().useToasts.getState().toasts.length === 0 },
  );

  if (!ready) return null;
  const Card = ready.Card;
  return <Card recap={shown} onClose={() => setShown(null)} />;
}
