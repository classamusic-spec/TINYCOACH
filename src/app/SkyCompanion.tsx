/**
 * The companion without the 3D world (D-082): when WebGL can't run or the world's code failed to load (D-075), the
 * 2D portrait of the current form (StagePortrait, drawn from the same sheets as the 3D rig) stands on the static
 * sky where the 3D camera would frame it. That is the middle of the free band the UI leaves (`useStage().band`), or
 * the camera's own framing for the view.
 *
 * - **Alive:** it breathes; when asleep (tucked in, or napping through bedtime) it dozes with drifting z's; during an
 *   evolution's charge it glows, and the new form appears at the reveal (the cinematic fallback steps it there).
 * - **Tappable,** like the 3D one: a pat (care + bond, the same as a tap on the 3D companion); a tap wakes it if
 *   it's asleep; on the hatch step a tap is a breath toward hatching. It gives a little bounce.
 * - **Anchors the UI:** it publishes its head position as `petScreen`, so thought bubbles and the evolution glow sit
 *   by it.
 * - **Fed** (care batch): a simple munch — three chews and a wiggle, the snack popping in by its mouth and getting
 *   smaller with each bite (the 3D eat clip's 2D cousin). Reduced motion: only the snack fades in and out.
 * - **Reduced motion:** still, with no breathing, bounce or drift.
 * - **Gestures** (touch): swipes, circles, a rub, a hug… get the same reactions as in 3D, as CSS motion
 *   (app/skyTouch.ts, loaded only when this shows); a plain tap is still this button's click.
 */
import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { haptic } from '@/design-system/haptics';
import { StagePortrait } from '@/features/home/StagePortrait';
import { useReduceMotion } from '@/features/home/ExpeditionCard';
import { gameEvents } from '@/game/core/events';
import { companionAsleep } from '@/game/rules/care';
import { useStage, type StageState } from '@/game/scene/stageStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { lazyModule } from '@/design-system/stickers/lazyModule';
import { snackCue } from '@/game/world/careCue';
import type { SnackId } from '@/game/rules/snacks';

/** The snack art (lazy; the tray has already fetched it by the time a snack is eaten). */
const snackArt = lazyModule(() => import('@/design-system/stickers/snacks'));

function MealSnack({ snack, size, calm }: { snack: SnackId; size: number; calm: boolean }) {
  const m = snackArt.use();
  if (!m) return null;
  return (
    <span aria-hidden className={clsx('pointer-events-none absolute top-[60%] left-1/2 block', calm ? 'tc-sky-snack-calm' : 'tc-sky-snack')}>
      <m.SnackArt snack={snack} size={size} />
    </span>
  );
}

/** touch: the 2D companion's gestures, fetched only when it shows (never in the first load). */
const skyTouch = lazyModule(() => import('./skyTouch'));

type View = StageState['view'];
type Band = StageState['band'];

function useViewport(): { w: number; h: number } {
  const read = () => ({ w: window.innerWidth, h: window.innerHeight });
  const [vp, setVp] = useState(read);
  useEffect(() => {
    const on = () => setVp(read());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return vp;
}

/** Where the companion stands (its centre, 0..1 of the viewport) and how much of the height its form may take. */
export function skyFraming(view: View, band: Band, portrait: boolean): { x: number; y: number; room: number } {
  // (b4 r3, arc: the Design studio publishes its free band too, so the 2D form stands clear of its panel)
  if (band && (view === 'home' || view === 'focus' || view === 'onboarding' || view === 'studio')) {
    // The 3D camera puts the form's middle ~56% down the free band (WorldDirector.updateCamera).
    return { x: (band.left + band.right) / 2, y: band.top + (band.bottom - band.top) * 0.56, room: band.bottom - band.top };
  }
  // The camera's own framings when no band is set.
  const fx: Partial<Record<View, number>> = { home: portrait ? 0.5 : 0.38, garden: portrait ? 0.5 : 0.36, onboarding: portrait ? 0.5 : 0.36 };
  const fy: Partial<Record<View, number>> = {
    home: portrait ? 0.37 : 0.52,
    garden: portrait ? 0.3 : 0.48,
    focus: portrait ? 0.33 : 0.42,
    onboarding: portrait ? 0.31 : 0.45,
    studio: portrait ? 0.3 : 0.36,
  };
  return { x: fx[view] ?? 0.5, y: fy[view] ?? 0.4, room: portrait ? 0.4 : 0.5 };
}

export function SkyCompanion({ hour }: { hour: number }) {
  const view = useStage((s) => s.view);
  const band = useStage((s) => s.band);
  const cinematic = useStage((s) => s.cinematic);
  const overrideStage = useStage((s) => s.override?.stage);
  const hatched = useProgress((s) => s.hatched);
  const progressStage = useProgress((s) => s.stage);
  const petAsleep = usePet((s) => s.asleep);
  const wokeAt = usePet((s) => s.wokeAt);
  const bedtimeHour = useSettings((s) => s.bedtimeHour);
  const wakeHour = useSettings((s) => s.wakeHour);
  const petName = useProfile((s) => s.petName).trim() || 'Mallow';
  const reduced = useReduceMotion();
  const { w, h } = useViewport();
  const [bounce, setBounce] = useState(0);
  // care: a snack from the tray (features/care/feed.ts cues it, then says care:done)
  const [meal, setMeal] = useState<{ seq: number; snack: SnackId | null } | null>(null);
  useEffect(
    () =>
      gameEvents.on('care:done', ({ action }) => {
        if (action === 'feed') setMeal({ seq: snackCue.seq, snack: snackCue.snack });
      }),
    [],
  );
  useEffect(() => {
    if (!meal) return;
    const id = window.setTimeout(() => setMeal(null), 2100);
    return () => window.clearTimeout(id);
  }, [meal]);
  const [button, setButton] = useState<HTMLButtonElement | null>(null);

  const stage = overrideStage ?? (hatched ? progressStage : 0);
  const asleep = hatched && companionAsleep({ asleep: petAsleep, wokeAt }, { bedtimeHour, wakeHour }, hour, Date.now());
  const charging = cinematic !== null && cinematic.phase !== 'reveal';
  const frame = skyFraming(view, band, h > w * 1.05);
  // The portrait's art fills ~80% of its box; the form takes about 46% of the free band, as in 3D.
  const size = Math.round(Math.min(300, Math.max(96, frame.room * h * 0.62)));
  const headY = frame.y - (size * 0.18) / h;

  useEffect(() => {
    if (view === 'hidden') return;
    const prev = useStage.getState().petScreen;
    if (Math.abs(prev.x - frame.x) > 0.002 || Math.abs(prev.y - headY) > 0.002 || !prev.visible) {
      useStage.setState({ petScreen: { x: frame.x, y: headY, visible: true } });
    }
  }, [view, frame.x, headY]);

  // touch: swipes, circles, a hug… on the 2D companion too (app/skyTouch.ts)
  useEffect(() => {
    if (!button) return;
    let off: (() => void) | null = null;
    let live = true;
    void skyTouch.load().then((m) => {
      if (live && m) off = m.attachSkyTouch(button);
    });
    return () => {
      live = false;
      off?.();
    };
  }, [button]);

  useEffect(() => {
    if (!bounce) return;
    const id = window.setTimeout(() => setBounce(0), 520);
    return () => window.clearTimeout(id);
  }, [bounce]);

  if (view === 'hidden') return null;

  const onTap = () => {
    const st = useStage.getState();
    if (st.view === 'hidden' || st.cinematic) return;
    if (!useProgress.getState().hatched || st.override?.stage === 0) {
      // On the hatch step a tap is a breath toward hatching; on any other step the seed just wiggles.
      if (st.view === 'onboarding' && st.hatchArmed) st.tapHatch();
      haptic('medium');
    } else if (asleep) {
      usePet.getState().setAsleep(false);
      haptic('light');
    } else {
      usePet.getState().care('pat');
      gameEvents.emit('care:done', { action: 'pat', rewarded: true });
      haptic('light');
    }
    if (!reduced) setBounce((n) => n + 1);
  };

  const label = stage === 0 ? 'Tap the seed' : asleep ? `Wake ${petName}` : `Pat ${petName}`;
  return (
    <button
      ref={setButton}
      type="button"
      data-testid="sky-companion"
      data-stage={stage}
      data-asleep={asleep ? 'true' : 'false'}
      aria-label={label}
      onClick={onTap}
      className="pointer-events-auto fixed z-0 grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full outline-offset-4 [-webkit-tap-highlight-color:transparent]"
      style={{ left: `${frame.x * 100}%`, top: `${frame.y * 100}%`, width: size, height: size }}
    >
      <span
        key={`${bounce}-${meal?.seq ?? 0}`}
        className={clsx(
          'block',
          !reduced && (charging ? 'tc-sky-charge' : meal ? 'tc-sky-munch' : bounce ? 'tc-sky-boing' : asleep ? 'tc-sky-doze' : 'tc-sky-breathe'),
          asleep && 'tc-sky-asleep',
        )}
      >
        <StagePortrait stage={stage} size={size} sleeping={asleep} />
      </span>
      {meal?.snack && <MealSnack key={meal.seq} snack={meal.snack} size={Math.round(size * 0.3)} calm={reduced} />}
      {asleep && (
        <span aria-hidden className="pointer-events-none absolute top-[4%] right-[10%] font-display text-[1.7rem] leading-none font-bold text-white drop-shadow-[0_1px_2px_rgba(20,30,60,0.6)]">
          <span className={clsx('inline-block', !reduced && 'tc-sky-z')}>z</span>
          <span className={clsx('ml-0.5 inline-block text-[1.2rem]', !reduced && 'tc-sky-z [animation-delay:1.1s]')}>z</span>
        </span>
      )}
    </button>
  );
}
