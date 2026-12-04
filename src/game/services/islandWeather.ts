/**
 * Today's island weather, read from the saved garden (b7 morning): `rules/weather.ts` `islandWeather` with this save's
 * seed (`progress.deckSeed`), the person's time zone (only its hemisphere) and the "Seasons on the island" setting. The
 * 3D world dresses the sky by it, the morning reveal tells it, and a morning note can word it ahead of time (the
 * native track: `weatherOn(day)` for any day, `weatherToday()` for now).
 *
 * QA (`__THREE_GAME_TEST_HOOKS__.setState('weather=rain')`, also on production builds like the other world hooks) can
 * force a kind. A QA still is reproducible: once the test hooks have pinned the world (any `setState`), the weather is
 * clear unless `weather=` names one (`weather=auto` follows the schedule again), and the morning reveal stands down
 * unless it is asked for (`__TC_MOMENTS__.morning()`); the hooks' `clear()` lets go. Nothing here is saved.
 */
import { create } from 'zustand';
import { islandWeather, weatherOfKind, type IslandWeather, type WeatherKind } from '@/game/rules/weather';
import { seasonalDay, useSeasonOverride } from '@/game/world/seasons';
import { useProgress } from '@/stores/progressStore';
import { useSeasons } from '@/stores/seasonStore';
import { useSettings } from '@/stores/settingsStore';
import type { DateKey } from '@/utils/time';

/** QA: a forced kind (null: the schedule), and whether the test hooks have pinned the world (then clear by default). */
export const useWeatherOverride = create<{ kind: WeatherKind | null; pinned: boolean }>(() => ({ kind: null, pinned: false }));

/** QA: force a kind (null: back to the schedule, or clear while the world is pinned). */
export function setWeatherOverride(kind: WeatherKind | null): void {
  useWeatherOverride.setState({ kind });
}

/** QA: the test hooks pinned the world (true), or let it go (false: `clear()`). */
export function pinWeather(pinned: boolean): void {
  if (useWeatherOverride.getState().pinned !== pinned) useWeatherOverride.setState({ pinned });
}

/** The island's weather on `day` for this garden (any day: a notification can word tomorrow's). */
export function weatherOn(day: DateKey): IslandWeather {
  const forced = useWeatherOverride.getState();
  if (forced.kind) return weatherOfKind(day, forced.kind);
  if (forced.pinned) return weatherOfKind(day, 'clear');
  const s = useSettings.getState();
  // (a QA season of 'off' is the plain island; a forced season only changes how the island looks, not the schedule)
  const seasons = useSeasons.getState().island && useSeasonOverride.getState().season !== 'off';
  return islandWeather(day, useProgress.getState().deckSeed, { timeZone: s.timeZone, seasons });
}

let memo: { key: string; w: IslandWeather } | null = null;

/** Today's island weather (the QA day when one is forced), worked out once per day and seed. */
export function weatherToday(now: Date = new Date()): IslandWeather {
  const day = seasonalDay(now);
  const f = useWeatherOverride.getState();
  const s = useSettings.getState();
  const key = `${day}|${useProgress.getState().deckSeed}|${s.timeZone}|${useSeasons.getState().island}|${useSeasonOverride.getState().season}|${f.kind}|${f.pinned}`;
  if (memo?.key !== key) memo = { key, w: weatherOn(day) };
  return memo.w;
}
