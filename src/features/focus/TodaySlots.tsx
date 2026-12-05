/**
 * Where Today's helpers (focus batch) plug into the screens that load with the app. Each slot is tiny: it fetches
 * the helpers' chunk (TodayHelpers.tsx) only when something needs it, and holds the place meanwhile.
 */
import { useEffect, useState } from 'react';
import { useFocus } from '@/stores/focusStore';
import { useTogether } from '@/stores/togetherStore';
import { sound } from '@/sound/soundEngine';
import { openTool, todayExtras, todayTools, useTodayTools } from './todayTools';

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
  // (b7 together: a "Do it together" session's watcher runs on Home while it lasts)
  const together = useTogether((s) => s.session !== null);
  const need = open || (where === 'home' && (timer || together));
  // once drawn, it stays for the visit (so a sheet can slide away)
  const [keep, setKeep] = useState(false);
  useEffect(() => {
    if (need) setKeep(true);
  }, [need]);
  useEffect(() => () => useTodayTools.setState({ open: null, pick: null, picked: null, editing: null }), []);
  return (
    <>
      {need || keep ? <Loaded where={where} /> : null}
      {/* b9 routine: a routine's "One at a time" run, on Home (features/routine, from the extras chunk; its sheet is its
          own lazy chunk) */}
      {where === 'home' && <Extra name="RoutineHost" props={{}} h={0} />}
    </>
  );
}

function PillLoaded({ which = 'TimerPill' }: { which?: 'TimerPill' | 'TogetherPill' }) {
  const m = todayTools.use();
  const Pill = m?.[which];
  // (the pill's own height while its drawing arrives, so the HUD doesn't jump)
  return Pill ? <Pill /> : <span className="block h-11" aria-hidden />;
}

/**
 * Home's HUD: a pill while a timer runs (or waits for its end to be answered), and (b7) one while a "Do it together"
 * session runs. The HUD grows by their height, so Home measures it again (its band, dock, toasts and lines move below
 * it).
 */
export function TimerPillSlot() {
  const live = useFocus((s) => !!s.quick || !!s.active);
  const together = useTogether((s) => s.session !== null);
  // (b7 fix-layout: while its own sheet is open, the together pill steps out of the HUD: the sheet shows the session, and
  // the band above the sheet, where the camera frames Mallow, gets the pill's room back. It stays mounted, only hidden)
  const sheetUp = useTodayTools((s) => s.open?.kind === 'together');
  useEffect(() => void window.dispatchEvent(new Event('resize')), [live, together, sheetUp]);
  return live || together ? (
    <div className={live || !sheetUp ? 'mt-2.5 flex flex-wrap gap-2' : 'hidden'}>
      {live && <PillLoaded />}
      {together && (
        <span className={sheetUp ? 'hidden' : 'contents'}>
          <PillLoaded which="TogetherPill" />
        </span>
      )}
    </div>
  ) : null;
}

type Extras = typeof import('./TodayExtras');

/**
 * A piece of Today from the small chunk that comes with Home: over the routines ("Pick one for me", Now / Next /
 * Later), in an open row (its steps, a timer), under Simplified mode's card, or a pick in its place; (b9 routine) a
 * routine header's "One at a time" and the run's host. `h` holds its place meanwhile (px).
 */
export function Extra<K extends 'ListHeader' | 'RowTools' | 'SimplifiedExtras' | 'SimplifiedPick' | 'RoutineButton' | 'RoutineHost'>({ name, props, h }: { name: K; props: Parameters<Extras[K]>[0]; h: number }) {
  const m = todayExtras.use();
  const C = m?.[name] as ((p: typeof props) => React.ReactNode) | undefined;
  return C ? <C {...props} /> : h > 0 ? <div style={{ height: h }} aria-hidden /> : null;
}

/** A notepad: the brain dump's icon (focus batch; drawn here, a few bytes). */
export function NotepadIcon({ size = 21 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
      <path d="M6.5 3h9A2.5 2.5 0 0 1 18 5.5v13a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 4 18.5v-13A2.5 2.5 0 0 1 6.5 3zM8 8h6M8 12h6M8 16h3M17.5 13.5l3-3" />
    </svg>
  );
}

/** Today's header (both views): open the brain dump. */
export function BrainDumpButton({ className }: { className: string }) {
  return (
    <button
      type="button"
      aria-label="Brain dump: write down what’s in your head"
      title="Brain dump"
      onClick={() => {
        sound.play('ui_tap_soft');
        openTool({ kind: 'dump' });
      }}
      className={`grid place-items-center rounded-full bg-surface-2 text-ink ring-1 ring-line transition hover:bg-surface-3 active:scale-90 dark:bg-surface-3 ${className}`}
    >
      <NotepadIcon />
    </button>
  );
}
