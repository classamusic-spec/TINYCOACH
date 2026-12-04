/**
 * The island's own weather (batch b7, shared contract; the morning track owns the rules). Never real weather and never
 * the person's location: a pure, seeded function of the day and the save's seed, so every device with the same garden
 * sees the same sky, a backup restores it, and a notification can word tomorrow morning ahead of time.
 *
 * Contract (other tracks rely on these names): `islandWeather(day, seed)` → `IslandWeather`; `WeatherKind`;
 * `SPECIAL_WEATHER` (the kinds worth a morning note). The seed is the save's `progress.deckSeed` (the same per-person
 * seed the postcard deck and the finds use, with its own salt); `game/services/islandWeather.ts` `weatherToday()`
 * reads it, the time zone and the "Seasons on the island" setting for you.
 *
 * The schedule (b7 morning), one day at a time, each day drawn on its own from (seed, day), so any day can be worked
 * out alone:
 * - **Clear** most days (about two days in three over a year).
 * - **Mist** on some mornings (more in autumn, fewer in summer): it shows at dawn and lifts by late morning.
 * - **Soft rain** now and then (fewer days in summer), and the day after rain, often, a **rainbow** (by day).
 * - **Snow** in winter: winter's wet days are snow days. With seasons off on the island there is no winter, so no snow.
 * - **Night events**, only on otherwise clear days and only after dark: **shooting stars** about once a month (more
 *   around mid-August and mid-December, when the real showers are), and an **aurora** a few nights a year (most in
 *   winter).
 * Pass `{ timeZone, seasons }` to match the island exactly: the hemisphere comes from the time zone (seasons.ts, no
 * location), and `seasons: false` is the plain island. Without them: the north, seasons on.
 */
import { hemisphereForTimeZone, seasonOfMonth, type Season } from '@/game/world/seasons';
import { addDays, type DateKey } from '@/utils/time';

export type WeatherKind = 'clear' | 'mist' | 'rain' | 'rainbow' | 'snow' | 'shooting-stars' | 'aurora';

export interface IslandWeather {
  day: DateKey;
  kind: WeatherKind;
  /** 0–1: how strong it is (light mist … steady rain). */
  strength: number;
  /** A night event (shooting stars, aurora) shows only after dark; the rest show by day (rain and snow keep falling after dark). */
  night: boolean;
}

/** The kinds rare enough to be news (a morning note may mention them). */
export const SPECIAL_WEATHER: readonly WeatherKind[] = ['rainbow', 'snow', 'shooting-stars', 'aurora'];

/** Every kind, clear first (QA, tests). */
export const WEATHER_KINDS: readonly WeatherKind[] = ['clear', 'mist', 'rain', 'rainbow', 'snow', 'shooting-stars', 'aurora'];

export const isWeatherKind = (v: unknown): v is WeatherKind => typeof v === 'string' && (WEATHER_KINDS as readonly string[]).includes(v);

/** How the island's weather is read: its hemisphere (from the time zone) and whether it wears its seasons. */
export interface WeatherOptions {
  /** The person's IANA time zone (only its hemisphere is used). Default: the north. */
  timeZone?: string | null;
  /** "Seasons on the island" (false: the plain island — no winter, so no snow). Default true. */
  seasons?: boolean;
}

/** A wet day's chance, by season (winter's wet days are snow). `none`: seasons off. */
const WET: Readonly<Record<Season | 'none', number>> = { spring: 0.13, summer: 0.08, autumn: 0.13, winter: 0.33, none: 0.11 };
/** The day after rain, the chance of a rainbow. */
const RAINBOW_AFTER_RAIN = 0.6;
/** A misty morning's chance (on a day that is neither wet nor a rainbow). */
const MIST: Readonly<Record<Season | 'none', number>> = { spring: 0.12, summer: 0.07, autumn: 0.16, winter: 0.1, none: 0.1 };
/** An aurora night's chance (on an otherwise clear day): about four a year, most in winter. */
const AURORA: Readonly<Record<Season | 'none', number>> = { spring: 0.008, summer: 0.004, autumn: 0.012, winter: 0.022, none: 0.011 };
/** Shooting stars on an otherwise clear night: about once a month, and often in the week of the two big showers. */
const STARS = 0.03;
const STARS_SHOWER = 0.35;
/** The showers' peaks (month, day): the Perseids and the Geminids. Two days either side count. */
const SHOWERS: readonly (readonly [number, number])[] = [
  [8, 12],
  [12, 13],
];

/** FNV-1a → mulberry32 (the postcard deck's scheme, with the weather's own salt): one number in [0, 1). */
function draw(seed: string, day: DateKey, what: string): number {
  let h = 2166136261;
  const s = `${seed}:weather:${day}:${what}`;
  for (let i = 0; i < s.length; i += 1) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  let a = h >>> 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** The season the island wears on `day` ('none' with seasons off). */
function seasonOn(day: DateKey, o: WeatherOptions): Season | 'none' {
  if (o.seasons === false) return 'none';
  return seasonOfMonth(Number(day.slice(5, 7)), hemisphereForTimeZone(o.timeZone ?? ''));
}

/** Days from a shower's peak to `day` (the nearest year's), for the shooting stars' best nights. */
function nearShower(day: DateKey): boolean {
  const y = Number(day.slice(0, 4));
  const t = Date.UTC(y, Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)));
  return SHOWERS.some(([m, d]) => Math.abs(t - Date.UTC(y, m - 1, d)) <= 2 * 864e5);
}

/** Wet (rain or snow) on `day`, and its strength. */
function wetOn(day: DateKey, seed: string, season: Season | 'none'): number | null {
  return draw(seed, day, 'wet') < WET[season] ? draw(seed, day, 'wet-k') : null;
}

const round = (v: number) => Math.round(v * 100) / 100;

/**
 * The island's weather on `day` (pure, deterministic): the same day, seed and options always give the same answer.
 * `seed`: the save's seed (`progress.deckSeed`).
 */
export function islandWeather(day: DateKey, seed: string, opts: WeatherOptions = {}): IslandWeather {
  const sd = String(seed ?? '');
  const season = seasonOn(day, opts);
  const wet = wetOn(day, sd, season);
  if (wet !== null) {
    const snow = season === 'winter';
    // soft rain (0.35–0.8), snow a little fuller (0.5–1)
    return { day, kind: snow ? 'snow' : 'rain', strength: round(snow ? 0.5 + 0.5 * wet : 0.35 + 0.45 * wet), night: false };
  }
  // the day after rain (never after snow): often a rainbow
  const before = addDays(day, -1);
  const seasonBefore = seasonOn(before, opts);
  if (seasonBefore !== 'winter' && wetOn(before, sd, seasonBefore) !== null && draw(sd, day, 'rainbow') < RAINBOW_AFTER_RAIN) {
    return { day, kind: 'rainbow', strength: round(0.7 + 0.3 * draw(sd, day, 'rainbow-k')), night: false };
  }
  if (draw(sd, day, 'mist') < MIST[season]) return { day, kind: 'mist', strength: round(0.5 + 0.5 * draw(sd, day, 'mist-k')), night: false };
  // a clear day: now and then a night to stay up for
  if (draw(sd, day, 'aurora') < AURORA[season]) return { day, kind: 'aurora', strength: round(0.7 + 0.3 * draw(sd, day, 'aurora-k')), night: true };
  if (draw(sd, day, 'stars') < (nearShower(day) ? STARS_SHOWER : STARS)) {
    return { day, kind: 'shooting-stars', strength: round(0.5 + 0.5 * draw(sd, day, 'stars-k')), night: true };
  }
  return { day, kind: 'clear', strength: 0, night: false };
}

/** A forced kind for QA and previews (`weather=rain`): its usual strength. */
export function weatherOfKind(day: DateKey, kind: WeatherKind): IslandWeather {
  const strength = kind === 'clear' ? 0 : kind === 'rain' ? 0.6 : 0.85;
  return { day, kind, strength, night: kind === 'shooting-stars' || kind === 'aurora' };
}

const smooth = (x: number, a: number, b: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * How much of the day's weather shows at `hour` (0–1; local hours, 0–24): mist from before dawn until it lifts in
 * the late morning, a rainbow while the sun is up, the night events after dark (`dark`: the sky is dark anyway, as in
 * the moonlit garden), rain and snow all day and night. The world fades it by this; the morning reveal only shows
 * what can be seen now.
 */
export function weatherShowing(w: Pick<IslandWeather, 'kind' | 'strength'>, hour: number, dark?: number): number {
  const h = ((hour % 24) + 24) % 24;
  const night = dark ?? Math.max(smooth(h, 19.5, 21), 1 - smooth(h, 4.6, 6));
  switch (w.kind) {
    case 'clear':
      return 0;
    case 'mist':
      return smooth(h, 3, 4.5) * (1 - smooth(h, 9, 11.5)) * (1 - 0.6 * Math.min(1, dark ?? 0));
    case 'rainbow':
      return smooth(h, 7, 8.5) * (1 - smooth(h, 17, 18.5)) * (1 - Math.min(1, dark ?? 0));
    case 'shooting-stars':
    case 'aurora':
      return night;
    default:
      return 1;
  }
}
