/**
 * The companion's thought bubble — anchored to its head in screen space
 * (WorldDirector publishes the projected position to the stage store).
 * Short phones (portrait under 640×720, or under 500 tall) have no room for a bubble: the same lines show as a
 * compact speech chip under the HUD instead, in the toasts' own slot (D-072), left of the dock.
 *
 * One at a time in that lane (flavor pass, shell): a toast and the chip together covered Mallow's face at 390×664.
 * While a toast shows there, a line waits (its time paused) and then shows for its full time; idle chatter just
 * skips its turn. Screen readers hear the line at once, as before. Taller screens keep the bubble by the head.
 */
import { useEffect, type CSSProperties } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { create } from 'zustand';
import { useStage } from '@/game/scene/stageStore';
import { useToasts, useToastSlot } from '@/design-system';
import { useProgress } from '@/stores/progressStore';
import { usePet } from '@/stores/petStore';
import { useHabits } from '@/stores/habitStore';
import { useSettings } from '@/stores/settingsStore';
import { dateKey, dayPartForHour, diffDays } from '@/utils/time';
import { idleLine, plainLine, skipIdleTurn, type LineContext } from './petLines';
import { seasonIdleLine } from './lines/seasonHook';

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
  /** touch: a sleepy mumble when it's poked while asleep ("five more minutes"): shown even though it sleeps. */
  sleepTalk: boolean;
  /** How long this line shows. */
  ms: number;
  /** Waiting for its turn in the short-phone lane (a toast is there): its time hasn't started. */
  waiting: boolean;
  say: (text: string, ms?: number, ambient?: boolean, sleepTalk?: boolean) => void;
  /** The line waits (its time stops); `go` gives it its full time again. */
  wait: () => void;
  go: () => void;
}

let hideTimer: number | undefined;

export const usePetLineStore = create<LineState>((set, get) => ({
  text: null,
  id: 0,
  ambient: false,
  sleepTalk: false,
  ms: 4200,
  waiting: false,
  say: (text, ms = 4200, ambient = false, sleepTalk = false) => {
    // Idle chatter never cuts off a reply that is still showing (a return, a step, the morning hello).
    if (ambient && get().text && !get().ambient) return;
    // voice (flavor pass, docs/design/VOICE.md): Calm mode's low stimulation is plainer: no "!", half the idle thoughts.
    if (useSettings.getState().calm?.lowStim) {
      if (ambient && skipIdleTurn()) return;
      text = plainLine(text);
    }
    window.clearTimeout(hideTimer);
    set({ text, id: get().id + 1, ambient, sleepTalk, ms, waiting: false });
    hideTimer = window.setTimeout(() => set({ text: null, waiting: false }), ms);
  },
  wait: () => {
    if (!get().text || get().waiting) return;
    window.clearTimeout(hideTimer);
    set({ waiting: true });
  },
  go: () => {
    if (!get().waiting) return;
    set({ waiting: false });
    hideTimer = window.setTimeout(() => set({ text: null }), get().ms);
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
  const sleepTalk = usePetLineStore((s) => s.sleepTalk);
  const pos = useStage((s) => s.petScreen);
  const cinematic = useStage((s) => s.cinematic);

  // Occasional ambient thoughts (never more than one every ~30s), never one of the last 20 said.
  useEffect(() => {
    const first = window.setTimeout(() => {
      if (!asleep) say(idleLine(lineContext(hour, true)), undefined, true);
    }, 2500);
    const t = window.setInterval(() => {
      // (now and then an in-season thought: features/home/lines/seasons.ts)
      if (!asleep && document.visibilityState === 'visible') say(seasonIdleLine() ?? idleLine(lineContext(hour)), undefined, true);
    }, 32_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(t);
    };
  }, [hour, asleep, say]);

  // No room for a bubble on short phones, portrait or landscape (in landscape it covered the HUD's line): the line
  // shows as a compact speech chip under the HUD instead (one line; a long one may take a second rather than lose its end).
  const short = typeof window !== 'undefined' && ((window.innerWidth < 640 && window.innerHeight < 720) || window.innerHeight < 500);
  const band = useStage((s) => s.band);
  // A toast showing in Home's top slot (under the HUD) pushes the bubble down below it.
  const toastBottom = useToastSlot((s) => s.stackBottom);
  // The short-phone lane holds one thing at a time: while a toast is there, a reply waits and idle chatter skips.
  // (read from the toasts themselves: the stack's measured bottom can lag behind a toast's exit)
  const anyToast = useToasts((s) => s.toasts.length > 0);
  const topLane = useToastSlot((s) => s.slot?.edge === 'top');
  const laneBusy = short && anyToast && topLane;
  const wantLine = !!text && !hidden && !cinematic && (!asleep || sleepTalk) && (short || pos.visible);
  const hold = laneBusy && wantLine && !ambient;
  useEffect(() => {
    if (hold) usePetLineStore.getState().wait();
    else usePetLineStore.getState().go();
  }, [hold, id]);
  // Leaving Home with a line still waiting: it isn't said later out of the blue.
  useEffect(
    () => () => {
      if (usePetLineStore.getState().waiting) usePetLineStore.setState({ text: null, waiting: false });
    },
    [],
  );
  const show = wantLine && !laneBusy;
  // Reduced motion (Settings, or the OS on "System", as SettingsSync resolves it on <html>): fades only.
  const reduce = document.documentElement.dataset.motion === 'reduced';
  const narrow = typeof window !== 'undefined' && window.innerWidth < 640;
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
  let box: CSSProperties | undefined;
  if (short && show) {
    // The speech chip: under the HUD in the toasts' own lane (D-072; it waits while a toast is there), left of the care
    // dock when it sits beside it; a landscape phone also keeps it left of the companion's face.
    const vw = window.innerWidth;
    const chipTop = Math.round(document.getElementById('tc-hud')?.getBoundingClientRect().bottom ?? 90) + 8;
    const dock = document.getElementById('tc-care-dock')?.getBoundingClientRect();
    const right = dock && dock.top < chipTop + 48 && dock.bottom > chipTop ? dock.left - 8 : vw - 16;
    box = { left: 16, top: chipTop, maxWidth: Math.max(160, Math.min(right, vw > window.innerHeight ? vw * 0.44 : vw) - 16) };
  }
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
            data-chip={short || undefined}
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6, y: 10 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.85, y: -6 }}
            transition={reduce ? { duration: 0.2 } : { type: 'spring', stiffness: 380, damping: 24 }}
            className={short || topAnchored ? 'absolute transition-[top] duration-300 ease-out' : 'absolute max-w-[min(46vw,260px)] -translate-x-1/2 -translate-y-full sm:max-w-[260px]'}
            style={
              box ??
              (phoneBox
                ? { ...phoneBox, left: Math.max(16, Math.min(x * window.innerWidth - phoneBox.maxWidth / 2, dockLeft - 12 - phoneBox.maxWidth)), top }
                : { left: `${x * 100}%`, top: `${y * 100}%` })
            }
          >
            <div
              className={`relative rounded-[1.25rem] bg-white/92 font-semibold text-[#2b3a30] shadow-[0_10px_28px_-12px_rgba(30,50,40,0.5)] ring-1 ring-black/5 dark:bg-[#22352a]/95 dark:text-cream hc:bg-surface hc:text-ink hc:ring-2 hc:ring-ink ${short ? 'line-clamp-2 px-3 py-1.5 text-[0.84rem] leading-snug' : 'px-4 py-2.5 text-[0.95rem]'}`}
            >
              {text}
              {!short && (
                <>
                  <span className="absolute -bottom-2 left-1/2 size-4 rounded-full bg-white/92 dark:bg-[#22352a]/95" />
                  <span className="absolute -bottom-4 left-[45%] size-2 rounded-full bg-white/92 dark:bg-[#22352a]/95" />
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
