/**
 * When may a moment of its own appear? Moments wait their turn (D-059): never over a dialog, a sheet, a story or a
 * cinematic, never before an evolution that is about to play, after any trip story waiting to be told, and never
 * during the first-run tour or in Little Sprouts. Moment batch: one celebration at a time — every moment also waits
 * for the calm gap after the last celebration (and the tiny-step moment), and moments due together take their turns
 * in one order (sequence.ts).
 */
import { useEffect, useRef } from 'react';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { localHour } from '@/utils/time';
import { host } from './host';
// calm: fewer surprises (Calm mode) — the gate loads with this chunk, never with Home's first load
import { canSurprise, showingWaiting } from '@/features/calm/momentGate';
import { isWatching } from '@/features/watch/watchStore';
import type { CelebrationId } from './sequence';

/** The companion is awake (not tucked in, not napping through bedtime): reactions and lines can be seen. */
export function awake(): boolean {
  const now = Date.now();
  const s = useSettings.getState();
  return !host().companionAsleep(host().usePet.getState(), s, localHour(new Date(now), s.timeZone), now);
}

/**
 * Home is in view and settled, and nothing else is on its way or open (before the celebration gap: see calmNow).
 * (b7 morning) `story`: a trip story waiting in the mailbox holds this moment back (the default); the morning reveal
 * passes false, because it points at the mailbox (the story opens later, on its own turn).
 */
function calmBase(story = true): boolean {
  const h = host();
  if (document.visibilityState !== 'visible' || h.littleSproutsActive(window.location.pathname)) return false;
  const st = h.useStage.getState();
  return (
    st.view === 'home' &&
    !st.cinematic &&
    // flavor pass (watch): nothing pops up while the island is being watched
    !isWatching() &&
    !st.splashUp &&
    useProfile.getState().tutorialDone &&
    useProgress.getState().pendingEvolution === null &&
    // calm: a moment the person asked to see (fewer surprises) doesn't wait for a story in the mailbox
    (!story || h.useExpeditions.getState().stories.length === 0 || showingWaiting()) &&
    !h.modalLayerOpen()
  );
}

/**
 * Home is in view and settled, nothing else is on its way or open, and (moment batch) the calm gap since the last
 * celebration or tiny step has passed (sequence.ts `celebrationQuiet`).
 */
export function calmNow(): boolean {
  return calmBase() && host().celebrationQuiet();
}

const TICK_MS = 250;

/**
 * Run `fn` once it has been calm for `settleMs` (and `extra()` agrees), looking from `afterMs` on, while `active`.
 * Leaving Home or a change of `active` starts over. `gate` names a one-time moment: with fewer surprises (Calm mode)
 * it waits on the Today note until the person asks to see it (features/calm/momentGate.ts).
 * Moment batch: `seq` is its place in the one order of celebrations (sequence.ts): it is listed as waiting while it
 * settles and runs on its turn; `claimMs` holds the stage that long for a line or a toast. Without `seq` it waits
 * for the celebration gap only.
 */
export function useWhenCalm(
  active: boolean,
  fn: () => void,
  {
    afterMs = 0,
    settleMs = 1200,
    extra,
    gate,
    seq,
    claimMs = 0,
    story = true,
  }: { afterMs?: number; settleMs?: number; extra?: () => boolean; gate?: string; seq?: CelebrationId; claimMs?: number; story?: boolean } = {},
): void {
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const extraRef = useRef(extra);
  extraRef.current = extra;
  useEffect(() => {
    if (!active) return;
    const start = Date.now() + afterMs;
    let calmSince = 0;
    const id = window.setInterval(() => {
      const now = Date.now();
      const asked = gate === undefined || canSurprise(gate); // calm: asked every tick, so it's listed while due
      if (now < start || !asked || !calmBase(story) || (extraRef.current && !extraRef.current())) {
        calmSince = 0;
        return;
      }
      const h = host();
      if (seq) h.celebrationWaiting(seq); // moment batch: listed while it settles, so moments due together line up
      calmSince ||= now;
      if (now - calmSince < settleMs) return;
      // moment batch: its turn in the one order (the person's own "Show me" doesn't wait behind others)
      if (seq ? !h.celebrationTurn(seq, { asked: gate !== undefined && showingWaiting() }) : !h.celebrationQuiet()) return;
      window.clearInterval(id);
      fnRef.current();
      if (seq && claimMs > 0) h.claimCelebration(seq, claimMs);
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [active, afterMs, settleMs, gate, seq, claimMs, story]);
}
