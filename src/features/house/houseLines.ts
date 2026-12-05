/**
 * b10 (Mallow's house): when Mallow speaks about its house (lines/house.ts), on Home. A lazy chunk: HouseLines
 * (HouseSlot.tsx) fetches it on the first knock or the first time Mallow goes in, and hands it the first-load helpers it
 * needs (`HouseHost`: the line store, whether Mallow sleeps, whether Home is calm…), so this chunk imports none of them
 * (importing them here regrouped the first load's shared chunks: +0.5 KB, measured). Listeners never hold rules: which
 * line comes from features/house/rules.ts.
 *
 * - **A knock** (`answerKnock`): the cue's Knock button or a tap on the cottage. A reply to the person, so it always comes:
 *   a moment after the knock (the world's answer at the door comes first), after a reply that is still showing (it waits
 *   its turn, never over it, for up to a reply's time). Asleep, it is a mumble that shows while it sleeps.
 * - **A visit** (`onInside`): going in for a rainy (or snowy) visit brings one quiet line, and coming out again another
 *   (not after a knock: the knock's answer was its line). Going in to sleep and waking have their own moments (the
 *   tuck-in, the morning), so they bring none. These are extras: never with Calm mode's fewer surprises, never over
 *   another line, and only when Home is calm (the host's `quiet`: nothing celebrating on screen, the moments' calm gap
 *   passed); otherwise the line is let go, never saved for later. Low stimulation may skip them like an idle thought.
 */
import { houseLine, knockLine, type HouseLineKind } from '@/features/home/lines/house';
import { knockAnswer } from './rules';

/** Mallow's line store, as much of it as this needs (ThoughtBubble.tsx `usePetLineStore`). */
export interface HouseLineStore {
  getState: () => { text: string | null; ambient: boolean; say: (text: string, ms?: number, ambient?: boolean, sleepTalk?: boolean) => void };
}

/** The first-load helpers HouseLines hands over (HouseSlot.tsx `houseHost`). */
export interface HouseHost {
  lines: HouseLineStore;
  /** Mallow sleeps right now (tucked in, or its bedtime nap: rules/care.ts `companionAsleep`), as the app sees it. */
  asleep: () => boolean;
  /** Home is calm enough for an extra line: in view, nothing on top, nothing said, the moments' calm gap passed. */
  quiet: () => boolean;
  /** Calm mode's fewer surprises: no extra line going in or out. */
  fewerSurprises: () => boolean;
  /** The island's weather for this visit, when known (rain or snow bring the going-in line); null: not known. */
  visitWeather: () => 'rain' | 'snow' | null;
}

/** A knock's line comes this long after it (ms): the door's answer first. */
export const KNOCK_LINE_MS = 450;
/** How long a house line shows (ms), like a touch reply. */
export const HOUSE_LINE_MS = 3600;
/** A knock's answer waits up to this many tries, 250 ms apart, for a reply that is showing; then it is said anyway. */
const WAIT_TRIES = 18;

/** This stay inside: whether it began asleep, and whether someone knocked during it. */
let stay: { asleep: boolean; knocked: boolean } | null = null;
const timers = new Set<number>();

function later(fn: () => void, ms: number): void {
  const t = window.setTimeout(() => {
    timers.delete(t);
    fn();
  }, ms);
  timers.add(t);
}

/** Say a reply once no other reply is showing (or after waiting a reply's time). Asleep: shown while it sleeps. */
function sayWhenFree(h: HouseHost, text: string, sleepTalk: boolean, tries = 0): void {
  const line = h.lines.getState();
  if (line.text && !line.ambient && tries < WAIT_TRIES) return later(() => sayWhenFree(h, text, sleepTalk, tries + 1), 250);
  line.say(text, HOUSE_LINE_MS, false, sleepTalk);
}

/** A knock (the cue's button or the cottage): Mallow's answer, by where it is. */
export function answerKnock(h: HouseHost, inside: boolean): void {
  const asleep = h.asleep();
  if (stay && inside) stay.knocked = true;
  const text = knockLine(knockAnswer(inside, asleep));
  later(() => sayWhenFree(h, text, asleep), KNOCK_LINE_MS);
}

/** One of a visit's extra lines, if Calm mode allows it and Home is calm; otherwise let go. */
function sayExtra(h: HouseHost, kind: HouseLineKind): boolean {
  if (h.fewerSurprises() || !h.quiet()) return false;
  h.lines.getState().say(houseLine(kind), HOUSE_LINE_MS, true);
  return true;
}

/** Mallow went in (true) or came out (false), as the world published it (`useStage.inside`). True: a line was said. */
export function onInside(h: HouseHost, inside: boolean): boolean {
  if (inside) {
    const asleep = h.asleep();
    stay = { asleep, knocked: false };
    if (asleep) return false;
    const weather = h.visitWeather();
    return weather === 'rain' ? sayExtra(h, 'goInRain') : weather === 'snow' ? sayExtra(h, 'goInSnow') : false;
  }
  const was = stay;
  stay = null;
  if (!was || was.asleep || was.knocked || h.asleep()) return false;
  return sayExtra(h, 'comeOut');
}

/** Tests: forget the stay and any line still to come. */
export function resetHouseLines(): void {
  stay = null;
  for (const t of timers) window.clearTimeout(t);
  timers.clear();
}
