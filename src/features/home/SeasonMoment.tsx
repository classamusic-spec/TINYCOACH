/**
 * Season moments on Home (seasons engineer; rules in seasonMoments.ts): a season's arrival — Mallow says it and a
 * gentle toast shows the season's sticker —, a seed for the year (a line, a toast and a sapling by the cottage), the
 * longest night and a full moon (a line each). Each is said once (stores/seasonStore.ts).
 *
 * Never a modal: it waits its turn for a calm moment — after the first-run tour, no cinematic or evolution on the way,
 * no dialog or trip story open, no other line or toast showing, Mallow awake, the app in view — and then says one thing
 * at a time, a few seconds apart. Not in Little Sprouts. Loaded lazily with its lines (SeasonMomentSlot.tsx), which
 * also hand the idle thoughts an in-season line now and then (lines/seasonHook.ts).
 */
import { useEffect } from 'react';
import { toast } from '@/design-system';
import { storyIcon, preloadStoryStickers } from '@/design-system/stickers/storyLazy';
import { UiArt } from '@/design-system/stickers/ui';
import { useStage } from '@/game/scene/stageStore';
import { companionAsleep } from '@/game/rules/care';
import { newYearWeek } from '@/game/rules/calendarMoments';
import { isRealm } from '@/game/world/walkMap';
import { currentSeason, seasonalDay } from '@/game/world/seasons';
import { usePresence } from '@/game/services/presence';
import { littleSproutsActive } from '@/game/services/loopMetrics';
import { sound } from '@/sound/soundEngine';
import { useExpeditions } from '@/stores/expeditionStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSeasons } from '@/stores/seasonStore';
import { useSettings } from '@/stores/settingsStore';
import { useToasts } from '@/design-system/feedback';
import { dateKey, localHour } from '@/utils/time';
import { pickLine } from './petLines';
import { usePetLineStore } from './ThoughtBubble';
import { seasonMomentsDue, type SeasonMomentPlan } from './seasonMoments';
import { ARRIVALS, FULL_MOON_LINE, SEASON_AMBIENT, SOLSTICE_LINE, seedMoment } from './lines/seasons';
import { setSeasonLineProvider } from './lines/seasonHook';
// calm: with fewer surprises each season moment waits on the Today note until it's asked for (features/calm)
import { canSurprise, showingWaiting } from '@/features/calm/momentGate';
// moment batch: one celebration at a time
import { celebrationTurn, claimCelebration } from './moments/sequence';

/** Home settles first (the welcome back's wave and line go first). */
const SETTLE_MS = 3500;
/** Between two moments on the same visit. */
const GAP_MS = 7000;
const CHECK_MS = 700;
/** How long a moment's line stays up. */
const LINE_MS = 5200;
/** How often an idle thought is an in-season one. */
const AMBIENT_SHARE = 0.25;

// Now and then an in-season thought among the idle ones (not in a realm — they keep their own look — nor with seasons
// off on the island, nor in Little Sprouts).
setSeasonLineProvider(() => {
  if (Math.random() > AMBIENT_SHARE) return null;
  if (!useSeasons.getState().island || isRealm(usePet.getState().environment)) return null;
  if (typeof window !== 'undefined' && littleSproutsActive(window.location.pathname)) return null;
  return pickLine(SEASON_AMBIENT[currentSeason()]);
});

/** The logical day the companion hatched, or null. */
function hatchDay(): string | null {
  const p = useProgress.getState();
  const at = p.hatched ? Date.parse(p.evolutionHistory[0]?.at ?? '') : NaN;
  if (!Number.isFinite(at)) return null;
  const s = useSettings.getState();
  return dateKey(new Date(at), s.timeZone, s.dayStartHour);
}

/** What's due right now (and remember the season-years that pass quietly). */
function planNow(): SeasonMomentPlan[] {
  const profile = useProfile.getState();
  if (!profile.onboarded || !profile.tutorialDone || !useProgress.getState().hatched) return [];
  if (littleSproutsActive(window.location.pathname)) return [];
  const settings = useSettings.getState();
  const store = useSeasons.getState();
  const now = new Date();
  const { due, quiet } = seasonMomentsDue({
    today: seasonalDay(now),
    timeZone: settings.timeZone,
    now: now.getTime(),
    hour: localHour(now, settings.timeZone),
    hatchDay: hatchDay(),
    island: store.island,
    seen: store,
  });
  for (const key of quiet) store.markArrival(key);
  return due;
}

/** A calm moment for a line and a toast: nothing else on screen asking for attention, and Mallow awake. */
function calm(): boolean {
  const stage = useStage.getState();
  if (stage.view !== 'home' || stage.cinematic || useProgress.getState().pendingEvolution !== null) return false;
  if (document.visibilityState === 'hidden' || document.querySelector('[aria-modal="true"]') !== null) return false;
  if ((useExpeditions.getState().stories.length > 0 && !showingWaiting()) || useToasts.getState().toasts.length > 0) return false;
  const line = usePetLineStore.getState();
  if (line.text && !line.ambient) return false;
  const settings = useSettings.getState();
  return !companionAsleep(usePet.getState(), settings, localHour(new Date(), settings.timeZone), Date.now());
}

/** Say it (and remember it): the line, a toast where there is one, a little happy hop. */
function show(m: SeasonMomentPlan): void {
  const store = useSeasons.getState();
  const say = usePetLineStore.getState().say;
  const trigger = useStage.getState().trigger;
  if (m.kind === 'arrival') {
    const a = ARRIVALS[m.season];
    store.markArrival(m.key);
    trigger('happy');
    say(a.line, LINE_MS);
    toast({ icon: storyIcon(a.sticker), title: a.title, body: a.body, durationMs: 5200 });
  } else if (m.kind === 'seed') {
    const day = seasonalDay();
    const copy = seedMoment({ newYear: newYearWeek(day), ribbon: m.ribbon });
    if (!store.plantYearTree(m.year, day)) return;
    trigger('happy');
    say(copy.line, LINE_MS);
    toast({ icon: <UiArt name="sprout" />, title: copy.title, body: copy.body, durationMs: 5200 });
  } else if (m.kind === 'solstice') {
    store.markSolstice(m.key);
    trigger('wave');
    say(SOLSTICE_LINE, LINE_MS);
  } else {
    store.markFullMoon(m.lunation);
    say(FULL_MOON_LINE, LINE_MS);
  }
  sound.play('ambient_soft_chime');
}

/** With nothing due, look again now and then (dusk on the longest night, a full moon rising) while Home stays open. */
const REPLAN_MS = 20_000;

export function SeasonMoment() {
  // re-plan at once when the first-run tour ends, the app comes back into view or a new day begins with Home open
  const wake = usePresence((s) => s.wake);
  const tutorialDone = useProfile((s) => s.tutorialDone);
  useEffect(() => {
    const started = Date.now();
    let queue = planNow();
    let planned = started;
    let last = 0;
    if (queue.length) preloadStoryStickers(); // the toast's sticker, ready by the time a calm moment comes
    const id = window.setInterval(() => {
      const now = Date.now();
      if (!queue.length) {
        if (now - planned < REPLAN_MS) return;
        queue = planNow();
        planned = now;
        if (queue.length) preloadStoryStickers();
        return;
      }
      const asked = queue.map((m) => canSurprise(`season:${m.kind}`))[0]; // calm: every one listed, the first asked for
      if (now - started < SETTLE_MS || (last && now - last < GAP_MS) || !asked || !calm()) return;
      // moment batch: one celebration at a time — its turn in the order (moments/sequence.ts)
      if (!celebrationTurn('season', { asked: showingWaiting() })) return;
      // (another tab may have said it already: what's still due, in order)
      const next = planNow().find((m) => m.kind === queue[0]!.kind);
      queue = queue.slice(1);
      if (next) {
        show(next);
        last = now;
        claimCelebration('season', LINE_MS); // (its line and toast hold the stage while they show)
      }
    }, CHECK_MS);
    return () => window.clearInterval(id);
  }, [wake, tutorialDone]);
  return null;
}
