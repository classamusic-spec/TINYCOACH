/**
 * Visitors' first arrivals. The first time each garden visitor comes to the island (stores/visitorStore.ts records
 * the day; the 3D world draws it), the companion notices: a line ("A frog hopped by! It likes your water days.") and
 * a toast with the visitor's drawn sticker and a pointer to the Visitor book. It waits for a calm moment on Home
 * with the world on screen (no dialog, no toast, the companion awake); a visitor that already left by then is let go
 * quietly. Later arrivals stay quiet, apart from a line now and then (at most one a day, on some days).
 */
import { useEffect } from 'react';
import { gameEvents } from '@/game/core/events';
import { pickVisitors, VISITOR_IDS, visitorById, type VisitorId } from '@/game/rules/visitors';
import { useHabits } from '@/stores/habitStore';
import { useMood } from '@/stores/moodStore';
import { useVisitors } from '@/stores/visitorStore';
import { sound } from '@/sound/soundEngine';
import { VISITOR_AGAIN, VISITOR_FIRST } from '@/features/home/lines/moments';
import { isUnlocked } from '@/features/disclosure/unlocks';
import { awake, useWhenCalm } from './calm';
import { host } from './host';
import { claimCelebration } from './sequence';

/** Who is on the island today (the same pure rule the world draws from). */
export function visitorsToday(): VisitorId[] {
  const h = useHabits.getState();
  return pickVisitors({
    today: host().todayKey(),
    habits: h.habits,
    completions: h.completions,
    restDays: h.restDays,
    focusSessions: host().useFocus.getState().sessions,
    moodDays: useMood.getState().entries.map((e) => e.dateKey),
  });
}

/** First visits that haven't had their hello yet, in the visitors' order. */
export function pendingArrivals(firstVisits: Partial<Record<VisitorId, string>>, greeted: readonly VisitorId[]): VisitorId[] {
  return VISITOR_IDS.filter((id) => !!firstVisits[id] && !greeted.includes(id));
}

/** The world has drawn, so the visitor is on screen (without WebGL there's nobody to see). */
const worldShowing = () => host().useStage.getState().ready;
const noToasts = () => host().useToasts.getState().toasts.length === 0;

/** The Island journal's Visitors page (flavor pass, journal track: each collection is its own page). */
export function openVisitorBook(navigate: (to: string) => void): void {
  navigate('/island/journal/visitors');
}

/** The hello: the companion's line, a little reaction, and the toast. `preview` (QA) changes nothing saved. */
export function greetVisitor(id: VisitorId, navigate: (to: string) => void, preview = false): void {
  const v = visitorById(id);
  if (!v) return;
  const h = host();
  const copy = VISITOR_FIRST[id];
  if (!preview) {
    useVisitors.getState().markGreeted(id);
    gameEvents.emit('moment:shown', { kind: 'first-time' });
  }
  // A short phone has room under the HUD for the toast or the speech chip, not both: the line follows the toast. If
  // another moment's line is showing by then (a season arriving, say), it waits for that line to end instead of
  // cutting it off.
  const short = window.innerHeight < 500 || (window.innerWidth < 640 && window.innerHeight < 720);
  const sayWhenFree = (tries = 0) => {
    const line = h.usePetLineStore.getState();
    if (line.text && !line.ambient && tries < 60) {
      window.setTimeout(() => sayWhenFree(tries + 1), 250);
      return;
    }
    line.say(copy.line);
    holdWhileUp(h.usePetLineStore.getState().id);
  };
  window.setTimeout(sayWhenFree, short ? TOAST_MS + 200 : 0);
  if (awake()) h.useStage.getState().trigger('curious');
  sound.play('ambient_soft_chime');
  // The Visitor book is on the Island tab, shown from the 2nd day: before it, the toast doesn't point there (audit
  // 2026-12-02: on day one "Say hi" opened the hidden Island journal), like the snack and way-to-play toasts.
  const book = isUnlocked('island');
  h.toast({
    icon: h.storyIcon(v.sticker),
    iconOnNarrow: true,
    title: copy.title,
    body: book ? 'In the Visitor book' : undefined,
    ...(book ? { actionLabel: 'Say hi', onAction: () => openVisitorBook(navigate) } : {}),
    durationMs: TOAST_MS,
  });
}

const TOAST_MS = 6000;
/** The hello's turn: its toast, then its line (what a short phone shows; the line can run longer, see holdWhileUp). */
export const HELLO_CLAIM_MS = TOAST_MS + 4400;
/** While the hello's line is up, its claim is renewed this often (ms), for at most HOLD_MAX_MS. */
const HOLD_EVERY_MS = 250;
const HOLD_MAX_MS = 20_000;

/**
 * (b7 audit) The hello's line holds the day's order for as long as it is up, as the energy reply's does. On a wide
 * screen it waits behind the visitor's own toast (one message at a time) and then shows its full time, which can run
 * past the turn's fixed claim: a card that came then landed on it (the monthly recap over the frog's hello).
 */
function holdWhileUp(said: number): void {
  const lines = host().usePetLineStore;
  const until = Date.now() + HOLD_MAX_MS;
  const hold = () => {
    const s = lines.getState();
    if (s.id !== said || !s.text || Date.now() > until) return;
    claimCelebration('visitor', HOLD_EVERY_MS + 100);
    window.setTimeout(hold, HOLD_EVERY_MS);
  };
  hold();
}

/** Hash of a day key: which days get a "they're back" line (about one in three). */
const dayRoll = (day: string) => [...day].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
let againSaidOn = '';

export function VisitorArrivals() {
  const h = host();
  const navigate = h.useNavigate();
  const firstVisits = useVisitors((s) => s.firstVisits);
  const greeted = useVisitors((s) => s.greeted);
  const next = pendingArrivals(firstVisits, greeted)[0] ?? null;

  // A first visitor who isn't on the island any more (it came while Home wasn't open) passes quietly.
  useEffect(() => {
    if (next && !visitorsToday().includes(next)) useVisitors.getState().markGreeted(next);
  }, [next]);

  useWhenCalm(next !== null, () => greetVisitor(next!, navigate), {
    afterMs: 4500,
    settleMs: 1500,
    gate: 'visitor', // calm: with fewer surprises the hello and its toast wait for "Show me"
    extra: () => noToasts() && awake() && worldShowing() && visitorsToday().includes(next!),
    // moment batch: its turn in the one order; the toast and the line after it hold the stage
    seq: 'visitor',
    claimMs: HELLO_CLAIM_MS,
  });

  // Now and then, a visitor met before is mentioned (ambient, so idle chatter rules apply).
  const today = h.todayKey();
  useWhenCalm(
    next === null && againSaidOn !== today && dayRoll(today) % 3 === 0,
    () => {
      const met = visitorsToday().filter((id) => greeted.includes(id));
      againSaidOn = today;
      if (met.length) h.usePetLineStore.getState().say(h.pickLine(VISITOR_AGAIN[met[dayRoll(today) % met.length]!]), undefined, true);
    },
    { afterMs: 40_000, settleMs: 2000, extra: () => awake() && worldShowing() && noToasts() },
  );
  return null;
}
