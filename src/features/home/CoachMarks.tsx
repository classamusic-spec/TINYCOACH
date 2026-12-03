/**
 * First-run Home tour: gentle spotlights. Day one (flavor pass, calm by design) shows two — the next step and care;
 * the Sunbeam's trip tip joins only once trips are shown (a demo, a garden from before), and on a new garden it
 * becomes part of the trips introduction on day 2 (features/disclosure).
 * - Starts once the companion has said hello (its arrival bubble), never on top of another dialog.
 * - A light scrim (0.45) with two cut-outs: the spotlighted target and the companion, who stays in view.
 * - The tip goes wherever it covers neither: below or above the target, beside the companion’s space; on
 *   phones the target first scrolls to the top of the Today sheet to make room.
 * Skippable at any point, shown once (profile.tutorialDone), paused during cinematics, instant under reduced
 * motion. Adult Home only — the Little Sprouts app never mounts it.
 *
 * Night start (trips batch): someone who finishes onboarding in the evening (from NIGHT_FROM_HOUR, or inside the
 * bedtime window) gets one more tip at the end — tuck the companion in for a dream to tell in the morning — with
 * a button that does the tuck-in (a dream starts: one at a time, so only while nothing is packed or away). A
 * skipped tour gets the same hint as the companion's own line. Only once trips are shown (a dream is a trip).
 *
 * "Show me" (flavor pass): an introduction note's request (features/disclosure/spotlight.ts) walks through what just
 * appeared with the same spotlight — never over the first-run tour, and only the parts that are on screen.
 *
 * It rides in Home's moments chunk (moments/HomeMoments.tsx renders it), so the tour most people see once is not part
 * of every first load; like the moments, it takes what Home's first load has from the moments host (moments/host.ts).
 *
 * b4/home: on phones the Today sheet rests as a one-row peek and care is one round button (CareFan.tsx). A tip whose
 * target lives further down the sheet (the Sunbeam, the week strip, bonus quests) opens the sheet first and lets it rest
 * again when the walk ends; the care tip says what the round button does.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import { useProfile } from '@/stores/profileStore';
import { useSettings } from '@/stores/settingsStore';
import { gameEvents } from '@/game/core/events';
import { sound } from '@/sound/soundEngine';
import { localHour } from '@/utils/time';
import { useWatch } from '@/features/watch/watchStore';
import { shownNow } from '@/features/disclosure/store';
import { findTarget, showable, showSpotlight, useSpotlight } from '@/features/disclosure/spotlight';
import { host } from './moments/host';
import { TODAY_OPEN_EVENT } from './homeLayout';
import { TODAY_REST_EVENT } from '@/features/focus/todayTools';

interface Mark {
  target: string;
  title: string;
  body: (pet: string) => string;
  /** The night-start tip: its button tucks the companion in. */
  night?: boolean;
}

/** The last tip for a night start: a tuck-in tonight brings a dream story in the morning. */
const nightMark = (): Mark => ({ target: 'tc-care-dock', title: host().TRIP_COPY.nightTitle, body: host().TRIP_COPY.nightBody, night: true });

/** Evening or the bedtime window, trips shown, and nothing packed or away (so a tuck-in really starts a dream). */
function nightStart(): boolean {
  const s = useSettings.getState();
  const h = host();
  return shownNow('trips') && h.isNight(localHour(new Date(), s.timeZone), s) && h.canStart(h.useExpeditions.getState());
}

/** The care dock's tuck-in (CareDock `act('tuck')`), from the night tip's button: a dream sets off (expeditions.ts). */
function tuckIn() {
  const { rewarded } = host().usePet.getState().care('tuck');
  host().useStage.getState().trigger('yawn');
  sound.play('pet_sleep');
  gameEvents.emit('care:done', { action: 'tuck', rewarded });
}

/** Day one's tour (calm by design): the next step and care, nothing else. */
const MARKS: Mark[] = [
  {
    target: 'tc-next-step',
    title: 'One tiny step at a time',
    body: (pet) => `${pet} suggests a next step. Tap the big circle when it’s done — that’s the whole trick.`,
  },
  {
    target: 'tc-care-dock',
    title: 'Care, whenever you like',
    // (phones: one round button that opens the five; wide screens: the dock's five buttons)
    body: (pet) =>
      document.getElementById('tc-care-dock')?.dataset.layout === 'fan'
        ? `This button opens care: water, sunshine, a snack, play and a nap. It’s always optional — ${pet} never gets sad if you’re busy.`
        : `Water, sunshine, snacks, play and naps make ${pet} glow. It’s always optional — ${pet} never gets sad if you’re busy.`,
  },
];

/** b4/home: inside the Today sheet but past its resting peek (phones), so the sheet must open to show it. */
function pastThePeek(target: string): boolean {
  const el = findTarget(target);
  return !!el?.closest('#tc-today-scroll') && !el.closest('[data-peek-region]') && window.innerWidth < 1024;
}

/** The Sunbeam and the bag: only once trips are shown (a new garden meets it in the trips introduction, day 2). */
const SUNBEAM_MARK: Mark = {
  target: 'tc-sunbeam',
  title: 'Fill today’s Sunbeam',
  body: (pet) => `Every tiny step adds a sunbeam, and your first one packs ${pet}’s bag for a little trip. Fill it, and a postcard rides along.`,
};

/** The tour for now: day one's two tips, the Sunbeam's once trips are shown, and the night tip at night. */
function tourMarks(): Mark[] {
  const marks = [...MARKS, ...(shownNow('trips') ? [SUNBEAM_MARK] : [])].filter((m) => document.getElementById(m.target));
  const night = nightMark();
  return marks.length && nightStart() && document.getElementById(night.target) ? [...marks, night] : marks;
}

interface Run {
  kind: 'tour' | 'spot';
  marks: Mark[];
}

const PAD = 8;
const GAP = 10;
/** Let the arrival bubble be read before the tour takes over the screen. */
const AFTER_HELLO_MS = 2400;
/** No hello (e.g. a sleepy companion at night): start anyway. */
const FALLBACK_MS = 4500;

type Box = { x: number; y: number; w: number; h: number };
const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** The companion's space on screen: an ellipse around its middle, sized from the band Home leaves for it. */
function companionBox(pet: { x: number; y: number; visible: boolean }, band: { top: number; bottom: number; left: number; right: number } | null, vw: number, vh: number): Box | null {
  if (!pet.visible) return null;
  const bandH = band ? (band.bottom - band.top) * vh : vh * 0.4;
  const bandW = band ? (band.right - band.left) * vw : vw;
  // (b4/home: the phone band is much taller now that the sheet rests as one row, so the cut-out is sized more tightly)
  const r = Math.max(64, Math.min(170, bandH * 0.26, bandW * 0.32));
  const cx = pet.x * vw;
  const cy = pet.y * vh;
  return { x: cx - r, y: cy - r * 1.1, w: r * 2, h: r * 2.2 };
}

export function CoachMarks() {
  const { useStage, usePetLineStore, useReducedMotion, useLayer, modalLayerOpen, focusQuietly, motion, Button, TRIP_COPY: TRIP } = host();
  // (Watch mode: the tour and "Show me" wait, like everything else on Home's interface)
  const watching = useWatch((s) => s.watching);
  const tutorialDone = useProfile((s) => s.tutorialDone);
  const onboarded = useProfile((s) => s.onboarded);
  const setProfile = useProfile((s) => s.set);
  const petName = useProfile((s) => s.petName) || 'Your companion';
  // A cinematic or Watch mode pauses the tour (it comes back after).
  const paused = useStage((s) => !!s.cinematic) || watching;
  const pet = useStage((s) => s.petScreen);
  const band = useStage((s) => s.band);
  const motionPref = useSettings((s) => s.motion);
  const systemReduce = useReducedMotion();
  const reduce = motionPref === 'reduced' || (motionPref === 'system' && !!systemReduce);
  const [run, setRun] = useState<Run | null>(null);
  const marks = run?.marks ?? null;
  const request = useSpotlight((s) => s.request);
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<Box | null>(null);
  const [vw, setVw] = useState(() => window.innerWidth);
  const [vh, setVh] = useState(() => window.innerHeight);
  const [tipTop, setTipTop] = useState<number | null>(null);
  /** Where the spotlight ends when the tip had to sit over the target's lower part (null = the whole target). */
  const [clip, setClip] = useState<number | null>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const tried = useRef<string | null>(null);
  const maskId = `tc-tour-${useId().replace(/[^\w-]/g, '')}`;
  const touring = onboarded && !tutorialDone;
  const active = touring && !paused;

  // Wait for the companion's hello on Home (its first thought bubble), then start — never over another dialog.
  useEffect(() => {
    if (!active || run) return;
    const said = usePetLineStore.getState().id;
    let timer = 0;
    let scheduled = false;
    const attempt = () => {
      if (modalLayerOpen()) {
        timer = window.setTimeout(attempt, 600);
        return;
      }
      const found = tourMarks();
      if (!found.length) return;
      // The tour takes over from here: let the hello bubble go so the scrim never cuts it in half.
      usePetLineStore.setState({ text: null });
      setI(0);
      setRun({ kind: 'tour', marks: found });
    };
    const schedule = (delay: number) => {
      if (scheduled) return;
      scheduled = true;
      window.clearTimeout(timer);
      timer = window.setTimeout(attempt, delay);
    };
    const unsub = usePetLineStore.subscribe((s) => {
      if (s.id !== said) schedule(AFTER_HELLO_MS);
    });
    timer = window.setTimeout(() => schedule(0), FALLBACK_MS);
    return () => {
      unsub();
      window.clearTimeout(timer);
    };
  }, [active, run]);

  // "Show me" from an introduction note: the parts on screen, one at a time (never over the first-run tour).
  useEffect(() => {
    if (!request || touring || paused || run) return;
    const found: Mark[] = request.marks.filter((m) => showable(m.target)).map((m) => ({ target: m.target, title: m.title, body: () => m.body }));
    if (!found.length) {
      showSpotlight(null);
      request.done();
      return;
    }
    setI(0);
    setRun({ kind: 'spot', marks: found });
  }, [request, touring, paused, run]);

  const mark = marks?.[i] ?? null;
  const open = !!run && !!mark && !paused && (run.kind === 'spot' || touring);

  // b4/home: the walk opened the resting sheet to light something inside it: it rests again when the walk ends
  const openedSheet = useRef(false);
  const close = () => {
    document.getElementById('tc-today-scroll')?.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    if (openedSheet.current) {
      openedSheet.current = false;
      window.dispatchEvent(new Event(TODAY_REST_EVENT));
    }
    if (run?.kind === 'spot') {
      const req = useSpotlight.getState().request;
      setRun(null);
      showSpotlight(null);
      req?.done();
      return;
    }
    setProfile({ tutorialDone: true });
    setRun(null);
    // Skipped before the night tip: the companion says it itself (its bubble shows when there's room and it's awake).
    if (marks && marks[i]?.night !== true && marks.some((m) => m.night)) {
      window.setTimeout(() => {
        if (nightStart()) usePetLineStore.getState().say(TRIP.nightLine, 6000);
      }, 900);
    }
  };
  // Escape closes the tour, and the app behind it is inert while it's up (one layer at a time).
  useLayer(open, { onEscape: close });

  // Bring the target into view (the Sunbeam lives further down the sheet on phones; b4/home: past the resting peek,
  // the sheet opens first).
  useEffect(() => {
    if (!open || !mark) return;
    setTipTop(null);
    setClip(null);
    tried.current = null;
    if (pastThePeek(mark.target)) {
      openedSheet.current = true;
      window.dispatchEvent(new Event(TODAY_OPEN_EVENT));
    }
    findTarget(mark.target)?.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
  }, [open, mark, reduce]);
  // Focus "Next" once the tip has found its place (a hidden tip can't take focus).
  const placed = tipTop !== null;
  useEffect(() => {
    if (open && placed) focusQuietly(nextRef.current, { preventScroll: true });
  }, [open, mark, placed]);

  // Track the target every frame (sheet springs, scrolling, resizes).
  useLayoutEffect(() => {
    if (!open || !mark) return;
    let raf = 0;
    const tick = () => {
      const el = findTarget(mark.target);
      if (el) {
        const r = el.getBoundingClientRect();
        setRect((p) =>
          p && Math.abs(p.x - r.left) < 0.5 && Math.abs(p.y - r.top) < 0.5 && Math.abs(p.w - r.width) < 0.5 && Math.abs(p.h - r.height) < 0.5
            ? p
            : { x: r.left, y: r.top, w: r.width, h: r.height },
        );
      }
      setVw(window.innerWidth);
      setVh(window.innerHeight);
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [open, mark]);

  const r = rect ?? { x: vw / 2 - 40, y: vh / 2 - 40, w: 80, h: 80 };
  const hole = { x: r.x - PAD, y: r.y - PAD, w: r.w + PAD * 2, h: r.h + PAD * 2 };
  const buddy = companionBox(pet, band, vw, vh);
  // Phones get a compact tip (less padding, smaller type) so it fits beside the spotlight and the companion.
  const compact = vh < 720 || vw < 640;
  const tipW = Math.min(compact ? 360 : 330, vw - 24);
  const tipLeft = Math.min(Math.max(12, hole.x + hole.w / 2 - tipW / 2), vw - tipW - 12);

  // Place the tip where it covers neither the spotlight nor the companion; the closest such spot wins.
  useLayoutEffect(() => {
    if (!open || !mark || !tipRef.current) return;
    const h = tipRef.current.offsetHeight;
    const top0 = 8;
    const fits = (y: number) => {
      if (y < top0 || y + h > vh - 6) return false;
      const tip = { x: tipLeft, y, w: tipW, h };
      return !overlaps(tip, hole) && !(buddy && overlaps(tip, buddy));
    };
    const candidates = [
      hole.y + hole.h + GAP,
      hole.y - GAP - h,
      buddy ? buddy.y + buddy.h + GAP : -1,
      buddy ? Math.max(hole.y + hole.h, buddy.y + buddy.h) + GAP : -1,
      buddy ? buddy.y - GAP - h : -1,
      vh - h - 8,
      top0,
    ].filter(fits);
    const centre = hole.y + hole.h / 2;
    const best = candidates.sort((a, b) => Math.abs(a + h / 2 - centre) - Math.abs(b + h / 2 - centre))[0];
    if (best !== undefined) {
      setTipTop((p) => (p !== null && Math.abs(p - best) < 1 ? p : best));
      setClip(null);
      return;
    }
    // No room (phones): lift the target to the top of the Today sheet once, then try again.
    if (tried.current !== mark.target) {
      tried.current = mark.target;
      const list = document.getElementById('tc-today-scroll');
      const el = findTarget(mark.target);
      if (list && el) {
        const delta = el.getBoundingClientRect().top - list.getBoundingClientRect().top - 4;
        if (delta > 1) list.scrollBy({ top: delta, behavior: reduce ? 'auto' : 'smooth' });
      }
      return;
    }
    // Still no room: keep the companion clear, sit low, and end the spotlight at the last whole row of the
    // target above the tip (the suggestion's title and big circle stay lit; its secondary row tucks under).
    const below = Math.min(vh - h - 6, hole.y + hole.h + GAP);
    const y = buddy && below < buddy.y + buddy.h ? Math.max(top0, buddy.y + buddy.h + GAP) : below;
    setTipTop(y);
    const el = findTarget(mark.target);
    const rows = el
      ? [...el.children]
          .filter((c) => getComputedStyle(c).position !== 'absolute')
          .map((c) => c.getBoundingClientRect().bottom)
          .filter((b) => b + PAD <= y - 6 && b + PAD - hole.y >= 72)
      : [];
    setClip(rows.length ? Math.max(...rows) + PAD : null);
  });

  const advance = () => {
    sound.play('ui_tap_soft');
    if (!marks || i >= marks.length - 1) close();
    else setI(i + 1);
  };
  const tuck = () => {
    close();
    if (nightStart()) tuckIn();
  };

  if (!open || !mark || !marks || !run) return null;

  const last = i === marks.length - 1;
  const spot = run.kind === 'spot';
  const spring = reduce ? { duration: 0 } : { type: 'spring' as const, stiffness: 260, damping: 30 };
  const lit = clip !== null && clip < hole.y + hole.h ? { ...hole, h: clip - hole.y } : hole;
  const bx = buddy ? buddy.x + buddy.w / 2 : -999;
  const by = buddy ? buddy.y + buddy.h / 2 : -999;
  const brx = buddy ? buddy.w / 2 : 0;
  const bry = buddy ? buddy.h / 2 : 0;

  // Portal to <body>: Home's <main> is its own stacking context, and the tour must sit above the tab bar too.
  return createPortal(
    <div className="pointer-events-auto fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-labelledby="tc-coach-title" aria-describedby="tc-coach-body">
      {/* Scrim with two soft cut-outs (the spotlight and the companion); it swallows taps around them. */}
      <svg className="absolute inset-0 size-full" aria-hidden>
        <defs>
          <filter id={`${maskId}-soft`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation={10} />
          </filter>
          <mask id={`${maskId}-mask`}>
            <rect width="100%" height="100%" fill="white" />
            <motion.rect fill="black" rx={28} initial={false} animate={{ x: lit.x, y: lit.y, width: lit.w, height: lit.h }} transition={spring} />
            {buddy && (
              <motion.ellipse fill="black" filter={`url(#${maskId}-soft)`} initial={false} animate={{ cx: bx, cy: by, rx: brx, ry: bry }} transition={spring} />
            )}
          </mask>
        </defs>
        <rect width="100%" height="100%" fill="rgba(8, 18, 12, 0.45)" mask={`url(#${maskId}-mask)`} />
        <motion.rect
          fill="none"
          stroke="rgba(255,255,255,0.85)"
          strokeWidth={2}
          rx={28}
          initial={false}
          animate={{ x: lit.x, y: lit.y, width: lit.w, height: lit.h }}
          transition={spring}
        />
      </svg>
      <motion.div
        key={mark.target}
        ref={tipRef}
        className={clsx(
          'absolute rounded-[1.5rem] bg-surface shadow-[0_24px_50px_-20px_rgba(0,0,0,0.55)] ring-1 ring-line',
          compact ? 'px-4 pt-3 pb-2.5' : 'p-4',
          !placed && 'invisible',
        )}
        style={{ width: tipW, left: tipLeft, top: tipTop ?? 0 }}
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97 }}
        animate={placed ? { opacity: 1, y: 0, scale: 1 } : undefined}
        transition={reduce ? { duration: 0.12 } : { type: 'spring', stiffness: 380, damping: 30 }}
      >
        <p className="text-[0.7rem] font-extrabold tracking-[0.12em] text-[#4b7a3a] uppercase dark:text-lime">
          {spot ? 'New' : 'Quick tour'}
          {marks.length > 1 ? ` · ${i + 1} of ${marks.length}` : ''}
        </p>
        <h2 id="tc-coach-title" className={clsx('mt-0.5 font-display leading-tight font-semibold text-balance text-ink', compact ? 'text-[1.1rem]' : 'text-[1.2rem]')}>
          {mark.title}
        </h2>
        <p id="tc-coach-body" className={clsx('mt-1 text-ink-soft', compact ? 'text-[0.86rem] leading-snug' : 'text-[0.92rem]')}>
          {mark.body(petName)}
        </p>
        <div className={clsx('flex items-center justify-between gap-2', compact ? 'mt-2' : 'mt-3')}>
          <button type="button" onClick={close} className="min-h-11 rounded-full px-3 text-sm font-bold text-ink-soft hover:bg-surface-2 hover:text-ink">
            {mark.night ? TRIP.nightLater : spot ? 'Close' : 'Skip tour'}
          </button>
          {mark.night ? (
            <Button ref={nextRef} size="md" onClick={tuck}>
              {TRIP.nightTuck(petName)}
            </Button>
          ) : (
            <Button ref={nextRef} size="md" onClick={advance}>
              {last ? 'Got it' : 'Next'}
            </Button>
          )}
        </div>
      </motion.div>
    </div>,
    document.body,
  );
}
