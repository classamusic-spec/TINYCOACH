/**
 * Where Today's helpers (focus batch) plug into the screens that load with the app. Each slot is tiny: it fetches
 * the helpers' chunk (TodayHelpers.tsx) only when something needs it, and holds the place meanwhile.
 */
import { useEffect, useState } from 'react';
import { useFocus } from '@/stores/focusStore';
import { todayTools, useTodayTools } from './todayTools';

function Loaded({ where }: { where: 'home' | 'focus' }) {
  const m = todayTools.use();
  return m ? <m.Host where={where} /> : null;
}

/**
 * The open helper's sheet, and on Home the quick timer's watcher. Leaving the screen closes any helper (it never
 * reopens by itself later).
 */
export function TodayToolsHost({ where }: { where: 'home' | 'focus' }) {
  const open = useTodayTools((s) => s.open !== null);
  const timer = useFocus((s) => !!s.quick || !!s.active);
  const need = open || (where === 'home' && timer);
  // once drawn, it stays for the visit (so a sheet can slide away)
  const [keep, setKeep] = useState(false);
  useEffect(() => {
    if (need) setKeep(true);
  }, [need]);
  useEffect(() => () => useTodayTools.setState({ open: null, pick: null, picked: null, editing: null }), []);
  return need || keep ? <Loaded where={where} /> : null;
}

function PillLoaded() {
  const m = todayTools.use();
  // (the pill's own height while its drawing arrives, so the HUD doesn't jump)
  return m ? <m.TimerPill /> : <span className="block h-11" aria-hidden />;
}

/** Home's HUD: a pill while a timer runs (or waits for its end to be answered). */
export function TimerPillSlot() {
  const live = useFocus((s) => !!s.quick || !!s.active);
  return live ? (
    <div className="mt-2.5 flex">
      <PillLoaded />
    </div>
  ) : null;
}

/** "Pick one for me": the card, in place of the button that asked. */
export function PickSlot({ simplified = false }: { simplified?: boolean }) {
  const round = useTodayTools((s) => s.pick);
  const m = todayTools.use();
  return m ? <m.PickCard key={round ?? 0} simplified={simplified} /> : <div className="h-52 rounded-[1.6rem] bg-surface-2" aria-hidden />;
}

/** Writing a habit's steps in its row. */
export function StepsEditorSlot({ habitId }: { habitId: string }) {
  const m = todayTools.use();
  return m ? <m.StepsEditor habitId={habitId} /> : <div className="h-40" aria-hidden />;
}
