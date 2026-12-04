/**
 * One celebration at a time (moment batch, retention 5b): the one sequencer that everything which celebrates or
 * announces asks before it shows. It doesn't replace the moments' own checks (a calm Home, no dialog, Mallow awake…,
 * calm.ts and the rest); it adds, in one place, what they lacked:
 *
 * 1. **A calm gap.** After anything celebrating leaves the screen (a dialog or card: layers.ts; a cinematic; a toast; a
 *    moment's line; the tiny-step moment, about 2.6 s after each check) the next one waits `GAP_MS`. After an
 *    evolution the new place breathes: nothing comes for `BREATH_MS` (more than 6 s) after "Wonderful!".
 * 2. **One order.** When several are due together, `ORDER` decides. A moment asks with `celebrationTurn(id)` as its
 *    last check, on every tick while it's ready otherwise (or lists itself with `celebrationWaiting(id)` while it
 *    settles). It has the turn when nothing is showing, the gap has passed and nothing earlier in `ORDER` is waiting;
 *    moments that came due while something was showing all wait out the same gap, so they line up in ORDER. (An
 *    evolution that is about to play lists itself from the moment it's due, so everything else waits for it; one that
 *    can't play yet — off Home, held behind fewer surprises' "Watch now", in Watch mode — doesn't hold anyone back.)
 * 3. **Showing counts.** A turn holds the stage for `TURN_HOLD_MS` until the moment's card registers as a layer; a
 *    toast or a line that celebrates holds it for its own time (`claimCelebration`).
 *
 * The step itself never waits: a check's own feedback (its sound, the orbs, its toast, Mallow's glad beat) is
 * immediate, and celebrations wait for it, so checking three steps quickly never queues three cards in between.
 * Watch mode, the first-run tour and the cinematics are modal, so they count as showing. Fewer surprises (Calm mode)
 * still decides *whether* a one-time moment comes by itself (features/calm/momentGate.ts); this decides *when*.
 *
 * The order, first to last:
 *
 * | id | what |
 * |---|---|
 * | evolution | the evolution cinematic and its card (it never waits for a toast: it clears them) |
 * | place | "Welcome to …": the move into the new form's place |
 * | level | the level-up banner (wide screens) or toast (phones) |
 * | welcome | welcome back after a break (a wave, a line, the gift) or a fresh start |
 * | morning | b7: the morning reveal, what changed on the island overnight (the first calm open of a day) |
 * | energy | b7: "How's your energy today?", one tap that shapes the day |
 * | story | a trip's story home, opening by itself (the first week of stories) |
 * | trip | the day's bag: the packing card, the postcard riding along, the classic Sunbeam postcard |
 * | week | Week in bloom |
 * | rooted, islet | a habit takes root or blooms; an islet drifts close |
 * | find | a find's card |
 * | collection, anniversary | a set, the album or the shelf completed; 50, 100, 200, 365 days together |
 * | season, visitor | a season, the year's seed, the longest night, a full moon; a visitor's first arrival (b4 r3, lead:
 *   the day's own news first: a season or a dated night explains how the island looks, a first visit can wait) |
 * | recap | the monthly recap card (arc: MonthRecapMoment; after a season arriving the same day: the change, then the look back) |
 * | intro | the quiet note when parts of the app appear |
 * | install | the Home Screen note |
 * | tomorrow | day one's plan for tomorrow (Mallow's line) |
 * | reminder | the Today reminder card's first showing |
 *
 * First-load and small: Home's lazy moments take these functions from the moments host (host.ts). Nothing is saved.
 *
 * A new moment joins by taking an id in ORDER (where it should go when due with others) and asking for its turn as its
 * last check: `useWhenCalm(…, { seq: id, claimMs })` (moments/calm.ts), `celebrationTurn(id)` in its own loop, or
 * `useCelebrationTurn(id, want, claimMs)` for an inline card. A card or dialog holds the stage by itself (it registers a
 * layer); a toast or a line claims its time (`claimCelebration`). A card whose content loads lazily asks only once it is
 * ready to show (a turn holds the stage for TURN_HOLD_MS as its card appears).
 */
import { useEffect, useState } from 'react';
import { modalLayerOpen } from '@/design-system/layers';
import { useToasts } from '@/design-system/feedback';
import { gameEvents } from '@/game/core/events';
import { stepHeld, useStage } from '@/game/scene/stageStore';

export const ORDER = [
  'evolution',
  'place',
  'level',
  'welcome',
  // batch b7: the first calm open of a day — what changed overnight, then how much energy there is today
  'morning',
  'energy',
  'story',
  'trip',
  'week',
  'rooted',
  'islet',
  'find',
  'collection',
  'anniversary',
  'season',
  'visitor',
  'recap',
  'intro',
  'install',
  'tomorrow',
  'reminder',
] as const;
export type CelebrationId = (typeof ORDER)[number];

/** The calm gap between two celebrations (ms). */
export const GAP_MS = 1800;
/** After an evolution's card closes, the new place breathes this long with nothing on top (ms; the brief asks ≥ 6 s). */
export const BREATH_MS = 7000;
/** The tiny-step moment after each check: Mallow's glad beat and the plant's growth (ms).
 * (b4 r3, lead) 3000: the moment now runs to 3.0 s (stepMoment STEP_TIMES.end), the camera's way back included, so a
 * card never lands while the close-up glides home. */
export const STEP_BEAT_MS = 3000;
/**
 * (b4 r4, home) The moment may start late (held up to 1.5 s while the open Today sheet makes way) and run a little past
 * its beat: celebrations wait while it is held or playing (the stage store's `stepHold` / `stepping`), up to this long
 * after its check (ms), so a moment the world never finishes can't hold them up for good.
 */
export const STEP_LONGEST_MS = STEP_BEAT_MS + 3000;
/** An evolution follows the step that brought it this soon after the step's own beat (ms). */
export const EVOLUTION_AFTER_STEP_MS = 700;
/** A turn holds the stage this long while its card or toast appears (ms). */
export const TURN_HOLD_MS = 1200;
/** A moment that stopped asking this long ago isn't waiting any more (ms). */
export const ASK_TTL_MS = 1500;
const TICK_MS = 200;

interface Asked {
  first: number;
  last: number;
}

const asked = new Map<CelebrationId, Asked>();
/** When each kind of "showing" was last seen (Date.now()); a known end in the future for timed ones. */
const seen = { modal: 0, toast: 0, cinematic: 0 };
let holdUntil = 0;
/** The hold is a turn's bridge until its card appears (it ends once a card or cinematic is on screen), not a claim. */
let holdIsTurn = false;
let stepUntil = 0;
/** (b4 r4, home) When the last check came (STEP_LONGEST_MS counts from it). */
let stepAt = 0;
let breathUntil = 0;
/** (QA) the turns given, newest last: [id, Date.now()]. */
const log: [CelebrationId, number][] = [];
let ticker: number | null = null;
/** The last time looked at: a clock that goes back (tests, a clock set back by hand) forgets everything before. */
let lastNow = 0;

const rank = (id: CelebrationId) => ORDER.indexOf(id);

/**
 * Forget times from a clock that went back a long way (a test pinning an earlier day, a clock set back by hand). Small
 * steps back are only jitter (a fake clock runs a late timer at its own time) and change nothing.
 */
const REWIND_MS = 30_000;
function sane(now: number): void {
  if (now < lastNow - REWIND_MS) forget();
  else if (now < lastNow) return;
  lastNow = now;
}

function forget(): void {
  asked.clear();
  seen.modal = 0;
  seen.toast = 0;
  seen.cinematic = 0;
  holdUntil = 0;
  holdIsTurn = false;
  stepUntil = 0;
  stepAt = 0; // (b4 r4, home)
  breathUntil = 0;
}

/** Look at what is on screen now and remember it (a modal, a toast, a cinematic). Cheap: no allocation. */
function observe(now: number): void {
  sane(now);
  if (modalLayerOpen()) seen.modal = now;
  if (useToasts.getState().toasts.length > 0) seen.toast = now;
  if (useStage.getState().cinematic) seen.cinematic = now;
  // (b4 r4, home) the tiny step's moment, held for the open Today sheet or playing past its beat: the step's wait (and
  // the gap after it) counts from its real end
  if ((useStage.getState().stepping || stepHeld(now)) && now - stepAt < STEP_LONGEST_MS) stepUntil = Math.max(stepUntil, now + TICK_MS);
  // the turn's card (or cinematic) is on screen now: it holds the stage itself
  if (holdIsTurn && holdUntil > now && (seen.modal === now || seen.cinematic === now)) {
    holdUntil = now;
    holdIsTurn = false;
  }
}

/** Something is showing right now that `id` must wait for. */
function showing(id: CelebrationId | null, now: number): boolean {
  if (seen.modal === now || seen.cinematic === now || holdUntil > now) return true;
  if (id === 'evolution') return stepUntil + EVOLUTION_AFTER_STEP_MS > now;
  return stepUntil > now || seen.toast === now;
}

/** The earliest time `id` may show: the gap after whatever showed last, or the breath after an evolution. */
function readyAt(id: CelebrationId | null): number {
  const gap = Math.max(seen.modal, seen.cinematic, holdUntil) + GAP_MS;
  if (id === 'evolution') return Math.max(gap, breathUntil, stepUntil + EVOLUTION_AFTER_STEP_MS);
  return Math.max(gap, breathUntil, stepUntil + GAP_MS, seen.toast + GAP_MS);
}

/**
 * Nothing celebrating is on screen and the gap since the last one has passed (no order, nothing registered): for
 * `calmNow()` and the other "is Home calm?" checks.
 */
export function celebrationQuiet(now = Date.now()): boolean {
  observe(now);
  return !showing(null, now) && now >= readyAt(null);
}

/**
 * May celebration `id` show now? Call it last, on every tick while the moment is otherwise ready: it lists the moment
 * as waiting and answers true once it's its turn (then the stage is held for TURN_HOLD_MS). `asked`: the person asked
 * to see it (fewer surprises' "Show me"), so it doesn't wait behind others or for an evolution's breath, only the gap.
 */
export function celebrationTurn(id: CelebrationId, { asked: personAsked = false }: { asked?: boolean } = {}): boolean {
  const now = Date.now();
  celebrationWaiting(id, now);
  if (showing(id, now)) return false;
  if (personAsked) {
    if (now < Math.max(seen.modal, seen.cinematic, holdUntil, seen.toast) + GAP_MS) return false;
  } else {
    if (now < readyAt(id)) return false;
    for (const [other, at] of asked) {
      if (other !== id && now - at.last <= ASK_TTL_MS && rank(other) < rank(id)) return false;
    }
  }
  asked.delete(id);
  holdUntil = now + TURN_HOLD_MS;
  holdIsTurn = true;
  if (log.push([id, now]) > 40) log.shift();
  return true;
}

/**
 * List `id` as waiting without asking for the turn yet (a moment that is ready but still settling), so moments due at
 * the same time line up in ORDER.
 */
export function celebrationWaiting(id: CelebrationId, now = Date.now()): void {
  startTicking();
  observe(now);
  const a = asked.get(id);
  if (!a || now - a.last > ASK_TTL_MS) asked.set(id, { first: now, last: now });
  else a.last = now;
}

/** A celebration that is a toast or a line holds the stage while it shows (ms from now). */
export function claimCelebration(_id: CelebrationId, ms: number): void {
  const now = Date.now();
  sane(now);
  holdUntil = Math.max(holdUntil, now + ms);
  holdIsTurn = false;
}

/** The new place is breathing after an evolution (nothing should come on top yet). */
export function celebrationBreathing(now = Date.now()): boolean {
  return breathUntil > now;
}

/**
 * home (b4 r3): is the next celebration in line one of `ids` (the first in ORDER of those that asked within
 * ASK_TTL_MS)? Home keeps the open Today sheet resting after a tiny step's moment while the next one is a card
 * (features/home/sheetRest.ts), so the sheet doesn't rise and fall again in the gap between the two.
 */
export function celebrationNextIn(ids: readonly CelebrationId[], now = Date.now()): boolean {
  let next: CelebrationId | null = null;
  for (const [id, at] of asked) if (now - at.last <= ASK_TTL_MS && (next === null || rank(id) < rank(next))) next = id;
  return next !== null && ids.includes(next);
}

/**
 * Run `fn` once it is `id`'s turn (for announcements outside React: the place toast after an evolution, the level-up),
 * then hold the stage `claimMs` for it. Gives up quietly after `giveUpMs` (a stale announcement never pops up later).
 * Returns a cancel function.
 */
export function whenCelebrationTurn(id: CelebrationId, fn: () => void, { claimMs = 0, giveUpMs = 120_000 }: { claimMs?: number; giveUpMs?: number } = {}): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const start = Date.now();
  const t = window.setInterval(() => {
    if (Date.now() - start > giveUpMs) {
      window.clearInterval(t);
      return;
    }
    if (document.visibilityState !== 'visible' || !celebrationTurn(id)) return;
    window.clearInterval(t);
    fn();
    if (claimMs > 0) claimCelebration(id, claimMs);
  }, TICK_MS);
  return () => window.clearInterval(t);
}

/**
 * React: true once `id` has had its turn while `want` (then it stays true, so a card that appeared stays put until
 * `want` ends); `claimMs` holds the stage that long as it appears (an inline card, a line). Polls only while waiting.
 */
export function useCelebrationTurn(id: CelebrationId, want: boolean, claimMs = 0): boolean {
  const [granted, setGranted] = useState(false);
  useEffect(() => {
    if (!want) {
      setGranted(false);
      return;
    }
    if (granted) return;
    const take = () => {
      if (document.visibilityState !== 'visible' || !celebrationTurn(id)) return false;
      if (claimMs > 0) claimCelebration(id, claimMs);
      setGranted(true);
      return true;
    };
    if (take()) return;
    const t = window.setInterval(() => take() && window.clearInterval(t), TICK_MS);
    return () => window.clearInterval(t);
  }, [id, want, granted, claimMs]);
  return want && granted;
}

function startTicking(): void {
  if (ticker !== null || typeof window === 'undefined') return;
  ticker = window.setInterval(() => observe(Date.now()), TICK_MS);
}

/** A check: the tiny-step moment plays (STEP_BEAT_MS), and celebrations wait for it. */
export function noteStep(now = Date.now()): void {
  sane(now);
  stepUntil = now + STEP_BEAT_MS;
  stepAt = now; // (b4 r4, home)
  startTicking();
}

gameEvents.on('habit:completed', () => noteStep());
// A cinematic ended: the gap counts from now. An evolution that completed ("Wonderful!") lets the new place breathe;
// one left part-way (D-074: it stays pending and plays again on Home) doesn't.
useStage.subscribe((s, prev) => {
  if (prev.cinematic && !s.cinematic) {
    const now = Date.now();
    sane(now);
    seen.cinematic = now;
  }
});
gameEvents.on('evolution:complete', () => {
  const now = Date.now();
  sane(now);
  seen.cinematic = now;
  breathUntil = now + BREATH_MS;
});

/**
 * (b7 morning) When `id` last had its turn on this visit (Date.now()), or 0: the morning reveal steps aside on a day
 * the welcome back came first.
 */
export function lastTurn(id: CelebrationId): number {
  for (let i = log.length - 1; i >= 0; i -= 1) if (log[i]![0] === id) return log[i]![1];
  return 0;
}

/**
 * QA / diagnostics (`window.__TC_SEQUENCE__()`): quiet now, who asked lately, how long the hold, the step beat and the
 * breath still run (ms, ≤ 0 when over), and the turns given ([id, Date.now()], newest last).
 */
export function sequenceInfo() {
  const now = Date.now();
  return { quiet: celebrationQuiet(now), asked: [...asked.keys()], hold: holdUntil - now, step: stepUntil - now, breath: breathUntil - now, log };
}

if (typeof window !== 'undefined') (window as unknown as Record<string, unknown>).__TC_SEQUENCE__ = sequenceInfo;
// (unit tests start each test with nothing showing or waiting: tests/unit/setup.ts calls this; stripped from builds)
if (import.meta.env.MODE === 'test') (globalThis as Record<string, unknown>).__TC_RESET_SEQUENCE__ = () => __resetSequence();

/** Tests only: nothing showing or waiting, toasts included (a faked clock never lets them expire). */
export function __resetSequence(): void {
  forget();
  lastNow = 0;
  log.length = 0;
  useToasts.getState().clear();
  if (ticker !== null && typeof window !== 'undefined') window.clearInterval(ticker);
  ticker = null;
}
