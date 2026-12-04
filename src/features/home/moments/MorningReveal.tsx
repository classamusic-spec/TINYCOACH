/**
 * The morning reveal (b7 morning): a reason to open the app that isn't a chore. On the first calm open of a day, a
 * short reveal of what changed on the island overnight — the day's weather or sky event, a plant that grew, a visitor,
 * a new find, a story in the mailbox, or a small natural change (rules: morningRules.ts). Something always changed,
 * and it is never guilt.
 *
 * Each reveal is a camera beat that frames it (the sky, scene/skyBeat.ts; or a spot through "Show me on the island",
 * held REVEAL_HOLD_S), one line from Mallow and a small reaction (it looks up at the rain, it sits to watch the stars),
 * then it hands the stage on: it holds the one order of celebrations (sequence.ts, turn `morning`) for exactly its
 * time and the camera's way back, so the energy question (`energy`, next in ORDER) comes after the calm gap.
 * - Calm's low stimulation and reduced motion: a still frame — no camera move, no reaction — just the line (and, in
 *   Calm, the few glints of a small change).
 * - Fewer surprises: it waits behind the Today note ("Show me what changed").
 * - Mallow tucked in: it waits for MorningWake (and for the good-morning line to end).
 * - Away 2+ days: the welcome back comes first and the reveal is set aside for the day (one hello is calmer).
 * - Never on the day the companion hatched (no overnight yet), in the first-run tour, Watch mode, a cinematic, or
 *   Little Sprouts (calm.ts); a trip story in the mailbox
 *   doesn't hold it back (it points at the mailbox; the story opens on its own turn).
 * QA: `window.__TC_MOMENTS__.morning(kind?)` previews it now (nothing saved): HomeMoments.tsx. Once the world's test
 * hooks have pinned a QA still (`__THREE_GAME_TEST_HOOKS__.setState`), it stands down by itself.
 */
import { useEffect, useState } from 'react';
import { findById, findWhere, type FindId } from '@/game/rules/finds';
import { doneDaysByHabit, plantRows, plantStage } from '@/game/rules/rooted';
import { useVisitors } from '@/stores/visitorStore';
import { useFinds } from '@/stores/findsStore';
import { useHabits } from '@/stores/habitStore';
import { useIslands } from '@/stores/islandStore';
import { useMoments } from '@/stores/momentsStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSeasons } from '@/stores/seasonStore';
import { prefersReducedMotion, useSettings } from '@/stores/settingsStore';
import { currentSeason, islandSeason } from '@/game/world/seasons';
import { useWeatherOverride, weatherToday } from '@/game/services/islandWeather';
import { setIslandFocus } from '@/game/scene/islandFocus';
import { endMorningBeat, startMorningBeat } from '@/game/scene/morningBeat';
import { addDays, dateKey, localHour } from '@/utils/time';
import { awake, useWhenCalm } from './calm';
import { host } from './host';
import { islandCovered } from './islandCovered';
import { showingWaiting } from '@/features/calm/momentGate';
import { grownOvernight, morningDue, pickReveal, revealOfKind, type Reveal, type RevealInput, type RevealKind } from './morningRules';
import { visitorsToday } from './VisitorArrivals';
import { hatchDayKey } from './AnniversaryMoment';

/** The camera holds the framing this long (s; the glide there is part of it). (b7 lead: tightened from 3.4: a glance, not a show) */
export const REVEAL_HOLD_S = 2.8;
/** Mallow's line starts as the camera arrives (ms; at once in a still frame), and stays this long (ms). */
const LINE_AFTER_MS = 500;
const LINE_MS = 3800;
/** The whole reveal holds the stage this long (ms): the line, and the camera's way back. */
export const REVEAL_CLAIM_MS = 4600;
const STILL_CLAIM_MS = 3800;
/** Home settles a little before it (ms). */
const SETTLE_MS = 1200;

/** Is a line (not an idle thought) on screen now? The reveal waits for it to end (the good-morning line, say). */
function lineShowing(): boolean {
  const l = host().usePetLineStore.getState();
  return !!l.text && !l.ambient;
}

/** Everything the rules need, read now from the saved garden. */
export function revealInput(now = new Date()): RevealInput {
  const h = host();
  const settings = useSettings.getState();
  const day = h.todayKey(now);
  const hour = h.useStage.getState().renderedHour ?? localHour(now, settings.timeZone);
  const env = h.usePet.getState().environment;
  const dark = env === 'env-moonlight' ? 1 : env === 'env-starbloom' ? 0.7 : undefined;
  const habits = useHabits.getState();
  const islands = useIslands.getState();
  const rows = plantRows(habits.habits, habits.completions, islands.plants, islands.young);
  const grown = grownOvernight(rows.map((r) => ({ habitId: r.habitId, name: r.name, species: r.species, place: r.place, rooted: r.rooted })), doneDaysByHabit(habits.completions), day, plantStage);
  // today's visitors who were greeted before (a first arrival keeps its own hello)
  const greeted = useVisitors.getState().greeted;
  const visitors = visitorsToday().filter((id) => greeted.includes(id));
  // a find that came home since yesterday, already shown on its card
  const finds = useFinds.getState();
  const recent = [...finds.found].reverse().find((f) => f.dateKey >= addDays(day, -1) && !finds.unseen.includes(f.id));
  const def = recent ? findById(recent.id) : undefined;
  const realm = env === 'env-blossom' || env === 'env-starbloom' || env === 'env-prism';
  const find = recent && def ? { id: recent.id, name: def.name, where: findWhere(recent.id as FindId, !realm).where } : null;
  return {
    day,
    hour,
    dark,
    weather: weatherToday(now),
    season: islandSeason(currentSeason(now), useSeasons.getState().island),
    grown,
    visitors,
    find,
    story: h.useExpeditions.getState().stories.length > 0,
  };
}

/** Did the welcome back come today (its turn on this visit, or a gift or fresh start answered today)? */
function welcomedToday(today: string): boolean {
  const h = host();
  const at = h.lastTurn('welcome');
  const s = useSettings.getState();
  if (at > 0 && dateKey(new Date(at), s.timeZone, s.dayStartHour) === today) return true;
  const p = useProfile.getState();
  return p.welcomedOn === today || p.freshStartOn === today;
}

/**
 * Due now? 'skip' sets the day aside (a return day). (A QA still is reproducible: once the world's test hooks have
 * pinned it, the reveal stands down unless it is asked for: `__TC_MOMENTS__.morning()`.)
 */
function dueNow(): 'due' | 'skip' | 'no' {
  const h = host();
  if (h.littleSproutsActive(window.location.pathname) || useWeatherOverride.getState().pinned) return 'no';
  const today = h.todayKey();
  const p = useProfile.getState();
  return morningDue({
    today,
    morningOn: useMoments.getState().morningOn,
    onboarded: p.onboarded,
    tutorialDone: p.tutorialDone,
    hatched: useProgress.getState().hatched,
    lastActiveDay: p.lastActiveDay,
    welcomed: welcomedToday(today),
    hatchDay: hatchDayKey(),
  });
}

/**
 * Play a reveal: the camera beat (none in a still frame), the reaction, the small change, Mallow's line. Returns how
 * long it holds the stage (ms).
 */
export function playReveal(r: Reveal): number {
  const h = host();
  const s = useSettings.getState();
  const still = prefersReducedMotion(s.motion) || !!s.calm?.lowStim;
  const reduced = prefersReducedMotion(s.motion);
  const world = h.useStage.getState().ready;
  const ms = REVEAL_HOLD_S * 1000;
  if (world && !still && r.beat && 'focus' in r.beat) setIslandFocus({ ...r.beat.focus, hold: REVEAL_HOLD_S });
  if (world) {
    startMorningBeat({
      sky: !still && !!r.beat && 'sky' in r.beat,
      lawn: !still && !!r.beat && 'lawn' in r.beat,
      react: still ? null : r.react,
      detail: reduced ? null : r.detail,
      day: h.todayKey(),
      ms,
    });
  }
  const say = () => h.usePetLineStore.getState().say(r.line, LINE_MS);
  if (still || !world) say();
  else window.setTimeout(say, LINE_AFTER_MS);
  return still || !world ? STILL_CLAIM_MS : REVEAL_CLAIM_MS;
}

/** QA: preview a reveal now (optionally of one kind), changing nothing saved; it still holds the stage. */
export function previewReveal(kind?: string): Reveal | null {
  const input = revealInput();
  const r = kind ? revealOfKind(kind as RevealKind, input) : pickReveal(input);
  if (!r) return null;
  host().claimCelebration('morning', playReveal(r));
  return r;
}

export function MorningReveal() {
  const h = host();
  const wake = h.usePresence((s) => s.wake);
  const tutorialDone = useProfile((s) => s.tutorialDone);
  const [active, setActive] = useState(false);
  const [claim, setClaim] = useState(REVEAL_CLAIM_MS);

  // Due on this visit? Looked at again when the app comes back into view or a new day begins with Home open.
  useEffect(() => {
    const d = dueNow();
    if (d === 'skip') useMoments.getState().markMorning(h.todayKey());
    setActive(d === 'due');
    // (the claim the reveal will need: a still frame is shorter)
    const s = useSettings.getState();
    setClaim(prefersReducedMotion(s.motion) || s.calm?.lowStim ? STILL_CLAIM_MS : REVEAL_CLAIM_MS);
  }, [wake, tutorialDone, h]);

  useWhenCalm(
    active,
    () => {
      setActive(false);
      // (b7 fix-layout: the day's reveal is used once it has been seen: not when it played behind the open Today sheet)
      if (!islandCovered()) useMoments.getState().markMorning(h.todayKey());
      playReveal(pickReveal(revealInput()));
    },
    {
      settleMs: SETTLE_MS,
      gate: 'morning',
      seq: 'morning',
      claimMs: claim,
      story: false,
      // Still due (another tab may have shown it; the welcome back may have come first while it waited: then the day
      // is set aside), Mallow awake (a tucked-in Mallow waits for MorningWake), and no line of its own still showing.
      extra: () => {
        const d = dueNow();
        if (d !== 'due') {
          if (d === 'skip') useMoments.getState().markMorning(h.todayKey());
          setActive(false);
          return false;
        }
        if (!awake()) return false;
        // (b7 fix-layout: asked for with "Show me what changed" from the open Today sheet: the sheet rests first
        // (CalmNotes), and the reveal waits for it, keeping its place)
        if (showingWaiting() && islandCovered()) {
          h.celebrationWaiting('morning');
          return false;
        }
        // (a line still showing: it keeps its place in the order meanwhile, so the energy question never goes first)
        if (lineShowing()) {
          h.celebrationWaiting('morning');
          return false;
        }
        return true;
      },
    },
  );

  // Leaving Home mid-reveal ends the beat (the camera glides home; the focus request lets go by itself).
  useEffect(() => () => endMorningBeat(), []);
  return null;
}
