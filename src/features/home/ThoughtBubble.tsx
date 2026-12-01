/**
 * The companion's thought bubble — anchored to its head in screen space
 * (WorldDirector publishes the projected position to the stage store).
 * Short phones (portrait under 640×720, or under 500 tall) have no room for a bubble: the same lines show as a
 * compact speech chip under the HUD instead, in the toasts' own slot (D-072), below any toast and left of the dock.
 */
import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { create } from 'zustand';
import { useStage } from '@/game/scene/stageStore';
import { useToastSlot } from '@/design-system';
import { useReduceMotion } from './ExpeditionCard';
import { useProgress } from '@/stores/progressStore';
import { usePet } from '@/stores/petStore';
import { useHabits } from '@/stores/habitStore';
import { useSettings } from '@/stores/settingsStore';
import { dateKey, dayPartForHour, diffDays } from '@/utils/time';
import { idleLine, type LineContext } from './petLines';

/** What the companion knows right now: its form, its place, how long you've been friends, today's steps. */
function lineContext(hour: number, greeting = false): LineContext {
  const { timeZone, dayStartHour } = useSettings.getState();
  const { stage, evolutionHistory } = useProgress.getState();
  const today = dateKey(new Date(), timeZone, dayStartHour);
  const hatchedAt = Date.parse(evolutionHistory[0]?.at ?? '');
  const daysTogether = Number.isFinite(hatchedAt)
    ? diffDays(today, dateKey(new Date(hatchedAt), timeZone, dayStartHour)) + 1
    : null;
  let stepsToday = 0;
  for (const c of Object.values(useHabits.getState().completions)) if (c.dateKey === today) stepsToday += 1;
  return { part: dayPartForHour(hour), stage, world: usePet.getState().environment, daysTogether, stepsToday, greeting };
}

interface LineState {
  text: string | null;
  id: number;
  /** An idle thought (the every-half-minute chatter) rather than a reply to something the person did. */
  ambient: boolean;
  say: (text: string, ms?: number, ambient?: boolean) => void;
}

let hideTimer: number | undefined;

export const usePetLineStore = create<LineState>((set, get) => ({
  text: null,
  id: 0,
  ambient: false,
  say: (text, ms = 4200, ambient = false) => {
    // Idle chatter never cuts off a reply that is still showing (a return, a step, the morning hello).
    if (ambient && get().text && !get().ambient) return;
    window.clearTimeout(hideTimer);
    set({ text, id: get().id + 1, ambient });
    hideTimer = window.setTimeout(() => set({ text: null }), ms);
  },
}));

export function usePetLine() {
  return usePetLineStore((s) => s.say);
}

export function ThoughtBubble({ hour, asleep, hidden }: { hour: number; asleep: boolean; hidden?: boolean }) {
  const text = usePetLineStore((s) => s.text);
  const id = usePetLineStore((s) => s.id);
  const ambient = usePetLineStore((s) => s.ambient);
  const say = usePetLineStore((s) => s.say);
  const pos = useStage((s) => s.petScreen);
  const cinematic = useStage((s) => s.cinematic);

  // Occasional ambient thoughts (never more than one every ~30s), never one of the last 20 said.
  useEffect(() => {
    const first = window.setTimeout(() => {
      if (!asleep) say(idleLine(lineContext(hour, true)), undefined, true);
    }, 2500);
    const t = window.setInterval(() => {
      if (!asleep && document.visibilityState === 'visible') say(idleLine(lineContext(hour)), undefined, true);
    }, 32_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(t);
    };
  }, [hour, asleep, say]);

  // No room for a bubble on short phones, portrait or landscape (in landscape it covered the HUD's line): the line
  // shows as a one-line chip under the HUD instead.
  const short = typeof window !== 'undefined' && ((window.innerWidth < 640 && window.innerHeight < 720) || window.innerHeight < 500);
  const show = !!text && !hidden && !cinematic && !asleep && (short || pos.visible);
  const band = useStage((s) => s.band);
  // A toast showing in Home's top slot (under the HUD) pushes the bubble down below it.
  const toastBottom = useToastSlot((s) => s.stackBottom);
  const reduce = useReduceMotion();
  const narrow = typeof window !== 'undefined' && window.innerWidth < 640;
  if (short) {
    return (
      <div className="pointer-events-none fixed inset-0 z-20">
        <p className="sr-only" aria-live="polite">
          {text && !ambient ? text : ''}
        </p>
        <AnimatePresence>{show && <SpeechChip key={id} text={text} toastBottom={toastBottom} reduce={reduce} />}</AnimatePresence>
      </div>
    );
  }
  // Phones: centered in the free gap between the HUD and the companion's head.
  const topAnchored = narrow && !!band;
  const x = narrow ? Math.min(0.7, Math.max(0.3, pos.x - 0.06)) : Math.max(0.2, pos.x - 0.15);
  const y = topAnchored ? band!.top + 0.005 : Math.max(0.24, pos.y - 0.2);
  const top = topAnchored && toastBottom !== null ? `max(${(y * 100).toFixed(2)}%, ${toastBottom + 8}px)` : `${y * 100}%`;
  // Phones: keep the bubble in the open space left of the care dock (larger text widens the dock).
  const dockLeft =
    topAnchored && typeof document !== 'undefined'
      ? (document.getElementById('tc-care-dock')?.getBoundingClientRect().left ?? window.innerWidth * 0.8)
      : 0;
  const phoneBox = topAnchored ? { left: 16, maxWidth: Math.max(150, Math.min(260, dockLeft - 28)) } : null;
  return (
    <div className="pointer-events-none fixed inset-0 z-20">
      {/* Screen readers hear the lines a tap, a step or a return brought on, never the idle chatter every half minute. */}
      <p className="sr-only" aria-live="polite">
        {text && !ambient ? text : ''}
      </p>
      <AnimatePresence>
        {show && (
          <motion.div
            key={id}
            aria-hidden
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6, y: 10 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.85, y: -6 }}
            transition={reduce ? { duration: 0.2 } : { type: 'spring', stiffness: 380, damping: 24 }}
            className={topAnchored ? 'absolute transition-[top] duration-300 ease-out' : 'absolute max-w-[min(46vw,260px)] -translate-x-1/2 -translate-y-full sm:max-w-[260px]'}
            style={phoneBox ? { ...phoneBox, left: Math.max(16, Math.min(x * window.innerWidth - phoneBox.maxWidth / 2, dockLeft - 12 - phoneBox.maxWidth)), top } : { left: `${x * 100}%`, top: `${y * 100}%` }}
          >
            <div className="relative rounded-[1.25rem] bg-white/92 px-4 py-2.5 text-[0.95rem] font-semibold text-[#2b3a30] shadow-[0_10px_28px_-12px_rgba(30,50,40,0.5)] ring-1 ring-black/5 dark:bg-[#22352a]/95 dark:text-cream">
              {text}
              <span className="absolute -bottom-2 left-1/2 size-4 rounded-full bg-white/92 dark:bg-[#22352a]/95" />
              <span className="absolute -bottom-4 left-[45%] size-2 rounded-full bg-white/92 dark:bg-[#22352a]/95" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * The speech chip: one line under the HUD (a long line may take a second rather than lose its end). It sits in the
 * toast slot's lane: left of the care dock, below a toast that is showing there; in landscape (toasts go to the
 * bottom) it keeps to the left of the companion and the dock's row.
 */
function SpeechChip({ text, toastBottom, reduce }: { text: string | null; toastBottom: number | null; reduce: boolean }) {
  const vw = window.innerWidth;
  const hud = document.getElementById('tc-hud')?.getBoundingClientRect().bottom ?? 90;
  const dock = document.getElementById('tc-care-dock')?.getBoundingClientRect();
  const top = Math.max(Math.round(hud) + 8, toastBottom === null ? 0 : toastBottom + 6);
  // The dock beside the chip's row bounds it on the right; a wide (landscape) screen also keeps it clear of the face.
  const beside = dock && dock.width > 0 && dock.top < top + 48 && dock.bottom > top ? dock.left - 8 : vw - 16;
  const maxWidth = Math.max(160, Math.min(beside, vw > window.innerHeight ? vw * 0.44 : vw) - 16);
  return (
    <motion.div
      aria-hidden
      data-speech-chip=""
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, y: -4 }}
      transition={reduce ? { duration: 0.2 } : { type: 'spring', stiffness: 420, damping: 30 }}
      className="absolute left-4 transition-[top] duration-300 ease-out reduced:transition-none"
      style={{ top, maxWidth }}
    >
      <p className="flex items-start gap-1.5 rounded-[1.1rem] bg-white/92 py-1.5 pr-3 pl-2 text-[0.84rem] leading-snug font-semibold text-[#2b3a30] shadow-[0_8px_22px_-12px_rgba(30,50,40,0.55)] ring-1 ring-black/5 dark:bg-[#22352a]/95 dark:text-cream hc:bg-surface hc:text-ink hc:ring-2 hc:ring-ink">
        <span className="mt-[0.4em] size-2 shrink-0 rounded-full bg-[#7bc043] ring-2 ring-[#dff3b0] dark:ring-[#2f4a37]" />
        <span className="line-clamp-2">{text}</span>
      </p>
    </motion.div>
  );
}
