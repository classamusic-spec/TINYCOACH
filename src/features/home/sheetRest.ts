/**
 * b4 r3 (home, clears the scorecard's automatic failure "UI overlaps the play path" on the list path): on phones the
 * open Today sheet makes way for what plays on the island, then comes back as it was.
 *
 * - **A check in the open sheet.** The row shows its own check first (SETTLE_MS, so nothing moves under a finger
 *   mid-tap); then the sheet eases down to its resting peek and the tiny step's moment (Mallow's glad beat, the glance,
 *   the plant's growth: scene/stepMoment.ts) plays in full view. When the moment is over — the sequencer's step beat
 *   after the last check (moments/sequence.ts STEP_BEAT_MS) has passed and the moment itself has ended (`stepping`: the
 *   stage store's flag WorldCanvas publishes from stepMoment.ts; STEP_OVER_MS at most past the beat) — the sheet comes
 *   back open, at the same scroll position (Home keeps it). Another check, a finger on the sheet or a list still scrolling restarts the wait: it moves only once
 *   the person pauses. Too late in the moment to be worth it (LATE_MS before its end), it stays open.
 * - **Only taps move it.** A check made with the keyboard or a screen reader (the click's `detail` is 0, or the last
 *   input was a key), or with keyboard focus inside the sheet, leaves it where it is; the toast says what happened.
 * - **A Home card over the open sheet** (rooted, an islet, a find, the packing card…: anything marked
 *   `data-home-card`, cardWatch.ts) rests it at its peek under the card, so round 2's low card rest and the camera's
 *   band framing apply. After the moment and the last card it comes back open, once a card that is next in line
 *   (CARD_TURNS) has had its turn, so it doesn't rise and fall again in between (WAIT_MAX_MS at most).
 * - **The person always wins.** A tap on the peek or the handle opens it at once (the moment keeps playing behind
 *   it), a pull down closes it: Home calls `cancel`. Keyboard focus inside the sheet when it would come back keeps it
 *   where it is (closed): focus never moves from under the keyboard.
 * - Reduced motion: Home fades it out, moves it and fades it in (FADE_MS each way) instead of sliding it.
 *
 * Rides in the card watch's chunk (cardWatch.ts re-exports it), fetched as Home opens. Nothing runs per frame: a
 * TICK_MS timer only while a rest is planned or under way. What it reads from the rest of the app comes from Home
 * (`SheetRestDeps`): importing those first-load modules from this lazy chunk made the bundler split the first load
 * differently (+1.2 KB gz measured), the same reason the moments chunk takes its helpers from a host (moments/host.ts).
 */
import type { gameEvents } from '@/game/core/events';
import type { lastInputModality, modalLayerOpen } from '@/design-system';
import type { CelebrationId, celebrationNextIn } from './moments/sequence';

/** A check's own mark shows this long, with no other tap, scroll or check, before the sheet moves (ms). */
export const SETTLE_MS = 400;
/** The sheet doesn't go down for the last this-much of a moment (ms before its end): it stays open. */
export const LATE_MS = 1400;
/** After the last card closes, the card next in line gets this long to say so before the sheet comes back (ms). */
export const NEXT_CARD_MS = 450;
/** …and the sheet never waits longer than this for one, after the moment and the last card (ms). */
export const WAIT_MAX_MS = 4000;
/** The moment may run past the sequencer's beat (its own end, up to about 3.6 s): the sheet waits for it this long at most (ms). */
export const STEP_OVER_MS = 2000;
/** Reduced motion: the fade out (and the fade in) of a move Home makes (ms). */
export const FADE_MS = 160;
const TICK_MS = 100;

/** The celebrations that come as a card (moments/sequence.ts ORDER): one in line keeps the sheet resting. */
export const CARD_TURNS: readonly CelebrationId[] = ['evolution', 'welcome', 'story', 'trip', 'week', 'rooted', 'islet', 'find', 'collection', 'anniversary', 'recap'];

export interface SheetRestHost {
  /** The Today sheet: taps, fingers and the list's scrolling are watched on it. */
  sheet: HTMLElement;
  /** The person has the sheet open (their own choice) and Home is showing it (not Watch mode, not an evolution). */
  open: () => boolean;
  /** A Home card is up (the card watch's report). */
  card: () => boolean;
  /** Reduced motion (the app's setting as well as the OS's). */
  reduce: () => boolean;
  /** Rest the open sheet at its peek (`rest`), or let it come back; `fade`: fade it out where it is first. */
  set: (rest: boolean, fade: boolean) => void;
  /** Leave it resting, as the person's own choice (keyboard focus is inside: nothing moves from under it). */
  close: () => void;
}

/** What it reads from the rest of the app, handed over by Home (fakes in unit tests). */
export interface SheetRestDeps {
  now: () => number;
  /** How the person last reached for the app (design-system/focus.ts). */
  input: typeof lastInputModality;
  /** A dialog, sheet or other modal layer is open (design-system/layers.ts). */
  modal: typeof modalLayerOpen;
  /** Is the next celebration in line one of these (moments/sequence.ts)? */
  next: typeof celebrationNextIn;
  /** The sequencer's step beat after a check (ms: moments/sequence.ts STEP_BEAT_MS): the earliest the sheet comes back. */
  stepMs: number;
  /** The tiny step's moment is still playing (the stage store's `stepping`, from scene/stepMoment.ts). */
  stepping: () => boolean;
  /** The game's events: a habit checked (habitService emits it inside the check's click). */
  events: Pick<typeof gameEvents, 'on'>;
}

/** Keyboard focus inside the sheet (its ring showing). */
function keyboardFocusIn(sheet: HTMLElement): boolean {
  const el = document.activeElement;
  if (!el || !sheet.contains(el)) return false;
  try {
    return el.matches(':focus-visible');
  } catch {
    return false;
  }
}

export interface SheetRest {
  /** A Home card came up (true) or went (false). */
  card: (up: boolean) => void;
  /** The person moved the sheet: whatever was planned or under way ends here. */
  cancel: () => void;
  stop: () => void;
  /** QA / tests: what it is doing. */
  info: () => { resting: boolean; planned: boolean; momentLeft: number };
}

export function watchSheetRest(h: SheetRestHost, d: SheetRestDeps): SheetRest {
  const keyboard = () => d.input() === 'keyboard';
  let resting = false;
  /** When the moment after the last check ends (d.now() ms; 0: none). */
  let momentEnd = 0;
  /** A rest is planned (a tap's check in the open sheet), waiting for the person to pause. */
  let planned = false;
  /** The last check, tap, finger or scroll on the sheet: the person is busy with it. */
  let activeAt = 0;
  /** The last time a card or a dialog held the sheet down. */
  let busyAt = 0;
  /** The click being handled now was a tap (its time), or none (-1). */
  let tapAt = -1;
  let fingers = false;
  let mouse = false;
  let timer = 0;
  let fadeTimer = 0;

  const start = () => {
    if (!timer) timer = window.setInterval(tick, TICK_MS);
  };
  const reset = () => {
    resting = planned = false;
    momentEnd = 0;
    window.clearInterval(timer);
    window.clearTimeout(fadeTimer);
    timer = fadeTimer = 0;
  };
  /** Move it (under reduced motion: fade out where it is, then move and fade in). */
  const move = (rest: boolean) => {
    window.clearTimeout(fadeTimer);
    if (!h.reduce()) return h.set(rest, false);
    h.set(!rest, true);
    fadeTimer = window.setTimeout(() => h.set(rest, false), FADE_MS);
  };
  const rest = () => {
    resting = true;
    planned = false;
    busyAt = d.now();
    move(true);
    start();
  };

  function tick() {
    const now = d.now();
    if (!h.open()) {
      // closed by the person, or Home hid the sheet (Watch mode, an evolution): nothing to keep
      const was = resting;
      reset();
      if (was) h.set(false, false);
      return;
    }
    if (!resting) {
      if (!planned) return reset();
      if (fingers || mouse || now - activeAt < SETTLE_MS) return;
      // too late to be worth it, or the keyboard came in meanwhile: it stays open
      if (now > momentEnd - LATE_MS || keyboard() || keyboardFocusIn(h.sheet)) return reset();
      return rest();
    }
    if (h.card() || d.modal()) {
      busyAt = now;
      return;
    }
    if (now < momentEnd || now - busyAt < NEXT_CARD_MS) return;
    // (the moment itself may still be playing past the beat: its own end, never a fixed time)
    if (momentEnd && d.stepping() && now - momentEnd < STEP_OVER_MS) return;
    if (d.next(CARD_TURNS) && now - Math.max(momentEnd, busyAt) < WAIT_MAX_MS) return;
    const stay = keyboardFocusIn(h.sheet);
    reset();
    if (stay) h.close();
    else move(false);
  }

  const offCheck = d.events.on('habit:completed', () => {
    if (!h.open()) return;
    const now = d.now();
    activeAt = now;
    // (a check in the peek while it rests: the rest lasts until this moment ends too)
    if (resting) {
      momentEnd = now + d.stepMs;
      return;
    }
    // a tap's check in the open sheet only: not the keyboard, not a screen reader's click, no keyboard focus inside
    if (now - tapAt > 50 || keyboard() || keyboardFocusIn(h.sheet)) return;
    momentEnd = now + d.stepMs;
    planned = true;
    start();
  });

  const s = h.sheet;
  const onClick = (e: MouseEvent) => {
    if (e.detail > 0) tapAt = d.now();
  };
  const onDown = (e: PointerEvent) => {
    activeAt = d.now();
    if (e.pointerType !== 'touch') mouse = true;
  };
  const onUp = (e: PointerEvent) => {
    if (e.pointerType !== 'touch' && mouse) {
      mouse = false;
      activeAt = d.now();
    }
  };
  const onTouch = () => {
    fingers = true;
    activeAt = d.now();
  };
  const onTouchEnd = (e: TouchEvent) => {
    if (e.touches.length > 0 || !fingers) return;
    fingers = false;
    activeAt = d.now();
  };
  const onScroll = () => {
    if (planned) activeAt = d.now();
  };
  s.addEventListener('click', onClick, true);
  s.addEventListener('pointerdown', onDown, true);
  s.addEventListener('touchstart', onTouch, { capture: true, passive: true });
  s.addEventListener('scroll', onScroll, true);
  window.addEventListener('pointerup', onUp, true);
  window.addEventListener('pointercancel', onUp, true);
  window.addEventListener('touchend', onTouchEnd, true);
  window.addEventListener('touchcancel', onTouchEnd, true);

  return {
    card(up) {
      if (!up || !h.open()) return;
      if (!resting) rest();
      else busyAt = d.now();
    },
    cancel: reset,
    stop() {
      reset();
      offCheck();
      s.removeEventListener('click', onClick, true);
      s.removeEventListener('pointerdown', onDown, true);
      s.removeEventListener('touchstart', onTouch, true);
      s.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('pointerup', onUp, true);
      window.removeEventListener('pointercancel', onUp, true);
      window.removeEventListener('touchend', onTouchEnd, true);
      window.removeEventListener('touchcancel', onTouchEnd, true);
    },
    info: () => ({ resting, planned, momentLeft: Math.max(0, momentEnd - d.now()) }),
  };
}
