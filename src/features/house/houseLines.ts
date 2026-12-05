/**
 * b10 (Mallow's house): when Mallow speaks about its house (lines/house.ts), on Home. A lazy chunk: HouseLines
 * (HouseSlot.tsx) fetches it on the first knock or the first time Mallow goes in. Listeners never hold rules: which line
 * comes from features/house/rules.ts.
 *
 * - **A knock** (`answerKnock`): the cue's Knock button or a tap on the cottage. A reply to the person, so it always comes:
 *   a moment after the knock (the world's answer at the door comes first), after a reply that is still showing (it waits
 *   its turn, never over it, for up to a reply's time). Asleep, it is a mumble that shows while it sleeps.
 * - **A visit** (`onInside`): going in while it rains or snows on the island brings one quiet line, and coming out again
 *   another (not after a knock: the knock's answer was its line). Going in to sleep and waking have their own moments
 *   (the tuck-in, the morning), so they bring none. These are extras: never with Calm mode's fewer surprises, never over
 *   another line, and only when Home is calm (nothing celebrating on screen, the moments' calm gap passed:
 *   moments/sequence.ts `celebrationQuiet`); otherwise the line is let go, never saved for later. Low stimulation may
 *   skip it like an idle thought.
 */
import { modalLayerOpen } from '@/design-system/layers';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { houseLine, knockLine, type HouseLineKind } from '@/features/home/lines/house';
import { celebrationQuiet } from '@/features/home/moments/sequence';
import { timelapseOpen } from '@/features/marks/timelapseStore';
import { isWatching } from '@/features/watch/watchStore';
import { companionAsleep } from '@/game/rules/care';
import { useStage } from '@/game/scene/stageStore';
import { weatherToday } from '@/game/services/islandWeather';
import { usePet } from '@/stores/petStore';
import { useSettings } from '@/stores/settingsStore';
import { localHour } from '@/utils/time';
import { knockAnswer } from './rules';

/** A knock's line comes this long after it (ms): the door's answer first. */
export const KNOCK_LINE_MS = 450;
/** How long a house line shows (ms), like a touch reply. */
export const HOUSE_LINE_MS = 3600;
/** A knock's answer waits up to this many tries, 250 ms apart, for a reply that is showing; then it is said anyway. */
const WAIT_TRIES = 18;

/** This stay inside: whether it began asleep, and whether someone knocked during it. */
let stay: { asleep: boolean; knocked: boolean } | null = null;
const timers = new Set<number>();

/** Mallow sleeps right now (tucked in, or its bedtime nap), as the app sees it. */
export function asleepNow(now = Date.now()): boolean {
  const s = useSettings.getState();
  return companionAsleep(usePet.getState(), s, localHour(new Date(now), s.timeZone), now);
}

function later(fn: () => void, ms: number): void {
  const t = window.setTimeout(() => {
    timers.delete(t);
    fn();
  }, ms);
  timers.add(t);
}

/** Say a reply once no other reply is showing (or after waiting a reply's time). Asleep: shown while it sleeps. */
function sayWhenFree(text: string, sleepTalk: boolean, tries = 0): void {
  const line = usePetLineStore.getState();
  if (line.text && !line.ambient && tries < WAIT_TRIES) return later(() => sayWhenFree(text, sleepTalk, tries + 1), 250);
  line.say(text, HOUSE_LINE_MS, false, sleepTalk);
}

/** A knock (the cue's button or the cottage): Mallow's answer, by where it is. */
export function answerKnock(inside: boolean): void {
  const asleep = asleepNow();
  if (stay && inside) stay.knocked = true;
  const text = knockLine(knockAnswer(inside, asleep));
  later(() => sayWhenFree(text, asleep), KNOCK_LINE_MS);
}

/** Home is calm enough for an extra line: in view, nothing on top, nothing said, the moments' gap passed. */
export function quietForExtra(): boolean {
  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return false;
  const st = useStage.getState();
  if (st.view !== 'home' || st.cinematic || st.stepping) return false;
  if (modalLayerOpen() || isWatching() || timelapseOpen()) return false;
  if (usePetLineStore.getState().text) return false;
  return celebrationQuiet();
}

/** One of a visit's extra lines, if Calm mode allows it and Home is calm; otherwise let go. */
function sayExtra(kind: HouseLineKind): boolean {
  if (useSettings.getState().calm?.fewerSurprises) return false;
  if (!quietForExtra()) return false;
  usePetLineStore.getState().say(houseLine(kind), HOUSE_LINE_MS, true);
  return true;
}

/** Mallow went in (true) or came out (false), as the world published it (`useStage.inside`). */
export function onInside(inside: boolean): boolean {
  if (inside) {
    const asleep = asleepNow();
    stay = { asleep, knocked: false };
    if (asleep) return false;
    const kind = weatherToday().kind;
    return kind === 'rain' ? sayExtra('goInRain') : kind === 'snow' ? sayExtra('goInSnow') : false;
  }
  const was = stay;
  stay = null;
  if (!was || was.asleep || was.knocked || asleepNow()) return false;
  return sayExtra('comeOut');
}

/** Tests: forget the stay and any line still to come. */
export function resetHouseLines(): void {
  stay = null;
  for (const t of timers) window.clearTimeout(t);
  timers.clear();
}
