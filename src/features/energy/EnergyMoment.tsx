/**
 * The day's energy question on Home (batch b7, energy): on the first calm open of a day, "How’s your energy today?"
 * (EnergyCard.tsx). It rides in Home's moments chunk (HomeMoments.tsx) and decides only from the energy record; the
 * card loads in its own chunk once the question is due.
 *
 * - **When** (features/energy/rules.ts `energyQuestionDue`): from the day after this device first knew the question
 *   (a first day, or the day the app updates, stays quiet), once a day at most, and not once today has an answer (Today's
 *   chip answers it too). It counts as asked the moment it shows, so it never comes twice that day, even after a reload.
 * - **Its turn:** `energy` in the day's one order (moments/sequence.ts), right after the morning reveal (`morning`) and
 *   before the rest of the day's news (a story, a trip…). It waits like every moment (calm.ts `useWhenCalm`): never
 *   over a dialog, a story, a cinematic, an evolution about to play, the first-run tour or Watch mode. It starts asking
 *   `AFTER_MS` after Home opens, once the world has drawn (or `WORLD_WAIT_MS` without it), while Mallow is awake and
 *   not within `AFTER_WAKE_MS` of a morning wake: the reveal, which waits for the world and for Mallow's wake, lists
 *   itself first and so goes first. With fewer surprises (Calm mode) it waits behind the Today note ("Show me").
 * - Nothing here runs in Little Sprouts (HomeMoments returns before it).
 *
 * QA: `window.__TC_MOMENTS__.energy()` shows the card now (HomeMoments.tsx), saving only what is answered.
 */
import { useEffect, useRef, useState } from 'react';
import { showingWaiting } from '@/features/calm/momentGate';
import { awake, useWhenCalm } from '@/features/home/moments/calm';
import { host } from '@/features/home/moments/host';
import { useEnergy } from '@/stores/energyStore';
import type { DateKey } from '@/utils/time';
import { LOW_DAY_LINES } from '@/features/home/lines/energy';
import { energyQuestionDue } from './question';
import { markAsked, noteSince } from './actions';

/** It starts asking for its turn this long after Home opens (ms): the morning reveal is listed by then. */
export const AFTER_MS = 4000;
/** It waits this long for the world to draw (ms), then goes without it (it may be missing or slow), as MorningWake does. */
export const WORLD_WAIT_MS = 6000;
/** After a morning wake it waits this long (ms): the reveal waits for the wake, then lists itself. */
export const AFTER_WAKE_MS = 5000;
/** Calm this long before its turn (ms). */
const SETTLE_MS = 1400;

type CardModule = typeof import('./EnergyCard');

/** The question card, in its own chunk (Today's chip loads the same one); null if it can't load (it waits for the next visit). */
function loadCard(): Promise<CardModule | null> {
  return import('./EnergyCard').catch(() => null);
}

/** QA: show the card now (set while the moment is mounted). */
let preview: (() => void) | null = null;

/** QA (`window.__TC_MOMENTS__.energy()`): the question card now, whatever the day's record says (nothing is marked). */
export function previewEnergy(): void {
  preview?.();
}

/** The world has drawn (or can't), Mallow is up and not just woken — or the person asked to see it (Show me). */
export function readyToAsk(openedAt: number, now = Date.now()): boolean {
  if (showingWaiting()) return true;
  const h = host();
  if (!h.useStage.getState().ready && now - openedAt < WORLD_WAIT_MS) return false;
  if (now - h.usePet.getState().wokeAt < AFTER_WAKE_MS) return false;
  return awake();
}

export function EnergyMoment() {
  const h = host();
  // (looks again when the app comes back into view or a new day begins with Home still open)
  h.usePresence((s) => s.wake);
  const today: DateKey = h.todayKey();
  const since = useEnergy((s) => s.since);
  const asked = useEnergy((s) => s.asked);
  const answer = useEnergy((s) => s.days[today] ?? null);
  const due = energyQuestionDue({ today, since, asked, answer });
  const [card, setCard] = useState<CardModule | null>(null);
  /** The day the card is showing for (null: closed). */
  const [shown, setShown] = useState<DateKey | null>(null);
  const openedAt = useRef(Date.now());

  // The first day this device knows the question: it comes from tomorrow.
  useEffect(() => noteSince(today), [today]);

  // A low day: Mallow's slow-day thoughts join its idle ones (petLines.ts `extraIdle`), and leave with the day.
  useEffect(() => {
    h.extraIdle.lines = answer === 'low' ? LOW_DAY_LINES : [];
    return () => {
      h.extraIdle.lines = [];
    };
  }, [answer, h]);

  useEffect(() => {
    preview = () => void loadCard().then((m) => m && (setCard(m), setShown(h.todayKey())));
    return () => {
      preview = null;
    };
  }, [h]);

  // Due: fetch the card (its own chunk) before asking for the turn, so it shows the moment the turn comes.
  useEffect(() => {
    if (!due || card) return;
    let live = true;
    void loadCard().then((m) => live && m && setCard(m));
    return () => {
      live = false;
    };
  }, [due, card]);

  useWhenCalm(
    due && !!card && shown === null,
    () => {
      markAsked(today);
      setShown(today);
    },
    { afterMs: AFTER_MS, settleMs: SETTLE_MS, gate: 'energy', seq: 'energy', extra: () => readyToAsk(openedAt.current) },
  );

  if (!card) return null;
  return <card.EnergyCard day={shown ?? today} mode="ask" open={shown !== null} onClose={() => setShown(null)} />;
}
