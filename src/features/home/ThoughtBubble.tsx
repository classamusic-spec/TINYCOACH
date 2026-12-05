/**
 * The companion's thought bubble — anchored to its head in screen space
 * (WorldDirector publishes the projected position to the stage store).
 * Short phones (portrait under 640×720, or under 500 tall) have no room for a bubble: the same lines show as a
 * compact speech chip under the HUD instead, in the toasts' own slot (D-072), left of the dock.
 *
 * One at a time in that lane (flavor pass, shell): a toast and the chip together covered Mallow's face at 390×664.
 * While a toast shows there, a line waits (its time paused) and then shows for its full time; idle chatter just
 * skips its turn. Screen readers hear the line at once, as before. Taller screens keep the bubble by the head.
 *
 * b4/home (one message lane): on every phone the line lives in the same lane as the toasts, under the HUD, one at a
 * time — the chip on short phones, the bubble (its tail toward Mallow) on tall ones — centred over Mallow where the
 * screen allows. HomeScreen keeps the camera's band below the lane, so a line never reaches Mallow's face, and the
 * lane is never over the HUD or the open sheet's header (lines hide while the sheet is up). Wide screens keep the
 * bubble by the head.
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
import { togetherLive } from '@/stores/togetherStore';
import { timelapseOpen, useTimelapse } from '@/features/marks/timelapseStore';
import { dateKey, dayPartForHour, diffDays } from '@/utils/time';
import { idleLine, plainLine, skipIdleTurn, type LineContext } from './petLines';
import { seasonIdleLine } from './lines/seasonHook';
import { LANE_GAP } from './homeLayout';
import { useLaneTaken } from './cardRest';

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

  // Occasional ambient thoughts (never more than one every ~30s), never one of the last 20 said. (b7: none while you
  // do something together: Mallow's own rare lines take their place, features/together/actions.ts; and none while the
  // monthly time-lapse plays, below; b10: none while Mallow is inside its cottage — its thoughts would float over an
  // empty lawn; a knock still gets its answer)
  useEffect(() => {
    const quiet = () => asleep || togetherLive() || timelapseOpen() || useStage.getState().inside;
    const first = window.setTimeout(() => {
      if (!quiet()) say(idleLine(lineContext(hour, true)), undefined, true);
    }, 2500);
    const t = window.setInterval(() => {
      // (now and then an in-season thought: features/home/lines/seasons.ts)
      if (!quiet() && document.visibilityState === 'visible') say(seasonIdleLine() ?? idleLine(lineContext(hour)), undefined, true);
    }, 32_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(t);
    };
  }, [hour, asleep, say]);

  // No room for a bubble on short phones, portrait or landscape (in landscape it covered the HUD's line): the line
  // shows as a compact speech chip under the HUD instead (one line; a long one may take a second rather than lose its end).
  const short = typeof window !== 'undefined' && ((window.innerWidth < 640 && window.innerHeight < 720) || window.innerHeight < 500);
  // b4/home: every phone has the one lane under the HUD (the bubble on tall phones sits in it too)
  const narrow = typeof window !== 'undefined' && window.innerWidth < 640;
  const inLane = short || narrow;
  // The lane holds one thing at a time: while a toast is there, a reply waits and idle chatter skips.
  // (read from the toasts themselves: the stack's measured bottom can lag behind a toast's exit)
  const anyToast = useToasts((s) => s.toasts.length > 0);
  const topLane = useToastSlot((s) => s.slot?.edge === 'top');
  // (b4/home: …and until the last toast has finished leaving, so a waiting line never cross-fades over it)
  const toastLeaving = useToastSlot((s) => s.stackBottom !== null);
  // (b4 r2: …and while a tall card on a short phone has given the lane's room to Mallow: cardRest.ts useLaneTaken)
  const laneTaken = useLaneTaken((s) => s.taken);
  // (b4 r2: wide screens keep one message at a time too: the bubble by Mallow's head waits while a toast is up above
  // the nav, and steps out at once when one comes, so a toast and a line never show together)
  const laneBusy = inLane ? (topLane && (anyToast || toastLeaving)) || laneTaken : anyToast || toastLeaving;
  // (b7 audit) The monthly time-lapse ("Play your month", its end card and postcard: features/marks) is quiet like a
  // cinematic or Watch mode: no line shows over it, and whatever is said meanwhile (or still showing as it opens) is
  // let go, so nothing turns up out of place afterwards either.
  const timelapse = useTimelapse((s) => s.open);
  useEffect(() => {
    if (timelapse && usePetLineStore.getState().text) usePetLineStore.setState({ text: null, waiting: false });
  }, [timelapse, id]);
  const wantLine = !!text && !hidden && !cinematic && !timelapse && (!asleep || sleepTalk) && (inLane || pos.visible);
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
  const x = Math.max(0.2, pos.x - 0.15);
  const y = Math.max(0.24, pos.y - 0.2);
  let box: CSSProperties | undefined;
  if (inLane && show) {
    // The lane: under the HUD (D-072's toast lane), centred over the companion where the screen allows (the widest a
    // line can be stays inside the screen's 16 px edges); a landscape phone keeps it left of the companion's face.
    const vw = window.innerWidth;
    const top = Math.round(document.getElementById('tc-hud')?.getBoundingClientRect().bottom ?? 90) + LANE_GAP;
    const landscape = vw > window.innerHeight;
    const maxWidth = landscape ? Math.max(160, vw * 0.44 - 16) : Math.min(short ? 300 : 280, vw - 32);
    const centre = landscape ? 16 + maxWidth / 2 : Math.min(vw - 16 - maxWidth / 2, Math.max(16 + maxWidth / 2, pos.x * vw));
    box = { left: centre, top, maxWidth };
  }
  return (
    <div className="pointer-events-none fixed inset-0 z-20">
      {/* Screen readers hear the lines a tap, a step or a return brought on, never the idle chatter every half minute. */}
      <p className="sr-only" aria-live="polite">
        {text && !ambient ? text : ''}
      </p>
      {/* (b4/home: a toast taking the lane makes the line step out at once, so the two never cross-fade over each other.
          b7 audit: a line another one replaces — the morning reveal's over an idle thought, say — is cut at once while
          the new one fades in from nothing, so text never sits over text and nothing waits; so is a line showing as the
          time-lapse opens) */}
      <AnimatePresence custom={show || timelapse ? 'cut' : laneBusy ? 'quick' : 'out'}>
        {show && (
          <motion.div
            key={id}
            aria-hidden
            data-chip={short || undefined}
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6, y: 10 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit="out"
            variants={{
              out: (how: 'cut' | 'quick' | 'out') =>
                how === 'cut'
                  ? { opacity: 0, transition: { duration: 0 } }
                  : how === 'quick'
                    ? { opacity: 0, transition: { duration: 0.06 } }
                    : reduce
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 0.85, y: -6 },
            }}
            transition={reduce ? { duration: 0.2 } : { type: 'spring', stiffness: 380, damping: 24 }}
            data-lane-item={inLane || undefined}
            className={inLane ? 'absolute w-max -translate-x-1/2 transition-[top] duration-300 ease-out' : 'absolute max-w-[min(46vw,260px)] -translate-x-1/2 -translate-y-full sm:max-w-[260px]'}
            style={box ?? { left: `${x * 100}%`, top: `${y * 100}%` }}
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
