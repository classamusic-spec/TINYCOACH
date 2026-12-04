/**
 * The morning reveal's rules (b7 morning), pure: what changed on the island overnight, which one to show, and how.
 * Something always changed, and it is never guilt. In priority order:
 * 1. today's weather or sky event (only what can be seen now: mist lifts by late morning, a rainbow shows by day, the
 *    night events after dark);
 * 2. a habit's young plant that grew with yesterday's step (new leaves, a bud: rooting and blooming keep their own
 *    cards);
 * 3. a visitor on the island today who has been here before (a first arrival keeps its own greeting);
 * 4. a find that came home since yesterday (its card already shown);
 * 5. a story waiting in the mailbox: the reveal points at it and never opens it (the story opens on its own turn);
 * 6. otherwise a small natural change: the stars or the fireflies after dark, frost on a winter lawn, dew in the
 *    morning, a new flower opening.
 * Each comes with a camera beat that frames it (the sky, or a spot through "Show me on the island"), one line from
 * Mallow, and a small reaction (it looks up at rain, it sits to watch the stars). The line is picked by the day, so the
 * same morning says the same thing.
 *
 * And whether it is due: the first calm open of a day, once a day (`morningOn`), never on a day the welcome back came
 * first (away 2+ days: its wave and line are the hello; the reveal is skipped, which is calmer), never before the
 * first-run tour is done or before the companion has hatched, and not on the day it hatched (no overnight yet).
 */
import { weatherShowing, type IslandWeather, type WeatherKind } from '@/game/rules/weather';
import type { PlantSpecies, PlantStage } from '@/game/rules/rooted';
import type { VisitorId } from '@/game/rules/visitors';
import type { Season } from '@/game/world/seasons';
import type { MorningDetail, MorningReact } from '@/game/scene/morningBeat';
import type { DateKey } from '@/utils/time';
import { diffDays } from '@/utils/time';
import { VISITOR_AGAIN } from '../lines/moments';
import { findLine, MORNING_MAILBOX, MORNING_SMALL, MORNING_WEATHER, plantGrewLine } from '../lines/morning';

export type RevealKind = 'weather' | 'plant' | 'visitor' | 'find' | 'mailbox' | 'night' | 'frost' | 'dew' | 'flower';

/** In the order they are tried. */
export const REVEAL_ORDER: readonly RevealKind[] = ['weather', 'plant', 'visitor', 'find', 'mailbox', 'night', 'frost', 'dew', 'flower'];

/** A weather kind must show at least this much now to be the news (a mist that has nearly lifted isn't). */
export const WEATHER_NEWS = 0.35;
/** Dew is a morning thing (local hour). */
export const DEW_UNTIL = 11;

export interface GrownPlant {
  habitId: string;
  title: string;
  species: PlantSpecies;
  /** The stage it reached with yesterday's step. */
  stage: PlantStage;
}

export interface RevealInput {
  day: DateKey;
  /** The local hour now (0–24). */
  hour: number;
  /** How dark the sky is anyway (0–1: the moonlit garden is always dark), or undefined to go by the hour. */
  dark?: number;
  weather: IslandWeather;
  /** The season the island wears (null: seasons off). */
  season: Season | null;
  grown: readonly GrownPlant[];
  /** Today's visitors who have been here before (first arrivals keep their own greeting). */
  visitors: readonly VisitorId[];
  /** A find that came home since yesterday, with its words. */
  find: { id: string; name: string; where: string } | null;
  /** A story waits in the mailbox. */
  story: boolean;
}

export type RevealBeat = { sky: true } | { lawn: true } | { focus: { kind: 'plant' | 'find' | 'spot'; id: string } } | null;

export interface Reveal {
  kind: RevealKind;
  /** The weather kind, when that is the news. */
  weather?: Exclude<WeatherKind, 'clear'>;
  line: string;
  beat: RevealBeat;
  react: MorningReact;
  detail: MorningDetail | null;
}

/** A day's pick from a pool (the same morning says the same thing; neighbouring days differ). */
export function dayPick<T>(pool: readonly T[], day: DateKey, salt = ''): T {
  let h = 2166136261;
  const s = `${day}:${salt}`;
  for (let i = 0; i < s.length; i += 1) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return pool[(h >>> 0) % pool.length]!;
}

/** Is it dark now (after dusk, before dawn, or a place where it is always night)? */
export function isDark(hour: number, dark?: number): boolean {
  if (dark !== undefined && dark >= 0.5) return true;
  const h = ((hour % 24) + 24) % 24;
  return h >= 20.5 || h < 5.5;
}

/** What to reveal this morning (always something). */
export function pickReveal(i: RevealInput): Reveal {
  const w = i.weather;
  if (w.kind !== 'clear' && weatherShowing(w, i.hour, i.dark) >= WEATHER_NEWS) {
    const kind = w.kind;
    const react: MorningReact = kind === 'shooting-stars' || kind === 'aurora' ? 'stargaze' : kind === 'rain' || kind === 'rainbow' || kind === 'snow' ? 'look-up' : null;
    return { kind: 'weather', weather: kind, line: dayPick(MORNING_WEATHER[kind], i.day, kind), beat: { sky: true }, react, detail: null };
  }
  const grown = i.grown[0];
  if (grown) return { kind: 'plant', line: plantGrewLine(grown.title, grown.species, grown.stage), beat: { focus: { kind: 'plant', id: grown.habitId } }, react: null, detail: null };
  const visitor = i.visitors[0];
  if (visitor) return { kind: 'visitor', line: dayPick(VISITOR_AGAIN[visitor], i.day, visitor), beat: { focus: { kind: 'spot', id: `visitor:${visitor}` } }, react: null, detail: null };
  if (i.find) return { kind: 'find', line: findLine(i.find.name, i.find.where), beat: { focus: { kind: 'find', id: i.find.id } }, react: null, detail: null };
  if (i.story) return { kind: 'mailbox', line: dayPick(MORNING_MAILBOX, i.day, 'mailbox'), beat: { focus: { kind: 'spot', id: 'mailbox' } }, react: null, detail: null };
  if (isDark(i.hour, i.dark)) {
    const line = dayPick(MORNING_SMALL.night, i.day, 'night');
    return { kind: 'night', line, beat: line.includes('pond') ? { focus: { kind: 'spot', id: 'pond' } } : { sky: true }, react: line.includes('pond') ? null : 'stargaze', detail: null };
  }
  if (i.season === 'winter') return { kind: 'frost', line: dayPick(MORNING_SMALL.frost, i.day, 'frost'), beat: { lawn: true }, react: null, detail: 'dew' };
  if (i.hour < DEW_UNTIL) return { kind: 'dew', line: dayPick(MORNING_SMALL.dew, i.day, 'dew'), beat: { lawn: true }, react: null, detail: 'dew' };
  return { kind: 'flower', line: dayPick(MORNING_SMALL.flower, i.day, 'flower'), beat: { focus: { kind: 'spot', id: 'flower' } }, react: null, detail: 'flower' };
}

/** The reveal forced to one kind (QA previews: `__TC_MOMENTS__.morning('frost')`), when it can be shown. */
export function revealOfKind(kind: RevealKind, i: RevealInput): Reveal | null {
  const base: RevealInput = { ...i, grown: [], visitors: [], find: null, story: false, weather: { ...i.weather, kind: 'clear', strength: 0, night: false } };
  switch (kind) {
    case 'weather': {
      // (at an hour it shows: mist in the morning, a rainbow by day, the night events after dark)
      const k = i.weather.kind;
      if (k === 'clear') return null;
      const hour = i.weather.night ? 23 : k === 'mist' ? 8 : k === 'rainbow' ? 12 : i.hour;
      return pickReveal({ ...base, weather: i.weather, hour, dark: i.weather.night ? 1 : k === 'mist' || k === 'rainbow' ? 0 : i.dark });
    }
    case 'plant':
      return i.grown.length ? pickReveal({ ...base, grown: i.grown }) : null;
    case 'visitor':
      return i.visitors.length ? pickReveal({ ...base, visitors: i.visitors }) : null;
    case 'find':
      return i.find ? pickReveal({ ...base, find: i.find }) : null;
    case 'mailbox':
      return pickReveal({ ...base, story: true });
    case 'night':
      return pickReveal({ ...base, hour: 23, dark: 1 });
    case 'frost':
      return pickReveal({ ...base, hour: 9, dark: 0, season: 'winter' });
    case 'dew':
      return pickReveal({ ...base, hour: 8, dark: 0, season: i.season === 'winter' ? null : i.season });
    case 'flower':
      return pickReveal({ ...base, hour: 15, dark: 0, season: i.season === 'winter' ? null : i.season });
  }
}

/** The plants that grew with yesterday's step: young plants on the island whose stage went up with yesterday's check. */
export function grownOvernight(
  plants: readonly { habitId: string; name: string; species: PlantSpecies; place: string; rooted: boolean }[],
  doneDays: ReadonlyMap<string, readonly string[]>,
  today: DateKey,
  stageOf: (days: number) => PlantStage,
): GrownPlant[] {
  const out: GrownPlant[] = [];
  for (const p of plants) {
    if (p.place !== 'island' || p.rooted) continue;
    const days = doneDays.get(p.habitId) ?? [];
    let before = 0;
    let upTo = 0;
    for (const d of days) {
      const ago = diffDays(today, d);
      if (ago >= 1) upTo += 1;
      if (ago >= 2) before += 1;
    }
    const now = stageOf(upTo);
    if ((now === 'leafy' || now === 'bud') && now !== stageOf(before)) out.push({ habitId: p.habitId, title: p.name, species: p.species, stage: now });
  }
  return out;
}

export interface DueInput {
  today: DateKey;
  /** The day the reveal last showed (or was set aside), or null. */
  morningOn: DateKey | null;
  onboarded: boolean;
  tutorialDone: boolean;
  hatched: boolean;
  /** `profile.lastActiveDay` now (a return of 2+ days keeps it on the day before until its welcome is answered). */
  lastActiveDay: DateKey | null;
  /** The welcome back had its turn on this visit (sequence.ts), or a gift or fresh start was answered today. */
  welcomed: boolean;
  /** The day the companion hatched (day one has no overnight: the reveal starts on day two), or null. */
  hatchDay?: DateKey | null;
}

/** Is the morning reveal due, and if not, should today be set aside (a return day: the welcome said hello)? */
export function morningDue(i: DueInput): 'due' | 'skip' | 'no' {
  if (!i.onboarded || !i.tutorialDone || !i.hatched || i.hatchDay === i.today) return 'no';
  if (i.morningOn === i.today) return 'no';
  const away = i.lastActiveDay !== null && i.lastActiveDay < i.today && diffDays(i.today, i.lastActiveDay) >= 2;
  return i.welcomed || away ? 'skip' : 'due';
}
