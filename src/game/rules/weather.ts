/**
 * The island's own weather (batch b7, shared contract; the morning track owns the rules). Never real weather and never
 * the person's location: a pure, seeded function of the day and the save's seed, so every device with the same garden
 * sees the same sky, a backup restores it, and a notification can word tomorrow morning ahead of time.
 *
 * Contract (other tracks rely on these names): `islandWeather(day, seed)` → `IslandWeather`; `WeatherKind`;
 * `SPECIAL_WEATHER` (the kinds worth a morning note). The placeholder below is always clear until the morning track
 * replaces it with the real schedule.
 */
import type { DateKey } from '@/utils/time';

export type WeatherKind = 'clear' | 'mist' | 'rain' | 'rainbow' | 'snow' | 'shooting-stars' | 'aurora';

export interface IslandWeather {
  day: DateKey;
  kind: WeatherKind;
  /** 0–1: how strong it is (light mist … steady rain). */
  strength: number;
  /** A night event (shooting stars, aurora) shows only after dark; the rest show by day. */
  night: boolean;
}

/** The kinds rare enough to be news (a morning note may mention them). */
export const SPECIAL_WEATHER: readonly WeatherKind[] = ['rainbow', 'snow', 'shooting-stars', 'aurora'];

export function islandWeather(day: DateKey, _seed: string): IslandWeather {
  return { day, kind: 'clear', strength: 0, night: false };
}
