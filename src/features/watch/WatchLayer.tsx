/**
 * Watch mode's layer (flavor pass, watch track): a lazy chunk, mounted by WatchButton once Home has settled.
 *
 * While the island is watched, a clear layer covers the whole screen (a portal on <body>, outside #root):
 * - It is a modal layer (`useLayer`, `aria-modal`), so #root is inert: the hidden HUD, care dock, Today sheet and nav
 *   can't take a tap or focus. Everything that waits for a layer (evolutions, postcards, stories, the week card, finds,
 *   islets, seasons) waits for this one too, and `calmNow()` is already false while watching.
 * - **Leaving.** A tap or a click anywhere (a short, still press), Escape, the Done button, the browser's Back or
 *   Android's back gesture (entering adds a history entry with router state; Back takes it off), a cinematic starting,
 *   Home going away, or the page coming back after 10+ minutes hidden. A drag or a long press only shows the pill.
 *   Leaving puts everything back as it was, with focus on the Watch button.
 * - **The Done pill** (bottom centre, clear of the home indicator): "Tap anywhere to come back.", Done (the first focus
 *   target), and where supported "Keep the screen on" (Wake Lock, off by default) and, on wide screens, "Full screen".
 *   It shows on entering and whenever the screen is touched, and fades after a few seconds; so does the mouse pointer.
 * - Screen readers hear "Watch mode. Tap anywhere or press Escape to come back."
 * - Entering rests the Today sheet, clears toasts (new ones wait), silences every line but Watch's own (one every few
 *   minutes, from features/home/lines/watch.ts, about what Mallow is doing), and plays a soft bed when sound is on.
 */
import { useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router';
import clsx from 'clsx';
// (through the design system's index, like every other feature: importing its files one by one splits its chunk)
import { buttonClassName, focusQuietly, haptic, useLayer } from '@/design-system';
import { useMediaQuery } from '@/accessibility/useMediaQuery';
import { sound } from '@/sound/soundEngine';
import { useStage } from '@/game/scene/stageStore';
import { useSettings } from '@/stores/settingsStore';
import { localHour } from '@/utils/time';
import { TODAY_REST_EVENT } from '@/features/focus/todayTools';
import { watchLine } from '@/features/home/lines/watch';
import { isWatching, setWatching, useWatch, WATCH_BUTTON_ID, WATCH_LINE_EVENT } from './watchStore';
import {
  endsAfterAway,
  isTap,
  LINE_MS,
  nextLineIn,
  nightAt,
  PILL_MS,
  PRESS_SHOW_MS,
  TAP_MAX_MOVE_PX,
  WATCH_ANNOUNCEMENT,
  WATCH_HINT_POINTER,
  WATCH_HINT_TOUCH,
  type PressPoint,
} from './watchRules';
import { fullscreenSupported, isFullscreen, ScreenKeeper, setFullscreen, wakeLockApi } from './screen';
import { quietWatch, type LineStore, type WatchQuiet } from './watchQuiet';
import { WatchBed } from './watchSound';

/**
 * Router state on the history entry Watch mode adds (so Back leaves Watch mode, not Home). The value is this page
 * load's own token: an entry left from before a reload is someone else's, so it never reopens Watch mode or gets
 * popped.
 */
const MARK = 'tcWatch';
const TOKEN = `w${Math.random().toString(36).slice(2, 10)}`;
/** Lines: how many recent ones to avoid, and how soon to try again when it's busy walking. */
const RECENT = 6;
const RETRY_MS = 4000;
/** Mounted Watch layers (React's StrictMode mounts twice in development: only a real unmount counts). */
let mountedLayers = 0;

/**
 * Always mounted once loaded: Back and Forward, and leaving when something bigger starts. `lines` is Mallow's line
 * store, handed in by WatchButton (see watchQuiet.ts).
 */
export function WatchLayer({ lines }: { lines: LineStore }) {
  const watching = useWatch((s) => s.watching);
  useWatchHistory(watching);
  useEffect(() => {
    // a cinematic, or the world leaving Home, ends Watch mode (an evolution normally waits for it)
    const end = (s: { cinematic: unknown; view: string }) => {
      if (isWatching() && (s.cinematic || s.view !== 'home')) setWatching(false);
    };
    end(useStage.getState());
    return useStage.subscribe(end);
  }, []);
  // Home going away (the button and this layer unmount with it) never leaves the interface hidden
  useEffect(() => {
    mountedLayers += 1;
    return () => {
      mountedLayers -= 1;
      window.setTimeout(() => {
        if (mountedLayers === 0) setWatching(false);
      }, 0);
    };
  }, []);
  return watching ? <WatchOverlay lines={lines} /> : null;
}

/**
 * A history move Watch mode made itself and the router hasn't applied yet. Kept outside React, so a remount
 * (StrictMode in development, a hot update) never repeats one.
 */
const moves = { inFlight: false, timer: 0 };

/** Tests only: forget Watch mode's own history moves. */
export function __resetWatchMoves(): void {
  window.clearTimeout(moves.timer);
  moves.inFlight = false;
}

/**
 * Back and Forward. Entering adds a history entry (same address, router state marked); Back (or Android's back
 * gesture) pops it, which leaves Watch mode, and Forward comes back to it; leaving any other way pops it too, so
 * history is as it was. The router applies a move a moment later (as a transition), so while one of Watch mode's own
 * moves is on its way nothing else is decided; when it lands, history is brought in line with Watch mode (leaving
 * before the entry landed takes it back off; starting again before the Back landed adds a fresh one). A reload never
 * opens Watch mode (the entry it finds carries another load's token).
 */
function useWatchHistory(watching: boolean) {
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state as Record<string, unknown> | null;
  const ours = state?.[MARK] === TOKEN;
  /** Add or take off Watch mode's entry so history matches `want`; true if it moved. */
  const align = (want: boolean): boolean => {
    if (want === ours) return false;
    moves.inFlight = true;
    // (should a move never land, history sync carries on after a moment)
    window.clearTimeout(moves.timer);
    moves.timer = window.setTimeout(() => (moves.inFlight = false), 1500);
    if (want) navigate({ pathname: location.pathname, search: location.search, hash: location.hash }, { state: { ...state, [MARK]: TOKEN } });
    else navigate(-1);
    return true;
  };
  // Watch mode started or ended: add or take off its entry (unless a move of its own is still on its way)
  useEffect(() => {
    if (!moves.inFlight) align(watching);
    // (only when Watch mode starts or ends: history's own moves are the effect below)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watching]);
  // History moved
  const key = useRef(location.key);
  useEffect(() => {
    if (key.current === location.key) return;
    key.current = location.key;
    if (moves.inFlight) {
      // our own move landed: bring history in line with Watch mode as it is now
      moves.inFlight = false;
      window.clearTimeout(moves.timer);
      align(isWatching());
      return;
    }
    // the person's own Back or Forward: Watch mode follows history
    if (ours !== isWatching()) setWatching(ours);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key, ours]);
}

function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (next: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => {
        sound.play(checked ? 'ui_toggle_off' : 'ui_toggle_on');
        haptic('light');
        onChange(!checked);
      }}
      className="flex min-h-11 items-center gap-2 rounded-full px-3 text-[0.9rem] font-bold text-ink hover:bg-surface-2/80"
    >
      <span>{label}</span>
      <span
        aria-hidden
        className={clsx(
          'relative h-6 w-10 shrink-0 rounded-full transition-colors duration-200',
          checked ? 'bg-primary' : 'bg-surface-3 ring-1 ring-line hc:ring-2 hc:ring-ink',
        )}
      >
        <span className={clsx('absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow-[0_2px_5px_rgba(0,0,0,0.25)] transition-transform duration-200', checked && 'translate-x-4')} />
      </span>
    </button>
  );
}

function WatchOverlay({ lines }: { lines: LineStore }) {
  const leave = () => {
    sound.play('ui_back_soft');
    haptic('light');
    setWatching(false);
  };
  // the app behind goes inert; Escape leaves (declared first, so #root is live again before focus goes back)
  useLayer(true, { modal: true, onEscape: leave });
  useEffect(() => () => focusQuietly(document.getElementById(WATCH_BUTTON_ID)), []);

  const fine = useMediaQuery('(pointer: fine)');
  const wide = useMediaQuery('(min-width: 1024px)');
  const lowStim = useSettings((s) => s.calm?.lowStim ?? false);
  const done = useRef<HTMLButtonElement>(null);
  const [announce, setAnnounce] = useState('');

  // ---- the pill: shown on entering and on every touch, fading PILL_MS after the last
  const [pill, setPill] = useState(false);
  const pillTimer = useRef<number | undefined>(undefined);
  const lastShow = useRef(0);
  const show = () => {
    const now = performance.now();
    if (pill && now - lastShow.current < 250) return;
    lastShow.current = now;
    setPill(true);
    window.clearTimeout(pillTimer.current);
    pillTimer.current = window.setTimeout(() => setPill(false), PILL_MS);
  };
  const showRef = useRef(show);
  showRef.current = show;

  // ---- entering: the pill, focus on Done, the announcement, the Today sheet at rest
  useEffect(() => {
    showRef.current();
    window.dispatchEvent(new Event(TODAY_REST_EVENT));
    const f = window.setTimeout(() => focusQuietly(done.current), 30);
    const a = window.setTimeout(() => setAnnounce(WATCH_ANNOUNCEMENT), 150);
    // any key but Escape (the layer's own) shows the pill again
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') showRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(f);
      window.clearTimeout(a);
      window.clearTimeout(pillTimer.current);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  // ---- keep the screen on, and full screen
  const keeper = useMemo(() => new ScreenKeeper(wakeLockApi()), []);
  const [keepOn, setKeepOn] = useState(false);
  const [fs, setFs] = useState(isFullscreen);
  const enteredFs = useRef(false);
  const fsOk = wide && fullscreenSupported();
  useEffect(() => {
    keeper.onChange = setKeepOn;
    const onFs = () => setFs(isFullscreen());
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      keeper.onChange = null;
      void keeper.release();
      document.removeEventListener('fullscreenchange', onFs);
      if (enteredFs.current && isFullscreen()) void setFullscreen(false);
    };
  }, [keeper]);

  // ---- away and back: a long absence ends Watch mode quietly; a short one asks for the wake lock again
  useEffect(() => {
    let hiddenAt = document.visibilityState === 'hidden' ? Date.now() : 0;
    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
        return;
      }
      if (hiddenAt && endsAfterAway(Date.now() - hiddenAt)) setWatching(false);
      else void keeper.resume();
      hiddenAt = 0;
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [keeper]);

  // ---- quiet: no toasts or lines but Watch's own; its rare lines; the soft bed
  const quiet = useRef<WatchQuiet | null>(null);
  useEffect(() => {
    const q = quietWatch(lines);
    quiet.current = q;
    const bed = new WatchBed();
    bed.start(lowStim);
    return () => {
      q.release();
      quiet.current = null;
      bed.stop();
    };
    // (the bed's level is set as it starts; Calm mode can't change while the interface is away)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const recent: string[] = [];
    let timer: number | undefined;
    const tick = () => {
      const settings = useSettings.getState();
      const hour = useStage.getState().renderedHour ?? localHour(new Date(), settings.timeZone);
      // (nothing while it walks or sleeps: `doing` is 'walk' or 'nap'; the bubble also hides lines while it's asleep)
      const line = document.visibilityState === 'visible' ? watchLine({ doing: useWatch.getState().doing, night: nightAt(hour) }, Math.random, recent) : null;
      if (line) {
        quiet.current?.say(line, LINE_MS);
        recent.push(line);
        if (recent.length > RECENT) recent.shift();
      }
      // (busy walking or asleep: try again in a moment; otherwise the next one is minutes away)
      timer = window.setTimeout(tick, line ? nextLineIn(Math.random, { first: false, lowStim: !!settings.calm?.lowStim }) : RETRY_MS);
    };
    timer = window.setTimeout(tick, nextLineIn(Math.random, { first: true, lowStim }));
    // QA: the next line now
    const now = () => {
      window.clearTimeout(timer);
      tick();
    };
    window.addEventListener(WATCH_LINE_EVENT, now);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(WATCH_LINE_EVENT, now);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- taps and presses on the island
  const down = useRef<PressPoint | null>(null);
  const up = useRef<PressPoint | null>(null);
  const pressTimer = useRef<number | undefined>(undefined);
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    down.current = { x: e.clientX, y: e.clientY, t: performance.now() };
    up.current = null;
    window.clearTimeout(pressTimer.current);
    // a press held a moment shows the pill (a tap leaves before it could flash)
    pressTimer.current = window.setTimeout(() => showRef.current(), PRESS_SHOW_MS);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = down.current;
    if (d && !up.current) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > TAP_MAX_MOVE_PX) show();
    } else if (e.pointerType === 'mouse') show();
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    window.clearTimeout(pressTimer.current);
    up.current = { x: e.clientX, y: e.clientY, t: performance.now() };
  };
  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    const d = down.current;
    const u = up.current ?? { x: e.clientX, y: e.clientY, t: performance.now() };
    down.current = null;
    up.current = null;
    if (d && isTap(d, u)) leave();
    else show();
  };
  const onPointerCancel = () => {
    window.clearTimeout(pressTimer.current);
    down.current = null;
    up.current = null;
  };
  useEffect(() => () => window.clearTimeout(pressTimer.current), []);
  // (the pill's own controls never count as a tap on the island)
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Watch mode"
      data-testid="watch-layer"
      className="fixed inset-0 z-[90] touch-none select-none [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none]"
      style={{ cursor: pill ? 'default' : 'none' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onClick={onClick}
      onContextMenu={(e) => e.preventDefault()}
    >
      <p className="sr-only" role="status" aria-live="polite">
        {announce}
      </p>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center px-4 pb-[max(16px,calc(var(--safe-bottom)+12px))]">
        <div
          data-testid="watch-pill"
          data-shown={pill || undefined}
          className={clsx(
            'glass flex max-w-full flex-col items-center gap-1 rounded-[1.6rem] px-2 pt-2 pb-2 transition-opacity duration-500',
            pill ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0',
          )}
          onPointerDown={(e) => {
            stop(e);
            show();
          }}
          onPointerUp={stop}
          onClick={stop}
          // keyboard: the pill shows while focus moves around it
          onFocus={() => show()}
        >
          <p className="px-2 text-center text-[0.8rem] leading-snug font-bold text-ink-soft">{fine ? WATCH_HINT_POINTER : WATCH_HINT_TOUCH}</p>
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <button ref={done} type="button" className={buttonClassName('primary', 'sm')} onClick={leave}>
              Done
            </button>
            {keeper.supported && <Switch label="Keep the screen on" checked={keepOn} onChange={(v) => void keeper.set(v)} />}
            {fsOk && (
              <Switch
                label="Full screen"
                checked={fs}
                onChange={(v) => {
                  enteredFs.current = v;
                  void setFullscreen(v).then(setFs);
                }}
              />
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
