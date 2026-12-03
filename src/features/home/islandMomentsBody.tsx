/**
 * Home's island moments (loaded lazily by IslandMoments.tsx, Home only, never in Little Sprouts):
 *
 * - **An islet drifts close** (rules/islets.ts): on the first open on a later day than the one that reached 60, 90, …
 *   days showed up (any form, arc batch), one card — the islet's drawn art, its name and "A little islet drifted close in
 *   the night — and someone built a bridge!" — while the 3D islet rises and lays its bridge (fades in under reduced
 *   motion) and Home's camera looks at it. After "Lovely!" the camera glides back and Mallow strolls to the look-out
 *   spot on that side and says something about it. Several at once (an older garden, a long time away) share one card.
 * - **A habit takes root / blooms** (rules/rooted.ts): when a habit's 21st (66th) done day lands, after the step's own
 *   feedback (its toast and any Sunbeam card), one card — the plant's drawn art and "‘Drink water’ took root!" ·
 *   "21 days, in your own time" — while its 3D plant grows in on the island's rim; then a line from Mallow.
 *
 * Each waits its turn: never during the first-run tour, an evolution (or one about to start) or another cinematic,
 * never over a dialog or a trip story waiting to be told, and only once the app has been calm for a moment. A card
 * counts as shown (its record is saved: stores/islandStore.ts) as it opens, so each happens once.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Button, focusQuietly, haptic, modalLayerOpen, useIsDark, useLayer, useToasts } from '@/design-system';
import { IsletArt, PlantArt } from '@/design-system/stickers/islands';
import { gameEvents } from '@/game/core/events';
import { isletDef, isletOrder, isletsArrived, type IsletId } from '@/game/rules/islets';
import { BLOOM_DAYS, PLANT_SPECIES, plantName, pendingCeremonies, plantSpecies, ROOT_DAYS, type Ceremony, type PlantSpecies } from '@/game/rules/rooted';
import { useStage } from '@/game/scene/stageStore';
import { sound } from '@/sound/soundEngine';
import { useExpeditions } from '@/stores/expeditionStore';
import { useHabits } from '@/stores/habitStore';
import { useIslandMoments, useIslands } from '@/stores/islandStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { bloomLine, ISLET_LINES, ISLETS_LINE, ROOTED_MANY_LINE, rootedLine } from './lines/islands';
// calm: with fewer surprises the cards wait on the Today note until they're asked for (features/calm)
import { canSurprise, showingWaiting } from '@/features/calm/momentGate';
// moment batch: one celebration at a time
import { celebrationTurn } from './moments/sequence';
// b4 r2 (home): where Home's cards rest (no card ever covers Mallow's face)
import { HOME_CARD_FRAME, HOME_CARD_SCRIM } from './cardRest';
// plants: Mallow may say something about a plant it just tended
import { PlantTendLines } from '@/features/plants/PlantTendLines';
// plants: the Today row's plant chip rides in this chunk (PlantChipSlot loads it from here: a chunk of its own split
// the first load's stores into more files, +0.7 KB gz measured)
export { PlantChip } from '@/features/plants/PlantChip';

/**
 * What Home hands in (IslandMoments.tsx): Mallow's `say()`, reduced motion, the logical day and the Little Sprouts
 * check — so this lazy chunk imports no Home modules of its own (each one it shared split the first load's chunks).
 */
export interface IslandMomentsProps {
  say: (text: string) => void;
  reduce: boolean;
  today: () => string;
  childMode: () => boolean;
  /** plants: another line is showing (a plant's line waits for it to end). */
  lineBusy?: () => boolean;
  /** plants: that line is only held (its time stopped while a toast or a card has the lane). */
  lineHeld?: () => boolean;
}

/** Calm time on Home (nothing modal, no cinematic, app in view) before a card opens. */
const CALM_MS = 900;
/** A step's own feedback (its toast, the XP orbs, Mallow's line, any Sunbeam card) comes first. */
const AFTER_STEP_MS = 3800;

/** One island card at a time (the two can become due in the same moment). */
let holder: 'islet' | 'rooted' | null = null;

/** True once it's this moment's turn: calm for a beat, and nothing else on screen or about to start. */
function useCalmTurn(name: 'islet' | 'rooted', want: boolean, childMode: () => boolean, readyAt: () => number = () => 0): boolean {
  const [turn, setTurn] = useState(false);
  const ready = useRef(readyAt);
  ready.current = readyAt;
  useEffect(() => {
    if (!want) {
      setTurn(false);
      return;
    }
    let calmSince = 0;
    const id = window.setInterval(() => {
      const asked = canSurprise(name); // calm: asked every tick, so it's listed while due
      const p = useProfile.getState();
      const busy =
        !asked ||
        !p.onboarded ||
        !p.tutorialDone ||
        childMode() ||
        window.location.pathname !== '/' ||
        document.visibilityState === 'hidden' ||
        !!useStage.getState().cinematic ||
        useProgress.getState().pendingEvolution !== null ||
        (useExpeditions.getState().stories.length > 0 && !showingWaiting()) ||
        (holder !== null && holder !== name) ||
        modalLayerOpen() ||
        Date.now() < ready.current();
      if (busy) {
        calmSince = 0;
        return;
      }
      calmSince ||= Date.now();
      if (Date.now() - calmSince < CALM_MS) return;
      // moment batch: one celebration at a time — its turn in the order (moments/sequence.ts)
      if (!celebrationTurn(name, { asked: showingWaiting() })) return;
      window.clearInterval(id);
      holder = name;
      setTurn(true);
    }, 200);
    return () => window.clearInterval(id);
  }, [want, name, childMode]);
  return turn;
}

/** Re-render once a minute (a new day while Home stays open). */
function useMinuteTick(): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => setN((x) => x + 1), 60_000);
    return () => window.clearInterval(t);
  }, []);
  return n;
}

/** Leaving Home (or unmounting) gives the turn back. */
function useReleaseTurn(name: 'islet' | 'rooted'): void {
  useEffect(
    () => () => {
      if (holder === name) holder = null;
    },
    [name],
  );
}

/* ------------------------------------------------------------------ the card shell */

function IslandCard({
  labelId,
  onClose,
  art,
  tint,
  children,
  button,
  reduce,
  delay = 0.15,
}: {
  labelId: string;
  onClose: () => void;
  art: ReactNode;
  tint: string;
  children: ReactNode;
  button: string;
  reduce: boolean;
  /** (b4 r2 home) When it starts to rise (s): the islet's waits until Home's camera has mostly turned to the islet. */
  delay?: number;
}) {
  const ok = useRef<HTMLButtonElement>(null);
  // Escape (topmost layer only) closes it; the app behind is inert while it's open.
  useLayer(true, { onEscape: onClose });
  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    const t = window.setTimeout(() => focusQuietly(ok.current, { preventScroll: true }), 250);
    return () => {
      window.clearTimeout(t);
      focusQuietly(before, { preventScroll: true });
    };
  }, []);
  return (
    <motion.div
      className="pointer-events-auto fixed inset-0 z-[85] overflow-y-auto overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelId}
      aria-describedby={`${labelId}-text`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduce ? 0.12 : 0.25 }}
    >
      {/* Phones: anchored to the bottom, so the island stays in view above it. Wide screens: on the right, over the
          Today panel, with the world (and the new islet) in view to its left. Scrolls on short screens. */}
      <div className={HOME_CARD_FRAME}>
        <div className={HOME_CARD_SCRIM} aria-hidden onClick={onClose} />
        <motion.section
          data-home-card=""
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 60, scale: 0.95 }}
          animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: 30, scale: 0.97 }}
          transition={reduce ? { duration: 0.15 } : { type: 'spring', stiffness: 230, damping: 24, delay }}
          className="relative w-full max-w-sm overflow-hidden rounded-[1.75rem] bg-surface p-3 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.6)] ring-1 ring-line lg:w-[400px]"
        >
          <div
            className="relative grid h-40 place-items-center overflow-hidden rounded-[1.25rem] ring-1 ring-black/5 dark:ring-white/5 [@media(max-height:720px)]:h-28"
            style={{ background: tint }}
          >
            {art}
          </div>
          <div className="px-2 pt-3 pb-1">
            {children}
            <Button ref={ok} block size="md" variant="sun" className="mt-4" sfx="ui_tap_confirm" onClick={onClose}>
              {button}
            </Button>
          </div>
        </motion.section>
      </div>
    </motion.div>
  );
}

const SKY_TINT = 'linear-gradient(170deg,#cfe9fb 0%,#eef6ff 55%,#fff5e6 100%)';
const LAWN_TINT = 'linear-gradient(165deg,#e8f6d6 0%,#f6fbe9 60%,#fff8ec 100%)';
const DARK_SKY = 'linear-gradient(170deg,#2a3f63 0%,#24344f 60%,#1d2a3d 100%)';
const DARK_LAWN = 'linear-gradient(165deg,#24402c 0%,#1f3326 60%,#1a2a20 100%)';

/* ------------------------------------------------------------------ islets */

interface IsletMoment {
  ids: IsletId[];
  /** The slot of the first new islet (the camera looks there). */
  slot: number;
}

function IsletReveal({ say, reduce, today: todayKey, childMode }: IslandMomentsProps) {
  const showedUp = useProgress((s) => s.showedUpDays);
  const seed = useProgress((s) => s.deckSeed);
  const found = useIslands((s) => s.islets);
  const now = useMinuteTick();
  const dark = useIsDark();
  const [moment, setMoment] = useState<IsletMoment | null>(null);
  // (`now` re-checks after a day rollover with Home still open)
  const pending = useMemo(() => {
    void now;
    const arrived = isletsArrived(showedUp, todayKey());
    if (arrived <= found.length) return [];
    const have = new Set(found.map((f) => f.id));
    return isletOrder(seed)
      .filter((id) => !have.has(id))
      .slice(0, arrived - found.length);
  }, [showedUp, seed, found, now, todayKey]);
  const turn = useCalmTurn('islet', pending.length > 0 && !moment, childMode);
  useReleaseTurn('islet');

  useEffect(() => {
    if (!turn || moment) return;
    if (!pending.length) {
      if (holder === 'islet') holder = null;
      return;
    }
    const slot = useIslands.getState().islets.length;
    // the card counts as shown as it opens: the islets are kept, and the 3D world raises them now
    useIslands.getState().addIslets(pending, todayKey());
    if (!reduce) useIslandMoments.getState().setFocus(slot);
    sound.play('garden_unlock');
    haptic('celebrate');
    setMoment({ ids: [...pending], slot });
  }, [turn, moment, pending, reduce, todayKey]);

  const close = () => {
    if (!moment) return;
    const ids = moment.ids;
    setMoment(null);
    holder = null;
    useIslandMoments.getState().setFocus(null);
    window.setTimeout(() => {
      // Mallow goes to have a look (its stroll waits for reduced motion, sleep and so on by itself)
      useIslandMoments.getState().requestLookout();
      say(ids.length > 1 ? ISLETS_LINE : ISLET_LINES[ids[0]!]);
    }, 1100);
  };

  if (typeof document === 'undefined') return null;
  const ids = moment?.ids ?? [];
  const one = ids.length === 1 ? isletDef(ids[0]!) : null;
  return createPortal(
    <AnimatePresence>
      {moment && (
        <IslandCard
          key="islet"
          labelId="islet-title"
          reduce={reduce}
          // (b4 r2 home: it rises once the camera has turned to the islet, so it never passes over Mallow on the way)
          delay={0.55}
          onClose={close}
          tint={dark ? DARK_SKY : SKY_TINT}
          button="Lovely!"
          art={
            one ? (
              <span className="block drop-shadow-[0_12px_12px_rgba(0,0,0,0.16)] motion-safe:animate-[tc-float_3.4s_ease-in-out_infinite] reduced:animate-none">
                <IsletArt id={one.id} size={128} className="block [@media(max-height:720px)]:size-[92px]" />
              </span>
            ) : (
              <span className="flex items-end justify-center gap-1">
                {ids.slice(0, 3).map((id) => (
                  <IsletArt key={id} id={id} size={ids.length > 2 ? 84 : 104} className="block [@media(max-height:720px)]:size-[72px]" />
                ))}
              </span>
            )
          }
        >
          <p className="text-xs font-extrabold tracking-widest text-ink-soft uppercase">{one ? 'A new islet' : 'New islets'}</p>
          <h2 id="islet-title" className="mt-1 font-display text-[1.55rem] leading-tight font-semibold text-ink">
            {one ? one.name : `${ids.length} islets drifted close`}
          </h2>
          <div id="islet-title-text">
            <p className="mt-1 font-semibold text-ink-soft">
              {one ? 'A little islet drifted close in the night — and someone built a bridge!' : 'While the island slept, little islets drifted close — and someone built bridges!'}
            </p>
            {one ? (
              <p className="mt-2 text-[0.92rem] font-bold text-[#5f7035] dark:text-lime hc:text-ink">{one.line}</p>
            ) : (
              <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[0.92rem] font-bold text-[#5f7035] dark:text-lime hc:text-ink">
                {ids.map((id) => (
                  <li key={id}>{isletDef(id).name}</li>
                ))}
              </ul>
            )}
          </div>
        </IslandCard>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/* ------------------------------------------------------------------ rooted habits */

interface RootedMoment {
  ceremonies: Ceremony[];
}

const speciesOf = (habitId: string, plants: readonly { habitId: string; species: PlantSpecies }[], habits: readonly { id: string; emoji: string; category: Parameters<typeof plantSpecies>[0]['category'] }[]): PlantSpecies => {
  const p = plants.find((x) => x.habitId === habitId);
  if (p) return p.species;
  const h = habits.find((x) => x.id === habitId);
  return h ? plantSpecies(h) : 'shrub';
};

function RootedCeremony({ say, reduce, childMode }: IslandMomentsProps) {
  const habits = useHabits((s) => s.habits);
  const completions = useHabits((s) => s.completions);
  const plants = useIslands((s) => s.plants);
  const dark = useIsDark();
  const [moment, setMoment] = useState<RootedMoment | null>(null);
  const lastStep = useRef(0);
  useEffect(() => gameEvents.on('habit:completed', () => (lastStep.current = Date.now())), []);
  const pending = useMemo(() => pendingCeremonies(habits, completions, plants), [habits, completions, plants]);
  // after the step's own feedback: its toast gone and a few seconds passed
  const turn = useCalmTurn('rooted', pending.length > 0 && !moment, childMode, () =>
    Math.max(lastStep.current + AFTER_STEP_MS, useToasts.getState().toasts.length ? Date.now() + 1 : 0),
  );
  useReleaseTurn('rooted');

  useEffect(() => {
    if (!turn || moment) return;
    // read live (an Undo may have taken the day back while we waited)
    const live = pendingCeremonies(useHabits.getState().habits, useHabits.getState().completions, useIslands.getState().plants);
    if (!live.length) {
      holder = null;
      return;
    }
    useIslands.getState().celebrate(live, useHabits.getState().habits);
    sound.play('success_soft_chime');
    haptic('success');
    setMoment({ ceremonies: live });
  }, [turn, moment]);

  const close = () => {
    if (!moment) return;
    const cs = moment.ceremonies;
    setMoment(null);
    holder = null;
    const first = cs[0]!;
    const p = useIslands.getState().plants.find((x) => x.habitId === first.habitId);
    const name = p ? plantName(p, useHabits.getState().habits) : '';
    window.setTimeout(() => {
      if (cs.length > 1) say(ROOTED_MANY_LINE);
      else if (first.kind === 'bloom') say(bloomLine(name, p?.species ?? 'shrub'));
      else say(rootedLine(name, p?.species ?? 'shrub'));
    }, 700);
  };

  if (typeof document === 'undefined') return null;
  const cs = moment?.ceremonies ?? [];
  const first = cs[0];
  const species = first ? speciesOf(first.habitId, plants, habits) : 'shrub';
  const nameOf = (habitId: string) => {
    const p = plants.find((x) => x.habitId === habitId);
    return p ? plantName(p, habits) : (habits.find((h) => h.id === habitId)?.title ?? '');
  };
  const bloom = first?.kind === 'bloom';
  // the island has room for PLANT_SPOTS plants; later ones are rooted all the same and listed in the Garden
  const planted = !first || (plants.find((p) => p.habitId === first.habitId)?.spot ?? 0) >= 0;
  return createPortal(
    <AnimatePresence>
      {moment && first && (
        <IslandCard
          key="rooted"
          labelId="rooted-title"
          reduce={reduce}
          onClose={close}
          tint={dark ? DARK_LAWN : LAWN_TINT}
          button={bloom ? 'Lovely!' : 'Wonderful'}
          art={
            <span className="block drop-shadow-[0_10px_10px_rgba(0,0,0,0.14)]">
              <PlantArt species={species} bloomed={bloom} size={124} className="block [@media(max-height:720px)]:size-[88px]" />
            </span>
          }
        >
          <p className="text-xs font-extrabold tracking-widest text-ink-soft uppercase">{bloom ? 'In bloom' : 'A rooted habit'}</p>
          <h2 id="rooted-title" className="mt-1 font-display text-[1.45rem] leading-tight font-semibold text-ink">
            {bloom ? `“${nameOf(first.habitId)}” is in bloom.` : `“${nameOf(first.habitId)}” took root!`}
          </h2>
          <div id="rooted-title-text">
            <p className="mt-1 font-semibold text-ink-soft">
              {bloom ? `${BLOOM_DAYS} days, in your own time.` : `${ROOT_DAYS} days, in your own time.`}{' '}
              {bloom ? PLANT_SPECIES[species].bloom : planted ? `It’s a ${PLANT_SPECIES[species].name} on the island now.` : 'It is waiting for a spot on the island.'}
            </p>
            {cs.length > 1 && (
              <ul className="mt-2 flex flex-col gap-1 text-[0.9rem] font-bold text-[#5f7035] dark:text-lime hc:text-ink">
                {cs.slice(1).map((c) => (
                  <li key={`${c.kind}-${c.habitId}`}>{c.kind === 'bloom' ? `“${nameOf(c.habitId)}” is in bloom too.` : `“${nameOf(c.habitId)}” took root too.`}</li>
                ))}
              </ul>
            )}
          </div>
        </IslandCard>
      )}
    </AnimatePresence>,
    document.body,
  );
}

const neverBusy = () => false;

export function IslandMomentsBody(props: IslandMomentsProps) {
  return (
    <>
      <IsletReveal {...props} />
      <RootedCeremony {...props} />
      <PlantTendLines say={props.say} lineBusy={props.lineBusy ?? neverBusy} lineHeld={props.lineHeld} />
    </>
  );
}
