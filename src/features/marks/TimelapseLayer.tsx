/**
 * The monthly time-lapse's layer (batch b7, marks track; a lazy chunk, mounted by TimelapseHost.tsx): "Play your
 * month" on the monthly recap card or in the Island journal opens it.
 *
 * - **The replay.** A soft veil comes down, the camera cuts to the whole island and the island goes back to how it
 *   was before the month began; the veil lifts and the month plays: its marks appear day by day over about 8 s
 *   (`PLAY_S`), with a slow drift round the front, and the day counter says the day in plain words ("14 November").
 *   Calm mode (low stimulation): no sweep, softer pops. Reduced motion: a few still frames (a quarter of the way in,
 *   half way, three quarters, the end), each fading into the next; nothing moves.
 * - **The end.** The island holds on the month's last day: "That was November.", the companion's line for the month
 *   (the recap's own line: features/home/lines/recap.ts), and Make a postcard, Play again, Done.
 * - **The postcard** (postcard.ts): the island as it is now, in the stamp frame with the month's name and the line,
 *   shown before anything else happens; Share (or Save, where the browser can't share files) hands it to
 *   native/shareImage.ts. Nothing leaves the device unless the person shares it.
 * - **Leaving.** Done, Close or Escape: the veil comes down, the camera cuts back and every mark shows again, the
 *   veil lifts. It is a modal layer (`useLayer`): the app behind is inert, and every moment that waits for a layer
 *   (cards, stories, evolutions) waits for this one. Focus goes back where it was.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button, focusQuietly, useLayer } from '@/design-system';
import { sound } from '@/sound/soundEngine';
import { prefersReducedMotion, useSettings } from '@/stores/settingsStore';
import { useStage } from '@/game/scene/stageStore';
import { dayNumber, monthDays } from '@/game/rules/marks';
import { dayLabel, monthLabel } from '@/features/memories/monthRecap';
import { recapLine } from '@/features/home/lines/recap';
import { shareImage, type ShareResult } from '@/native/shareImage';
import { captureWorld, makePostcard, postcardFileName } from './postcard';
import { endTimelapse, useTimelapse } from './timelapseStore';

/** How long the month plays (seconds), and the veil's fades (ms). */
export const PLAY_S = 8;
const VEIL_IN_MS = 300;
const VEIL_OUT_MS = 450;
/** Reduced motion: each still frame holds this long (ms). */
const FRAME_MS = 1700;
/** The island's middle on screen while the time-lapse frames it (timelapseCamera.ts TL_LENS), for the postcard's crop. */
const CENTRE = { portrait: { x: 0.5, y: 0.47 }, wide: { x: 0.4, y: 0.52 } } as const;

type Phase = 'enter' | 'play' | 'end' | 'making' | 'postcard' | 'leave';
/** Mounted layers (React's StrictMode mounts twice in development: only a real unmount counts). */
let mounted = 0;

const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));
const frames = (n: number) => new Promise<void>((r) => {
  const step = (k: number) => (k <= 0 ? r() : requestAnimationFrame(() => step(k - 1)));
  step(n);
});

/** The still frames reduced motion shows: a quarter, a half, three quarters of the month, and its last day. */
export function stillFrames(month: string): number[] {
  const m = monthDays(month);
  const d0 = dayNumber(m.first);
  return [0.25, 0.5, 0.75, 1].map((k) => d0 + Math.max(0, Math.ceil(m.count * k) - 1) + 0.99);
}

/** Can this browser hand a file to the share sheet (else the postcard is saved as a download)? */
function canShareFiles(): boolean {
  try {
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    return typeof nav.share === 'function' && !!nav.canShare?.({ files: [new File([''], 'a.jpg', { type: 'image/jpeg' })] });
  } catch {
    return false;
  }
}

const SHARED: Record<ShareResult, string> = {
  shared: 'Shared.',
  saved: 'Saved to your device.',
  cancelled: '',
  failed: 'That didn’t work. Your postcard is still here.',
};

export function TimelapseLayer() {
  // (the month and how it was opened are fixed for this layer's life: the store's month clears as it leaves)
  const [{ month, mode }] = useState(() => {
    const s = useTimelapse.getState();
    return { month: s.month ?? '', mode: s.mode };
  });
  const name = monthLabel(month);
  const petName = useTimelapse((s) => s.pet);
  const reduced = prefersReducedMotion(useSettings((s) => s.motion));
  const shown = useTimelapse((s) => s.shown);
  // (counted by the 3D side, which reads the steps already)
  const steps = useTimelapse((s) => s.steps);
  const line = useMemo(() => recapLine(month, name), [month, name]);
  const hour = useStage((s) => s.renderedHour) ?? 12;
  const night = hour < 6 || hour >= 20;

  const [phase, setPhase] = useState<Phase>('enter');
  const [veil, setVeil] = useState(0);
  const [veilMs, setVeilMs] = useState(VEIL_IN_MS);
  const [announce, setAnnounce] = useState('');
  const [card, setCard] = useState<{ blob: Blob; url: string } | null>(null);
  const [status, setStatus] = useState('');
  const run = useRef(0);
  const leaving = useRef(false);
  const opener = useRef<Element | null>(typeof document !== 'undefined' ? document.activeElement : null);
  const first = useRef<HTMLButtonElement>(null);
  const endFirst = useRef<HTMLButtonElement>(null);
  const cardFirst = useRef<HTMLButtonElement>(null);
  const titleId = 'tc-timelapse-title';

  const m = useMemo(() => monthDays(month), [month]);
  const d0 = dayNumber(m.first);
  const before = d0 - 0.6;
  const last = d0 + m.count - 1 + 0.99;

  /** A veil dip: down, then `during` (behind it), then up. Returns false if the layer moved on meanwhile. */
  const dip = async (token: number, during: () => void, inMs = VEIL_IN_MS, outMs = VEIL_OUT_MS): Promise<boolean> => {
    setVeilMs(inMs);
    setVeil(1);
    await wait(inMs + 40);
    if (run.current !== token) return false;
    during();
    // (two frames so the camera has jumped and the island has changed before the veil lifts)
    await frames(2);
    if (run.current !== token) return false;
    setVeilMs(outMs);
    setVeil(0);
    await wait(outMs);
    return run.current === token;
  };

  /** Play the month from its start (or show its end at once for a postcard from the journal). */
  const play = async (opening: boolean) => {
    const token = ++run.current;
    setPhase(opening ? 'enter' : 'play');
    setStatus('');
    const ok = await dip(token, () =>
      useTimelapse.setState((s) => ({ framing: true, snap: s.snap + 1, playFrom: null, hold: mode === 'postcard' && opening ? last : before, playS: PLAY_S })),
    );
    if (!ok) return;
    if (mode === 'postcard' && opening) {
      void postcard(token);
      return;
    }
    setPhase('play');
    setAnnounce(`Playing ${name} on the island.`);
    if (reduced) {
      for (const day of stillFrames(month)) {
        if (!(await dip(token, () => useTimelapse.setState({ hold: day }), 220, 260))) return;
        await wait(FRAME_MS);
        if (run.current !== token) return;
      }
    } else {
      useTimelapse.setState({ hold: null, playFrom: performance.now(), playS: PLAY_S });
      await wait(PLAY_S * 1000 + 450);
      if (run.current !== token) return;
      useTimelapse.setState({ playFrom: null, hold: last });
    }
    setPhase('end');
    setAnnounce(`That was ${name}.`);
  };

  /** Make the postcard from the island as it is now, then show it. */
  const postcard = async (token = run.current) => {
    setPhase('making');
    setStatus('');
    // (the island at the month's end, drawn at least once more before it's read)
    useTimelapse.setState({ playFrom: null, hold: last });
    await frames(3);
    if (run.current !== token) return;
    const island = await captureWorld();
    const portrait = window.innerWidth / Math.max(1, window.innerHeight) < 0.95;
    const blob = await makePostcard({ island, month, monthName: name, line, petName, centre: portrait ? CENTRE.portrait : CENTRE.wide });
    if (run.current !== token) return;
    if (!blob) {
      setStatus('This browser couldn’t make the postcard.');
      setPhase('end');
      return;
    }
    if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__TC_POSTCARD__ = { size: blob.size, type: blob.type, month, island: !!island };
    setCard((c) => {
      if (c) URL.revokeObjectURL(c.url);
      return { blob, url: URL.createObjectURL(blob) };
    });
    setPhase('postcard');
    setAnnounce(`Your ${name} postcard is ready.`);
    sound.play('success_soft_chime');
  };

  const share = async () => {
    if (!card) return;
    setStatus('');
    const r = await shareImage(card.blob, postcardFileName(month, name), `${name} on the island`);
    setStatus(SHARED[r]);
  };

  /** Leave: the veil comes down, the camera cuts back, every mark shows again, the veil lifts, the layer goes. */
  const leave = async () => {
    if (leaving.current) return;
    leaving.current = true;
    const token = ++run.current;
    setPhase('leave');
    sound.play('ui_back_soft');
    setVeilMs(VEIL_IN_MS);
    setVeil(1);
    await wait(VEIL_IN_MS + 40);
    useTimelapse.setState((s) => ({ framing: false, snap: s.snap + 1, month: null, playFrom: null, hold: null, shown: null }));
    await frames(2);
    setVeilMs(VEIL_OUT_MS);
    setVeil(0);
    await wait(VEIL_OUT_MS);
    if (run.current === token) endTimelapse();
  };

  // the app behind goes inert; Escape leaves (declared first, so #root is live again before focus goes back)
  useLayer(true, { modal: true, onEscape: () => void leave() });
  useEffect(() => {
    mounted += 1;
    leaving.current = false;
    void play(true);
    const opened = opener.current;
    return () => {
      mounted -= 1;
      run.current += 1;
      window.setTimeout(() => {
        if (mounted > 0) return;
        // (never left hidden: if the layer goes some other way, everything comes back at once)
        if (useTimelapse.getState().open) useTimelapse.setState((s) => ({ framing: false, snap: s.snap + 1, month: null, playFrom: null, hold: null, shown: null, open: false }));
        if (opened instanceof HTMLElement && opened.isConnected) focusQuietly(opened);
      }, 0);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => {
    if (card) URL.revokeObjectURL(card.url);
  }, [card]);
  // focus: the close button while it plays, the first button of the end card and of the postcard
  useEffect(() => {
    const el = phase === 'end' ? endFirst.current : phase === 'postcard' ? cardFirst.current : phase === 'play' ? first.current : null;
    if (el) focusQuietly(el);
  }, [phase]);

  const counter = shown ? dayLabel(shown) : name;
  const veilBg = night ? 'linear-gradient(180deg,#22304f 0%,#3a3f63 100%)' : 'linear-gradient(180deg,#cfe8f6 0%,#fff3e2 100%)';
  const shareLabel = canShareFiles() ? 'Share' : 'Save';

  return createPortal(
    <div className="fixed inset-0 z-[70] select-none" role="dialog" aria-modal="true" aria-labelledby={titleId} data-testid="timelapse">
      <div className="pointer-events-none absolute inset-0" style={{ background: veilBg, opacity: veil, transition: `opacity ${veilMs}ms ease` }} aria-hidden />
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
      {/* the day counter */}
      <div className="pointer-events-none absolute inset-x-0 top-[calc(var(--safe-top)+14px)] flex justify-center px-4 lg:right-[20%]">
        <div className="glass rounded-[1.35rem] px-5 py-2 text-center shadow-[0_10px_30px_-18px_rgba(20,40,30,0.5)]">
          <h2 id={titleId} className="text-[0.82rem] font-extrabold tracking-wide text-ink-soft hc:text-ink">
            Your {name} on the island
          </h2>
          <p className="font-display text-[1.7rem] leading-tight font-semibold text-ink tabular-nums" data-testid="timelapse-day" aria-hidden>
            {counter}
          </p>
        </div>
      </div>
      {(phase === 'enter' || phase === 'play' || phase === 'making') && (
        <div className="absolute right-3 top-[calc(var(--safe-top)+14px)]">
          <button
            ref={first}
            type="button"
            onClick={() => void leave()}
            className="glass flex size-11 items-center justify-center rounded-full text-ink shadow-[0_8px_20px_-14px_rgba(20,40,30,0.6)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary"
            aria-label="Close the time-lapse"
          >
            <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" aria-hidden focusable="false">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
      )}
      {phase === 'making' && (
        <p className="glass absolute inset-x-0 bottom-[calc(var(--safe-bottom)+28px)] mx-auto w-max rounded-full px-5 py-2.5 text-sm font-bold text-ink" role="status">
          Making your postcard…
        </p>
      )}
      {phase === 'end' && (
        <section className="absolute inset-x-0 bottom-0 flex justify-center px-3 pb-[calc(var(--safe-bottom)+16px)] lg:inset-x-auto lg:top-0 lg:right-0 lg:w-[26rem] lg:items-center lg:px-5 lg:pb-0" aria-label={`${name} on the island`} data-testid="timelapse-end">
          <div className="w-full max-w-md rounded-[1.7rem] bg-surface/95 p-4 shadow-[0_-12px_40px_-22px_rgba(20,40,30,0.55)] ring-1 ring-line backdrop-blur-xl lg:p-5">
            <p className="font-display text-[1.35rem] leading-tight font-semibold text-ink">That was {name}.</p>
            <p className="mt-0.5 text-[0.85rem] font-bold text-ink-soft hc:text-ink">
              {steps === 1 ? '1 tiny step' : `${steps} tiny steps`} on the island.
            </p>
            <p className="mt-2 text-[0.95rem] font-semibold text-ink">
              <span className="sr-only">{petName} says: </span>“{line}”
            </p>
            {status && (
              <p className="mt-2 text-sm font-semibold text-ink-soft" role="status">
                {status}
              </p>
            )}
            <div className="mt-3 flex flex-col gap-2">
              <Button ref={endFirst} block onClick={() => void postcard()} sfx="ui_tap_confirm">
                Make a postcard
              </Button>
              <div className="flex gap-2">
                <Button block variant="secondary" onClick={() => void play(false)}>
                  Play again
                </Button>
                <Button block variant="soft" onClick={() => void leave()}>
                  Done
                </Button>
              </div>
            </div>
          </div>
        </section>
      )}
      {phase === 'postcard' && card && (
        <section className="absolute inset-0 flex items-end justify-center bg-[rgba(30,40,34,0.35)] px-3 pt-[calc(var(--safe-top)+96px)] pb-[calc(var(--safe-bottom)+16px)] sm:items-center" aria-label={`Your ${name} postcard`} data-testid="timelapse-postcard">
          <div className="flex max-h-full w-full max-w-md flex-col rounded-[1.7rem] bg-surface p-4 shadow-[0_-12px_40px_-22px_rgba(20,40,30,0.55)] ring-1 ring-line">
            <img src={card.url} alt={`A postcard: the island in ${name}, with ${petName}’s words, “${line}”`} className="mx-auto min-h-0 w-auto max-w-full flex-1 rounded-[0.6rem] object-contain shadow-[0_10px_24px_-16px_rgba(60,40,10,0.6)]" style={{ maxHeight: 'min(52dvh, 30rem)', aspectRatio: '1080 / 1350' }} />
            <p className="mt-3 text-center text-[0.85rem] font-bold text-ink-soft hc:text-ink">It stays on this device unless you share it.</p>
            {status && (
              <p className="mt-1 text-center text-sm font-semibold text-ink" role="status" data-testid="timelapse-share-status">
                {status}
              </p>
            )}
            <div className="mt-3 flex gap-2">
              <Button ref={cardFirst} block onClick={() => void share()} sfx="ui_tap_confirm">
                {shareLabel}
              </Button>
              <Button block variant="soft" onClick={() => (mode === 'postcard' ? void leave() : setPhase('end'))}>
                {mode === 'postcard' ? 'Done' : 'Back'}
              </Button>
            </div>
          </div>
        </section>
      )}
    </div>,
    document.body,
  );
}
