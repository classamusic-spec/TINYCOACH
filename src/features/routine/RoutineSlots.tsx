/**
 * b9 routine, "One at a time": the two pieces Today shows. The way in, a small button on a routine's header (Today's
 * TodayPanel.tsx), and the host that draws the run's sheet on Home (beside Today's helpers in features/focus/
 * TodaySlots.tsx), fetching its chunk only once a run opens. Both ride in Today's small extras chunk (TodayExtras.tsx,
 * fetched with Home, `Extra` slots), so nothing of this feature is in the app's first load.
 */
import { useEffect, useState } from 'react';
import { sound } from '@/sound/soundEngine';
import { haptic } from '@/design-system/haptics';
import { TIME_OF_DAY_LABEL, type TimeOfDay } from '@/stores/habitStore';
import { canOffer, closeRoutine, openRoutine, routineSheet, useRoutineRun } from './runStore';

/** A strip of cards, the first ticked and the middle one larger: the run's own picture (drawn here, a few bytes). */
export function StripIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="1.5" y="8" width="6" height="8" rx="1.8" />
      <path d="M3.1 12.1l1.2 1.2 1.7-2.2" />
      <rect x="9.5" y="5.5" width="7.5" height="13" rx="2.2" fill="currentColor" fillOpacity={0.18} />
      <rect x="19" y="8" width="3.5" height="8" rx="1.4" />
    </svg>
  );
}

/**
 * On a routine's header: "One at a time", shown while two or more of its tasks are not done today (`notDone`). A quiet
 * pill (the header keeps its calm look and shows no count), 44 px to tap; its name says which routine.
 */
export function RoutineButton({ part, notDone }: { part: TimeOfDay; notDone: number }) {
  if (!canOffer(notDone)) return null;
  return (
    <button
      type="button"
      aria-label={`Go through ${TIME_OF_DAY_LABEL[part]} one at a time`}
      onClick={(e) => {
        sound.play('ui_tap_soft');
        haptic('light');
        openRoutine(part, e.currentTarget);
      }}
      className="group -my-2 -mr-1 ml-auto inline-flex min-h-11 shrink-0 items-center rounded-full px-1"
    >
      <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1 text-[0.8rem] leading-tight font-bold text-ink ring-1 ring-line transition group-hover:bg-surface-3 group-active:scale-[0.97] dark:bg-surface-3 hc:ring-2 hc:ring-ink">
        <span className="text-[#3f7a2a] dark:text-lime hc:text-ink">
          <StripIcon />
        </span>
        One at a time
      </span>
    </button>
  );
}

function Loaded() {
  const m = routineSheet.use();
  return m ? <m.RoutineRunSheet /> : null;
}

/** On Home: the run's sheet while a run is open (kept for its slide away). Leaving Home closes the run. */
export function RoutineHost(_props: object) {
  const open = useRoutineRun((s) => s.run !== null);
  const [keep, setKeep] = useState(false);
  useEffect(() => {
    if (open) setKeep(true);
  }, [open]);
  useEffect(() => () => closeRoutine(), []);
  return open || keep ? <Loaded /> : null;
}
