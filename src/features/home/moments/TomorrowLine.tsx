/**
 * Day one's plan for tomorrow, said once (moments/tomorrow.ts): after the first day's first tiny step, at a calm
 * moment on Home (no toast, no other line, Mallow awake), Mallow says it might pack its bag and explore tomorrow.
 * Spoken through the usual `say()`, so the bubble or speech chip, sleep and cinematics are respected.
 */
import { useMoments } from '@/stores/momentsStore';
import { useProgress } from '@/stores/progressStore';
import { TOMORROW_LINE } from '@/features/home/lines/moments';
import { awake, useWhenCalm } from './calm';
import { host } from './host';
import { firstDayWithStep, markTomorrowSaid, tomorrowDue } from './tomorrow';

const quiet = () => {
  const h = host();
  const line = h.usePetLineStore.getState();
  return h.useToasts.getState().toasts.length === 0 && (!line.text || line.ambient);
};

export function TomorrowLine() {
  const h = host();
  const today = h.todayKey();
  const said = useMoments((s) => s.tomorrowSaid);
  const stepToday = useProgress((s) => firstDayWithStep(s, today));
  useWhenCalm(
    !said && stepToday,
    () => {
      if (!tomorrowDue(today)) return;
      markTomorrowSaid();
      h.usePetLineStore.getState().say(TOMORROW_LINE);
    },
    // after the step's own line and toast have had their moment; moment batch: its turn in the one order, and the
    // line holds the stage while it shows
    { afterMs: 6000, settleMs: 2500, extra: () => awake() && quiet(), seq: 'tomorrow', claimMs: 4400 },
  );
  return null;
}
