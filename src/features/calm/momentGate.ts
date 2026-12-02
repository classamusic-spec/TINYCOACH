/**
 * Fewer surprises (Calm mode): one-time moments wait for the person instead of popping up by themselves.
 *
 * How a moment system uses it (any scope; the existing ones are wired with one-line `// calm:` edits):
 * - Call `canSurprise('your-moment')` on every check while your moment is due, next to your other checks (a calm
 *   Home, no dialog open…), which stay as they are. With fewer surprises off it is always true.
 *   With it on, the call lists your moment as waiting — the Today note says "Mallow has 2 things to show you" — and
 *   returns false until the person taps "Show me" and it's your moment's turn; then true until it has shown.
 * - Once your moment has shown it is no longer due, so it stops calling: its turn ends a moment later and the note
 *   shows what's left. One "Show me" opens one moment. Nothing opens the next one by itself.
 * - `canSurprise()` without an id counts as one unnamed moment.
 * - Trip stories wait in the mailbox (ExpeditionCard); an evolution waits behind its own note (`useEvolutionHeld`).
 *
 * Kept in memory only: what is waiting is never saved (a reload lists it again).
 */
import { create } from 'zustand';
import { useStage } from '@/game/scene/stageStore';
import { useSettings } from '@/stores/settingsStore';

/** A moment that stopped asking this long ago isn't waiting any more (it showed, or it isn't due now). */
export const WAIT_TTL_MS = 2000;
/** A moment given the turn that still hasn't shown after this long passes it on (it can't show just now). */
export const TURN_MS = 8000;
const TICK_MS = 400;

export interface GateState {
  /** Moments waiting for the person, in the order they first asked. */
  waiting: string[];
  /** The moment the person asked to see now, or null. */
  turn: string | null;
  /** "Later" on the Today note: it rests until the next visit (the `usePresence().wake` it was tapped at). */
  restingAt: number | null;
  /** "Watch now" on the evolution note: the evolution may start. */
  watch: boolean;
}

export const useMomentGate = create<GateState>(() => ({ waiting: [], turn: null, restingAt: null, watch: false }));

/** Moment id → when it last asked. */
const asked = new Map<string, number>();
let turnAt = 0;
let tried = new Set<string>();
let canShow: (id: string) => boolean = () => true;
let ticker: number | null = null;

const fewerSurprises = () => useSettings.getState().calm?.fewerSurprises === true;

function publish(): void {
  const waiting = [...asked.keys()];
  const prev = useMomentGate.getState().waiting;
  if (waiting.length !== prev.length || waiting.some((id, i) => id !== prev[i])) useMomentGate.setState({ waiting });
}

/** The turn goes to the next waiting moment not tried since "Show me" (or to nobody). */
function passTurn(): void {
  const next = useMomentGate.getState().waiting.find((id) => !tried.has(id) && canShow(id)) ?? null;
  if (next) tried.add(next);
  turnAt = Date.now();
  useMomentGate.setState({ turn: next });
}

function tick(): void {
  const now = Date.now();
  let changed = false;
  for (const [id, at] of asked) {
    if (now - at <= WAIT_TTL_MS) continue;
    asked.delete(id);
    changed = true;
  }
  if (changed) publish();
  const { turn } = useMomentGate.getState();
  if (turn !== null && !asked.has(turn)) useMomentGate.setState({ turn: null });
  else if (turn !== null && now - turnAt > TURN_MS) passTurn();
  if (asked.size === 0 && useMomentGate.getState().turn === null && ticker !== null) {
    window.clearInterval(ticker);
    ticker = null;
  }
}

function startTicking(): void {
  if (ticker === null && typeof window !== 'undefined') ticker = window.setInterval(tick, TICK_MS);
}

/**
 * May this one-time moment appear by itself right now? Always true with fewer surprises off. With it on, the call
 * lists the moment as waiting and answers true only while it's this moment's turn (the person asked to see it).
 */
export function canSurprise(id = 'moment'): boolean {
  if (!fewerSurprises()) return true;
  const isNew = !asked.has(id);
  asked.set(id, Date.now());
  if (isNew) publish();
  startTicking();
  return useMomentGate.getState().turn === id;
}

/**
 * The person asked to see what's waiting (a turn is open). Moments that would otherwise wait for a trip story in the
 * mailbox go ahead: with fewer surprises every story waits there until it's asked for.
 */
export function showingWaiting(): boolean {
  return fewerSurprises() && useMomentGate.getState().turn !== null;
}

/** Moments that need Mallow awake (a line and a reaction), and the visitor greeting also the 3D world on screen. */
export function needsCompanion(id: string): boolean {
  return id === 'visitor' || id.startsWith('season');
}

/**
 * "Show me": the first waiting moment that `eligible` allows gets the turn. Returns its id (null: nothing could).
 * One moment per tap: when it has shown, the turn ends and the next one waits for another tap.
 */
export function showNext(eligible: (id: string) => boolean = () => true): string | null {
  canShow = eligible;
  tried = new Set();
  useMomentGate.setState({ restingAt: null });
  passTurn();
  startTicking();
  return useMomentGate.getState().turn;
}

/** "Later": the note rests until the next visit (`wake` is `usePresence().wake` now). Nothing is lost. */
export function restUntilNextVisit(wake: number): void {
  useMomentGate.setState({ restingAt: wake, turn: null });
}

/** "Watch now" on the evolution note. */
export function watchEvolution(): void {
  useMomentGate.setState({ watch: true, restingAt: null });
}

/** With fewer surprises an evolution waits for "Watch now" (the Today note) instead of starting by itself. */
export function useEvolutionHeld(): boolean {
  const fewer = useSettings((s) => s.calm?.fewerSurprises ?? false);
  const watch = useMomentGate((s) => s.watch);
  return fewer && !watch;
}

// An evolution that ended (or was left mid-way: D-074 keeps it pending) waits for the next "Watch now".
useStage.subscribe((s, prev) => {
  if (prev.cinematic?.kind === 'evolve' && !s.cinematic && useMomentGate.getState().watch) useMomentGate.setState({ watch: false });
});

/** Tests only. */
export function __resetMomentGate(): void {
  asked.clear();
  tried = new Set();
  canShow = () => true;
  turnAt = 0;
  if (ticker !== null && typeof window !== 'undefined') window.clearInterval(ticker);
  ticker = null;
  useMomentGate.setState({ waiting: [], turn: null, restingAt: null, watch: false });
}
