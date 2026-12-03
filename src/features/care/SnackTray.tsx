/**
 * The snack tray (care batch): tap Feed on the care dock and a small card opens beside the dock (below it when the
 * dock is a row, or when there's no room beside it) with today's three snacks and "Mallow's choice". Picking one
 * gives it (features/care/feed.ts) and closes the tray. (b4/home: on phones Feed is in the care fan, whose button sits
 * just above the Today sheet, so there the tray rises just above the nav, across the screen, over the Today peek: Mallow
 * stays in view above it. b4 r3: on wide screens it opens above the dock column, clear of Mallow's crown: `placeTray`.)
 *
 * - The same three snacks all day for this person (rules/snacks.ts `todaysSnacks`), the season's special among them
 *   once a week. A favorite already found wears a small heart; nothing is ever marked as missed or disliked.
 * - A non-modal dialog: labelled, focus moves to the first snack (quietly, without a ring for taps), Escape or the
 *   close button closes it and returns focus to Feed, a tap outside closes it. Every snack is a 44 px+ button.
 * - Asleep, it says so plainly: a snack wakes the companion up gently.
 * - Reduced motion: it fades. Lazy: this file, the snack art and the rules load in their own chunk.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import clsx from 'clsx';
import { Heart, X } from 'lucide-react';
import { focusQuietly, haptic, useLayer } from '@/design-system';
import { SnackArt } from '@/design-system/stickers/snacks';
import { mallowsChoice, snackById, todaysSnacks, type SnackId } from '@/game/rules/snacks';
import { useStage } from '@/game/scene/stageStore';
import { todayKey } from '@/game/services/progression';
import { useSeason } from '@/game/world/seasons';
import { useReduceMotion } from '@/features/home/ExpeditionCard';
import { StagePortrait } from '@/features/home/StagePortrait';
import { FEED_COPY as COPY } from '@/features/home/lines/care';
import { useCompanionAsleep } from '@/features/home/useCompanionAsleep';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { sound } from '@/sound/soundEngine';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSnackBook } from '@/stores/snackStore';
import { feedSnack } from './feed';

export type DockLayout = 'row' | 'column' | 'five' | 'fan';

interface Place {
  /** From the top edge (beside or below the dock), or — the fan on phones — from the bottom edge, just above the nav. */
  top?: number;
  bottom?: number | string;
  right: number;
  width: number;
  maxHeight: number;
  /** Where it grows from (toward the dock). */
  origin: string;
}

/**
 * A snack tile: in a wide tray (≥ 17rem, phones and desktop) four tall tiles in a row, art over the name; in a narrow
 * one (short phones, where the dock is the five) a 2 × 2 of low tiles, art beside the name, so the tray stays above
 * the Today sheet. Every tile is at least 44 px tall.
 */
const TILE =
  'flex h-full min-h-[3.25rem] w-full flex-row items-center gap-1.5 rounded-2xl px-1.5 py-1 text-left ring-1 transition active:scale-95 ' +
  '@[17rem]:min-h-[5.6rem] @[17rem]:flex-col @[17rem]:justify-start @[17rem]:gap-1 @[17rem]:px-1 @[17rem]:pt-2 @[17rem]:pb-1.5 @[17rem]:text-center';
const ART = 'relative grid size-9 shrink-0 place-items-center @[17rem]:size-11';
const NAME = 'line-clamp-2 min-w-0 text-[0.75rem] leading-tight font-extrabold break-words';

/** Gap between the dock and the tray, and the screen's side margin. */
const GAP = 8;
const EDGE = 16;
/** The wide tray's height (rem: its title row, a row of four tall tiles, its padding), for choosing where it fits. */
export const TRAY_REM = 10.25;

/**
 * Beside the dock (to its left, top-aligned) when there's room for the tray there; otherwise, and always for a dock
 * row, just below the dock, right-aligned with it. Sizes are in rem, so larger text gets a larger tray.
 *
 * b4 r3 (home): wide screens' dock column (`column`) is beside Mallow's crown, so the tray beside it covered the crown
 * (12 of 49 face points). There it opens above the dock instead, right-aligned with it, in the sky right of the crown
 * (Home frames Mallow's top at about 0.41 of the height); where that would run into the HUD's cards (`hud`: their right
 * and bottom edges; a narrow wide screen) or the room above is too short for it (larger text), it opens on the dock's
 * other side, over the Today panel's edge. Never over the island's middle.
 */
export function placeTray(
  dock: { top: number; bottom: number; left: number; right: number },
  layout: DockLayout,
  vw: number,
  vh: number,
  rem = 16,
  hud: { right: number; bottom: number } | null = null,
): Place {
  const want = 19.5 * rem;
  const least = 15 * rem;
  // (a dock that isn't laid out yet: under the top bar, across the screen)
  if (dock.right <= dock.left) return { top: 96, right: EDGE, width: Math.min(want, vw - 2 * EDGE), maxHeight: Math.max(160, vh - 96 - EDGE), origin: 'top right' };
  if (layout === 'fan') {
    // b4/home: just above the nav, across the screen (over the Today peek), so Mallow stays in view above it
    return { bottom: 'calc(var(--nav-h) + var(--safe-bottom) + 10px)', right: EDGE, width: Math.min(want, vw - 2 * EDGE), maxHeight: Math.max(160, Math.round(vh * 0.42)), origin: 'bottom right' };
  }
  if (layout === 'column') {
    const width = Math.min(want, dock.right - EDGE);
    const bottom = dock.top - GAP;
    const top = bottom - TRAY_REM * rem;
    const clearOfHud = !hud || dock.right - width >= hud.right + GAP || top >= hud.bottom + GAP;
    if (top >= EDGE && clearOfHud) return { bottom: vh - bottom, right: vw - dock.right, width, maxHeight: bottom - EDGE, origin: 'bottom right' };
    const w = Math.min(want, vw - dock.right - GAP - EDGE);
    return { top: dock.top, right: vw - dock.right - GAP - w, width: w, maxHeight: vh - dock.top - EDGE, origin: 'top left' };
  }
  const besideRoom = dock.left - GAP - EDGE;
  if (layout !== 'row' && besideRoom >= Math.min(want, least)) {
    const top = Math.max(EDGE, dock.top);
    return { top, right: vw - dock.left + GAP, width: Math.min(want, besideRoom), maxHeight: vh - top - EDGE, origin: 'top right' };
  }
  const top = dock.bottom + GAP;
  const right = Math.max(EDGE, vw - dock.right);
  return { top, right, width: Math.min(want, vw - right - EDGE), maxHeight: Math.max(160, vh - top - EDGE), origin: 'top right' };
}

function measure(dockEl: HTMLElement | null, layout: DockLayout): Place {
  const dock = (document.getElementById('tc-care-dock') ?? dockEl)?.getBoundingClientRect() ?? { top: 0, bottom: 0, left: 0, right: 0 };
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  // (b4 r3: the HUD's cards and buttons, where they end: the tray above the dock stays clear of them)
  let right = 0;
  let bottom = 0;
  for (const el of document.querySelectorAll('#tc-hud .glass, #tc-hud button')) {
    const r = el.getBoundingClientRect();
    if (r.width > 0) {
      right = Math.max(right, r.right);
      bottom = Math.max(bottom, r.bottom);
    }
  }
  return placeTray(dock, layout, window.innerWidth, window.innerHeight, rem, right > 0 ? { right, bottom } : null);
}

export function SnackTray({
  open,
  onClose,
  feedButton,
  dock,
  layout,
}: {
  open: boolean;
  onClose: () => void;
  feedButton: RefObject<HTMLButtonElement | null>;
  /** The care dock (the tray sits beside it; Home's `#tc-care-dock` wrapper when there is one). */
  dock: RefObject<HTMLElement | null>;
  layout: DockLayout;
}) {
  const navigate = useNavigate();
  const name = useProfile((s) => s.petName) || 'Mallow';
  const seed = useProgress((s) => s.deckSeed);
  const stage = useProgress((s) => s.stage);
  const season = useSeason();
  const favorites = useSnackBook((s) => s.favorites);
  const asleep = useCompanionAsleep();
  const reduce = useReduceMotion();
  const [day, setDay] = useState(() => todayKey());
  const [place, setPlace] = useState<Place | null>(null);
  const trayRef = useRef<HTMLElement>(null);
  const firstRef = useRef<HTMLButtonElement>(null);
  const snacks = useMemo(() => todaysSnacks(seed, day, season), [seed, day, season]);

  const close = (refocus: boolean) => {
    onClose();
    if (refocus) focusQuietly(feedButton.current);
  };
  useLayer(open, { onEscape: () => close(true), modal: false });

  // Opening: today's tray (a new day may have started since the last look), placed by the dock, focus on the first
  // snack, and a curious look from the companion if it's awake.
  useLayoutEffect(() => {
    if (!open) return;
    setDay(todayKey());
    setPlace(measure(dock.current, layout));
    const onResize = () => setPlace(measure(dock.current, layout));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [open, layout]);
  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => focusQuietly(firstRef.current), 30);
    // an idle thought gives way to the tray (on short phones its chip shares this corner); a reply stays
    const line = usePetLineStore.getState();
    if (line.text && line.ambient) usePetLineStore.setState({ text: null });
    const st = useStage.getState();
    if (!asleep && !st.cinematic) st.trigger('curious');
    // A tap anywhere else closes it (Feed itself toggles it).
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (target && (trayRef.current?.contains(target) || feedButton.current?.contains(target))) return;
      onClose();
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('pointerdown', onDown, true);
    };
    // (asleep is read when it opens; a nap starting while it's open changes nothing here)
  }, [open]);

  const give = (id: SnackId) => {
    haptic('light');
    close(true);
    feedSnack(id, { navigate });
  };

  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {open && place && (
        <motion.section
          key="snack-tray"
          ref={trayRef}
          id="tc-snack-tray"
          role="dialog"
          aria-modal="false"
          aria-labelledby="tc-snack-tray-title"
          className="fixed z-[45]"
          style={{ top: place.top, bottom: place.bottom, right: place.right, width: place.width, transformOrigin: place.origin }}
          initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.9, x: 10 }}
          animate={{ opacity: 1, scale: 1, x: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.94, x: 8 }}
          transition={reduce ? { duration: 0.18 } : { type: 'spring', stiffness: 420, damping: 30 }}
        >
          <div
            className="card-soft @container overflow-y-auto overscroll-contain p-3 shadow-[0_18px_40px_-18px_rgba(20,40,30,0.6)] hc:ring-2 hc:ring-ink"
            style={{ maxHeight: place.maxHeight }}
          >
            <div className="flex items-center gap-2">
              <h2 id="tc-snack-tray-title" className="min-w-0 flex-1 pl-1 font-display text-base leading-tight font-semibold text-ink">
                {COPY.trayTitle(name)}
              </h2>
              <button
                type="button"
                onClick={() => {
                  sound.play('ui_tap_soft');
                  close(true);
                }}
                className="-my-1 -mr-1 grid size-11 shrink-0 place-items-center rounded-full text-ink-soft transition hover:bg-surface-2 active:scale-95"
                aria-label={COPY.close}
              >
                <X size={20} strokeWidth={2.4} />
              </button>
            </div>
            {asleep && <p className="mt-0.5 mb-1 pl-1 text-xs leading-snug font-bold text-ink-soft">{COPY.trayAsleep(name)}</p>}
            <ul className="mt-1.5 grid grid-cols-2 gap-1.5 @[17rem]:grid-cols-4">
              {snacks.map((id, i) => {
                const snack = snackById(id)!;
                const loved = favorites.some((f) => f.id === id);
                return (
                  <li key={id} className="list-none">
                    <button
                      ref={i === 0 ? firstRef : undefined}
                      type="button"
                      onClick={() => give(id)}
                      data-snack={id}
                      aria-label={loved ? `${COPY.give(name, snack.give)}, ${COPY.favoriteLabel.toLowerCase()}` : COPY.give(name, snack.give)}
                      className={clsx(TILE, 'bg-surface-2 ring-line hover:bg-surface-3 hc:bg-surface hc:ring-2 hc:ring-ink')}
                    >
                      <span className={ART}>
                        <SnackArt snack={id} size={44} className="size-full" />
                        {loved && (
                          <span className="absolute -top-1 -right-1.5 grid size-5 place-items-center rounded-full bg-[#ff8fb0] text-white ring-2 ring-surface" aria-hidden>
                            <Heart size={10} fill="currentColor" strokeWidth={0} />
                          </span>
                        )}
                      </span>
                      <span className={clsx(NAME, 'text-ink')}>{snack.name}</span>
                    </button>
                  </li>
                );
              })}
              <li className="list-none">
                <button
                  type="button"
                  onClick={() => give(mallowsChoice(snacks, seed, useSnackBook.getState()))}
                  data-snack="choice"
                  aria-label={COPY.choiceLabel(name)}
                  className={clsx(
                    TILE,
                    'bg-[#effae6] ring-[#bfe6a2] hover:bg-[#e4f6d6] dark:bg-[#22331f] dark:ring-[#3f6a36] dark:hover:bg-[#2a3d26] hc:bg-surface hc:ring-2 hc:ring-ink',
                  )}
                >
                  <span className={clsx(ART, '[&>svg]:size-[95%]')}>
                    <StagePortrait stage={stage} size={42} />
                  </span>
                  <span className={clsx(NAME, 'text-[#2d6a2a] dark:text-[#c8f0b4] hc:text-ink')}>{COPY.choice(name)}</span>
                </button>
              </li>
            </ul>
          </div>
        </motion.section>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export default SnackTray;
