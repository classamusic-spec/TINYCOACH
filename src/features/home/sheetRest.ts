/**
 * b4 r3 + r4 (home, clears the scorecard's automatic failure "UI overlaps the play path" on the list path): on phones
 * the open Today sheet makes way for what plays on the island, then comes back as it was.
 *
 * - **A check in the open sheet makes way, whatever the input** (b4 r4). The row shows its own check first (SETTLE_MS,
 *   so nothing moves under a finger mid-tap; another check, a finger on the sheet or a list still scrolling restarts
 *   the wait). Then:
 *   - a tap or a click rests the sheet at its peek (`peek`);
 *   - the keyboard or a screen reader (the click's `detail` is 0, the last input a key, or keyboard focus inside the
 *     sheet) lowers it to "make way" (`way`): about half the screen, worked out by Home from the layout, with the
 *     focused row in view under the sheet's header and its focus untouched.
 * - **The moment waits for the sheet** (b4 r4). The check holds the tiny step's moment (`hold`: the stage store's
 *   `stepHold`, which scene/stepMoment.ts and the sequencer read) until Home says the sheet has rested (`rested`), at
 *   most HOLD_MAX_MS. Home publishes the camera's band for that resting place first. The row's own mark and its toast
 *   show at once, as before.
 * - **Fewer bounces** (b4 r4). Once down, it stays down while celebrations are queued (QUEUE_TURNS: the cards, and the
 *   toasts that come between them; one may still join up to QUEUE_GAP_MS after the moment or a card), and comes back
 *   once the queue is empty and the moment is over (`stepping`, STEP_OVER_MS past the beat at most), or after
 *   QUEUE_MAX_MS down with nothing showing (no card, dialog or toast). A card that comes while it waits rests under
 *   it, as below.
 * - **A Home card over the open sheet** (rooted, an islet, a find, the packing card…: anything marked
 *   `data-home-card`, cardWatch.ts) rests it at its peek under the card, so round 2's low card rest and the camera's
 *   band framing apply (round 3).
 * - **The person always wins.** A tap on the handle or the peek opens it at once (Home calls `cancel`); it then stays
 *   open for that queue (no rest for its cards) until the queue is over. A pull down closes it. Keyboard focus is never
 *   moved: keyboard focus arriving in a sheet resting at its peek lowers it to "make way" instead (`focus`), and when
 *   it comes back with keyboard focus inside, Home keeps the focused row in view.
 * - Reduced motion: Home fades it out, moves it and fades it in (FADE_MS each way) instead of sliding it.
 *
 * Rides in the card watch's chunk (cardWatch.ts re-exports it), fetched as Home opens. Nothing runs per frame: a
 * TICK_MS timer only while a rest is planned, under way or kept. What it reads from the rest of the app comes from Home
 * (`SheetRestDeps`): importing those first-load modules from this lazy chunk made the bundler split the first load
 * differently (+1.2 KB gz measured), the same reason the moments chunk takes its helpers from a host (moments/host.ts).
 */
import type { gameEvents } from '@/game/core/events';
import type { lastInputModality, modalLayerOpen } from '@/design-system';
import type { CelebrationId, celebrationNextIn } from './moments/sequence';

/** A check's own mark shows this long, with no other tap, scroll or check, before the sheet moves (ms). */
export const SETTLE_MS = 400;
/** When the moment had to start before the sheet could move (HOLD_MAX_MS), it doesn't go down for the last this-much (ms). */
export const LATE_MS = 1400;
/** b4 r4: the moment waits this long at most for the sheet to rest (ms; the stage store's STEP_HOLD_MS is the same). */
export const HOLD_MAX_MS = 1500;
/** b4 r4: after the moment or a card, a celebration has this long to join the queue before the sheet comes back (ms). */
export const QUEUE_GAP_MS = 1500;
/** b4 r4: …and the sheet never waits longer than this with nothing showing (no card, dialog or toast), whatever is queued (ms). */
export const QUEUE_MAX_MS = 12_000;
/** The moment may run past the sequencer's beat (its own end, up to about 3.6 s): the sheet waits for it this long at most (ms). */
export const STEP_OVER_MS = 2000;
/** Reduced motion: the fade out (and the fade in) of a move Home makes (ms). */
export const FADE_MS = 160;
/** A move Home never hears the end of counts as done after this long (ms; the longest, Calm's, takes 0.8 s). */
export const MOVE_MAX_MS = 1200;
const TICK_MS = 100;

/** The celebrations that come as a card (moments/sequence.ts ORDER): one in line keeps the sheet resting. */
export const CARD_TURNS: readonly CelebrationId[] = ['evolution', 'welcome', 'story', 'trip', 'week', 'rooted', 'islet', 'find', 'collection', 'anniversary', 'recap'];
/** b4 r4: what keeps it down while queued: the cards, and the toasts that come between them (not lines or notes). */
export const QUEUE_TURNS: readonly CelebrationId[] = [...CARD_TURNS, 'level', 'place'];

/** Where Home rests the open sheet: at its peek, or lowered to "make way" (about half the screen). */
export type RestKind = 'peek' | 'way';

export interface SheetRestHost {
  /** The Today sheet: taps, fingers and the list's scrolling are watched on it. */
  sheet: HTMLElement;
  /** The person has the sheet open (their own choice) and Home is showing it (not Watch mode, not an evolution). */
  open: () => boolean;
  /** A Home card is up (the card watch's report). */
  card: () => boolean;
  /** Reduced motion (the app's setting as well as the OS's). */
  reduce: () => boolean;
  /** Rest the open sheet (`peek` or `way`) or let it come back (null); `fade`: fade it out where it is first. */
  set: (rest: RestKind | null, fade: boolean) => void;
  /** b4 r4: where "make way" rests it (px), from the moment it is planned (Home frames Mallow above it), or null. */
  way: (top: number | null) => void;
  /** b4 r4: the layout as it is now (Home measures it). */
  geo: () => SheetGeo;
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
  /** b4 r4: hold the tiny step's moment (true) or let it go (false): the stage store's `stepHold`. */
  hold: (on: boolean) => void;
  /** b4 r4: a toast is showing (a level-up between two cards: the queue is moving). */
  toast: () => boolean;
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
  /**
   * The person moved the sheet (`opening`: opened it): whatever was planned or under way ends here; an open sheet then
   * stays open for the queue, and (b4 r4) reopened from a rest, its list comes back to exactly where it was.
   */
  cancel: (opening?: boolean) => void;
  /** b4 r4: Home's move has ended where it was sent (the sheet's animation completed). */
  rested: () => void;
  /** b4 r4: each frame of a move, the sheet's top (px): the list follows (Home's motion `onUpdate`). */
  frame: (top: number) => void;
  /** b4 r4: keyboard focus moved inside the sheet while Home rests it. */
  focus: () => void;
  stop: () => void;
  /** QA / tests: what it is doing. */
  info: () => { phase: Phase; kind: RestKind; resting: boolean; planned: boolean; held: boolean; kept: boolean; momentLeft: number };
}

type Phase = 'idle' | 'planned' | 'moving' | 'resting' | 'kept';

export function watchSheetRest(h: SheetRestHost, d: SheetRestDeps): SheetRest {
  const keyboard = () => d.input() === 'keyboard';
  /** idle; a rest planned (waiting for the person to pause); moving there; resting; kept open by the person for the queue. */
  let phase: Phase = 'idle';
  let kind: RestKind = 'peek';
  /** What Home shows now (null: open), and a reduced-motion fade under way. */
  let shown: RestKind | null = null;
  let fading = false;
  /** We hold the moment (since `holdAt`). */
  let held = false;
  let holdAt = 0;
  /** A check belongs to this rest (not a card alone); when its moment's beat ends (0: not started, still held). */
  let checked = false;
  let momentEnd = 0;
  /** The last check, tap, finger or scroll on the sheet: the person is busy with it. */
  let activeAt = 0;
  /** The last time something kept it down: a card or a dialog, the moment, a celebration in line. */
  let busyAt = 0;
  /** When the current move began; how long it has been down with no card up (ms). */
  let movedAt = 0;
  let waited = 0;
  let lastTick = 0;
  /** The click being handled now was a tap (its time), or none (-1). */
  let tapAt = -1;
  let fingers = false;
  let mouse = false;
  let timer = 0;
  let fadeTimer = 0;
  let frame = 0;
  /** b4 r4: the list's place when the rest began (−1: none), the last control clicked in the sheet (a keyboard's
   * Space clicks too), and the list's scroll following a move: from the sheet's top `from` to `to`, `s0` to `s1`. */
  let kept = -1;
  let hit: Element | null = null;
  let follow: { from: number; to: number; s0: number; s1: number } | null = null;
  const list = () => h.sheet.querySelector<HTMLElement>('#tc-today-scroll');
  /** The row "make way" keeps in view: the one with focus, else the one just clicked. */
  const row = () => focusRow(h.sheet.contains(document.activeElement) ? document.activeElement : hit);
  const wayNow = () => wayTop(h.sheet, row(), h.geo());
  /** Plan the list for a move to `rest`, the sheet's top going to `to`: at its peek it stays where it is; "make way"
   * brings the row under the header as the sheet's top slides past it; coming back, it returns to where it was kept
   * (a row with keyboard focus kept in view). */
  const plan = (rest: RestKind | null, to: number) => {
    const el = list();
    follow = null;
    if (!el) return;
    if (rest && kept < 0) kept = el.scrollTop;
    const s0 = el.scrollTop;
    const s1 = rest === 'way' ? wayScroll(h.sheet, row(), to) : rest ? s0 : focusScroll(h.sheet, to, kept < 0 ? s0 : kept, h.geo());
    if (!rest) kept = -1;
    const from = h.sheet.getBoundingClientRect().top;
    if (Math.abs(to - from) < 1) el.scrollTop = s1;
    else follow = { from, to, s0, s1 };
  };
  /** When we last scrolled the list ourselves (not the person: the wait before a move doesn't start again for it). */
  let ownScroll = -1e9;
  /** Ready to make way (Home frames Mallow above where it will rest; measured on the next frame, once the check's toast
   * and the row's new place are on the page, before they are drawn), or not. Meanwhile the focused row stays clear of
   * the check's toast, which rests over the open sheet's bottom: the list moves it up as little as needed, in that
   * same frame, so the toast is never drawn over it. */
  const ready = (way: boolean) => {
    cancelAnimationFrame(frame);
    if (!way) return h.way(null);
    frame = requestAnimationFrame(() => {
      h.way(wayNow());
      const el = list();
      if (!el || follow) return;
      const to = focusScroll(h.sheet, h.sheet.getBoundingClientRect().top, el.scrollTop, h.geo());
      if (Math.abs(to - el.scrollTop) < 1) return;
      ownScroll = d.now();
      el.scrollTop = to;
    });
  };

  const start = () => {
    if (timer) return;
    lastTick = d.now();
    timer = window.setInterval(tick, TICK_MS);
  };
  const idle = () => {
    phase = 'idle';
    checked = false;
    momentEnd = 0;
    waited = 0;
    window.clearInterval(timer);
    timer = 0;
  };
  /** The moment may start now (the sheet has rested, the person took over, or it waited HOLD_MAX_MS). */
  const release = () => {
    if (!held) return;
    held = false;
    d.hold(false);
    if (checked) momentEnd = Math.max(momentEnd, d.now() + d.stepMs);
  };
  /** Move it (under reduced motion: fade out where it is, then move and fade in). */
  const go = (rest: RestKind | null) => {
    window.clearTimeout(fadeTimer);
    movedAt = d.now();
    const to = () => {
      const g = h.geo();
      const top = rest === 'way' ? wayNow() : rest ? g.restTop : g.openTop;
      if (rest === 'way') h.way(top);
      plan(rest, top);
      fading = false;
      shown = rest;
      h.set(rest, false);
    };
    if (!h.reduce() || rest === shown) return to();
    fading = true;
    h.set(shown, true);
    fadeTimer = window.setTimeout(to, FADE_MS);
  };
  /** It has rested where it was sent: the moment may start (Home has published the band for this place). */
  const arrive = () => {
    phase = 'resting';
    release();
  };
  /** The moment is over and the queue empty (or it waited long enough): it comes back (kept open: nothing to do). */
  const done = () => {
    const was = phase;
    idle();
    ready(false);
    if (was !== 'kept') go(null);
  };
  /** The moment is held, or its beat (and the moment itself, STEP_OVER_MS past the beat at most) still playing. */
  const playing = (now: number) => held || (momentEnd > 0 && (now < momentEnd || (d.stepping() && now - momentEnd < STEP_OVER_MS)));

  function tick() {
    const now = d.now();
    const dt = now - lastTick;
    lastTick = now;
    if (!h.open()) {
      // closed by the person, or Home hid the sheet (Watch mode, an evolution): nothing to keep
      const was = shown;
      release();
      idle();
      ready(false);
      window.clearTimeout(fadeTimer);
      shown = null;
      fading = false;
      follow = null;
      kept = -1;
      if (was) h.set(null, false);
      return;
    }
    // (the moment never waits longer than HOLD_MAX_MS for the sheet)
    if (held && now - holdAt >= HOLD_MAX_MS) release();
    if (phase === 'planned') {
      if (fingers || mouse || now - activeAt < SETTLE_MS) return;
      // the moment had to start first and it's too late in it to be worth it now: it stays open
      if (!held && momentEnd && now > momentEnd - LATE_MS) {
        idle();
        ready(false);
        return;
      }
      // (the keyboard came in meanwhile: make way, rather than rest it with the focused row out of sight)
      if (kind === 'peek' && (keyboard() || keyboardFocusIn(h.sheet))) kind = 'way';
      phase = 'moving';
      go(kind);
      return;
    }
    if (phase === 'moving') {
      // (Home says when it has rested; a move it never hears the end of counts as done)
      if (!fading && now - movedAt > MOVE_MAX_MS) arrive();
      return;
    }
    if (phase !== 'resting' && phase !== 'kept') return;
    // (a card, a dialog or a toast showing: the queue is moving, and the time doesn't count toward QUEUE_MAX_MS)
    if (h.card() || d.modal() || d.toast()) {
      busyAt = now;
      return;
    }
    waited += dt;
    if (playing(now)) {
      busyAt = now;
      return;
    }
    if (waited < QUEUE_MAX_MS) {
      // a celebration in line keeps it down; one may still join for a moment after the last
      if (d.next(QUEUE_TURNS)) {
        busyAt = now;
        return;
      }
      if (now - busyAt < QUEUE_GAP_MS) return;
    }
    done();
  }

  const offCheck = d.events.on('habit:completed', () => {
    if (!h.open()) return;
    const now = d.now();
    activeAt = now;
    // a tap's check: a click with a pointer (`detail` ≥ 1) just now, no keyboard about; anything else is the keyboard's
    // or a screen reader's
    const tap = now - tapAt <= 50 && !keyboard() && !keyboardFocusIn(h.sheet);
    if (phase === 'moving' || phase === 'resting') {
      // a check while it makes way or rests (the peek's, or a row in "make way"): it rests until this moment ends too
      checked = true;
      if (!held) momentEnd = Math.max(momentEnd, now + d.stepMs);
      return;
    }
    if (phase === 'planned') {
      // another check before it moves: the wait starts again (the keyboard's makes way rather than rest at the peek)
      checked = true;
      if (!tap && kind === 'peek') {
        kind = 'way';
        ready(true);
      }
      return;
    }
    // open (or kept open by the person for a queue): this check's moment gets the sheet out of its way
    kind = tap ? 'peek' : 'way';
    phase = 'planned';
    checked = true;
    momentEnd = 0;
    waited = 0;
    busyAt = 0;
    held = true;
    holdAt = now;
    d.hold(true);
    if (kind === 'way') ready(true);
    start();
  });

  const s = h.sheet;
  const onClick = (e: MouseEvent) => {
    hit = e.target as Element;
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
    if (phase === 'planned' && d.now() - ownScroll > SETTLE_MS) activeAt = d.now();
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
      // (the last card gone, with keyboard focus back on a row in a sheet resting at its peek: it makes way, so it shows)
      if (!up && shown === 'peek' && phase === 'resting' && keyboard() && keyboardFocusIn(h.sheet) && !d.modal()) {
        kind = 'way';
        phase = 'moving';
        go('way');
        return;
      }
      if (!up || !h.open()) return;
      const now = d.now();
      busyAt = now;
      // (kept open by the person for this queue; or already resting at its peek under it)
      if (phase === 'kept' || (shown === 'peek' && (phase === 'resting' || phase === 'moving'))) return;
      // over the open sheet, or over "make way": it rests at its peek under the card
      if (phase === 'idle') waited = 0;
      if (kind === 'way') ready(false);
      kind = 'peek';
      phase = 'moving';
      go('peek');
      start();
    },
    cancel(opening = false) {
      const queue = phase !== 'idle';
      release();
      window.clearTimeout(fadeTimer);
      fading = false;
      ready(false);
      // (reopened from a rest: the list comes back to exactly where it was as the sheet opens)
      if (opening && shown) plan(null, h.geo().openTop);
      else follow = null;
      if (!opening) kept = -1;
      shown = null;
      // the person opened (or closed) it: an open sheet stays open for the rest of this queue
      if (queue && opening && h.open()) {
        phase = 'kept';
        start();
      } else idle();
    },
    rested() {
      if (phase === 'moving' && !fading && shown === kind) arrive();
    },
    frame(top) {
      const f = follow;
      const el = f ? list() : null;
      if (!f || !el) return;
      const p = Math.min(1, Math.max(0, (top - f.from) / (f.to - f.from)));
      el.scrollTop = Math.round(f.s0 + (f.s1 - f.s0) * p);
      if (p >= 1) follow = null;
    },
    focus() {
      if (!keyboard() || !shown || h.card() || d.modal()) return;
      // keyboard focus in a sheet resting at its peek: it makes way instead, so the focused row shows
      if (shown === 'peek') {
        if (phase !== 'resting' && phase !== 'moving') return;
        kind = 'way';
        phase = 'moving';
        go('way');
        return;
      }
      // in "make way", focus moving to another row keeps it in view (the list scrolls, the nearest edge)
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const el = list();
        if (!el) return;
        if (follow) follow.s1 = focusScroll(h.sheet, follow.to, follow.s1, h.geo());
        else el.scrollTop = focusScroll(h.sheet, h.sheet.getBoundingClientRect().top, el.scrollTop, h.geo());
      });
    },
    stop() {
      release();
      idle();
      window.clearTimeout(fadeTimer);
      cancelAnimationFrame(frame);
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
    info: () => ({ phase, kind, resting: phase === 'resting', planned: phase === 'planned', held, kept: phase === 'kept', momentLeft: Math.max(0, momentEnd - d.now()) }),
  };
}

/* ---------------------------------------------------------------- b4 r4: where "make way" rests it, and its list */

/** About this share of the screen from the top is where "make way" rests the sheet, when the layout allows. */
export const WAY_AT = 0.5;
/** …and the island keeps at least this share of the screen above it, under the message lane (Mallow, then the plant's close-up). */
export const WAY_BAND = 0.25;
/** Room kept around the focused row: under the sheet's header, above a toast or the nav (px). */
export const WAY_GAP = 8;
/** A row taller than this (its options open) keeps just its focused control in view instead (px). */
const ROW_MAX = 140;

/** The phone layout "make way" is worked out from (px; Home measures it). */
export interface SheetGeo {
  vh: number;
  /** The nav's top. */
  navTop: number;
  /** The message lane's bottom: the island's band starts under it. */
  laneBottom: number;
  /** The sheet's top when open, and when resting at its peek. */
  openTop: number;
  restTop: number;
}

/**
 * Where an element rests (px from the top of the screen), from its layout box: transforms (a card's slide-in, a row's
 * re-sort) are left out, the scrolling of the layers it sits in is counted. (Moved here from cardWatch.ts, b4 r4.)
 */
export function restingTop(el: HTMLElement): number {
  let y = 0;
  for (let n: HTMLElement | null = el; n; ) {
    y += n.offsetTop;
    const parent = n.offsetParent as HTMLElement | null;
    if (!parent) break;
    for (let a: HTMLElement | null = n.parentElement; a; a = a.parentElement) {
      y -= a.scrollTop;
      if (a === parent) break;
    }
    n = parent;
  }
  return y;
}

/** The row a check or a focused control belongs to: a Today row, else the control itself (a tall row: the control). */
export function focusRow(el: Element | null): HTMLElement | null {
  if (!(el instanceof HTMLElement)) return null;
  const row = el.closest<HTMLElement>('#tc-today-scroll li');
  return row && row.offsetHeight <= ROW_MAX ? row : el;
}

/** The sheet's list, the list's inset under the sheet's top (the handle) and its sticky header's height (px). */
function parts(sheet: HTMLElement) {
  const list = sheet.querySelector<HTMLElement>('#tc-today-scroll');
  const head = list?.querySelector<HTMLElement>('.today-head');
  return { list, inset: list ? list.getBoundingClientRect().top - sheet.getBoundingClientRect().top : 28, head: head?.offsetHeight ?? 0 };
}

/** The lowest edge a row may reach: above a toast resting over the sheet (where it ends up) and above the nav (px). */
function floorOf(g: SheetGeo): number {
  let top = g.navTop;
  for (const t of document.querySelectorAll<HTMLElement>('[data-toast]')) {
    const r = t.getBoundingClientRect();
    // (a toast in the bottom slot rests right above the nav: its own height, wherever its entrance has it now)
    if (r.height > 0 && r.top > g.vh * 0.4) top = Math.min(top, g.navTop - 12 - t.offsetHeight);
  }
  return top - WAY_GAP;
}

/**
 * Where "make way" rests the sheet (px from the top): about half the screen (WAY_AT), lower if the island would keep
 * less than WAY_BAND above it under the lane, but never so low that `row` can't show whole under the sheet's header,
 * above a toast and the nav: the focused row wins when both can't be had (a very short screen, the largest text).
 * Always between the open sheet's top and its peek's.
 */
export function wayTop(sheet: HTMLElement, row: HTMLElement | null, g: SheetGeo): number {
  const { inset, head } = parts(sheet);
  const most = floorOf(g) - (row?.offsetHeight ?? 64) - head - inset - WAY_GAP;
  const want = Math.max(g.vh * WAY_AT, g.laneBottom + g.vh * WAY_BAND);
  return Math.round(Math.min(g.restTop, Math.max(g.openTop, Math.min(most, want))));
}

/**
 * The list's scroll for "make way": `row` just under the sheet's header once the sheet's top is at `to` (what is
 * above it goes under the header). Followed frame by frame as the sheet moves (HomeScreen), so the row stays where it
 * is on screen while the sheet's top slides past it.
 */
export function wayScroll(sheet: HTMLElement, row: HTMLElement | null, to: number): number {
  const { list, inset, head } = parts(sheet);
  if (!list) return 0;
  if (!row || !list.contains(row)) return list.scrollTop;
  const from = sheet.getBoundingClientRect().top;
  const s = list.scrollTop + restingTop(row) - from - inset - head - WAY_GAP;
  const max = list.scrollHeight - (list.clientHeight - (to - from));
  return Math.round(Math.max(0, Math.min(max, s)));
}

/**
 * The list's scroll `s` (say, where it was kept), moved as little as needed for the element with focus inside the list
 * to show whole once the sheet's top is at `to`: under the header, above a toast and the nav (the nearest edge). With
 * no focus inside the list, `s` as it is.
 */
export function focusScroll(sheet: HTMLElement, to: number, s: number, g: SheetGeo): number {
  const { list, inset, head } = parts(sheet);
  const f = document.activeElement;
  if (!list || !(f instanceof HTMLElement) || !list.contains(f)) return s;
  const row = focusRow(f) ?? f;
  const from = sheet.getBoundingClientRect().top;
  const top = restingTop(row) + (to - from) - (s - list.scrollTop);
  const min = to + inset + head + WAY_GAP;
  // (the toast and the nav stay where they are while the sheet moves)
  const max = floorOf(g) - row.offsetHeight;
  let out = s;
  if (top < min) out -= min - top;
  else if (top > max) out += Math.min(top - max, top - min);
  return Math.round(Math.max(0, Math.min(list.scrollHeight - (list.clientHeight - (to - from)), out)));
}
