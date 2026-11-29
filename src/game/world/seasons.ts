/**
 * Seasons — winter comes back to the island every year.
 *
 * The hemisphere is guessed from the IANA time zone (no location access): zones south of the equator get
 * winter from Jun 1 to Aug 31, everyone else from Dec 1 to the end of February. The day is the user's
 * logical local day (time zone + day-start hour), same as everywhere else in the app.
 *
 * Pure and three.js-free on purpose: the garden catalog (eager bundle) reads it to put winter cosmetics on
 * the shelf, and the world reads it to dress the island.
 */
import { create } from 'zustand';
import { useSettings } from '@/stores/settingsStore';
import { dateKey, type DateKey } from '@/utils/time';

export type Season = 'winter' | 'none';
export type Hemisphere = 'north' | 'south';

/** Whole zone families south of the equator. */
const SOUTH_PREFIXES = ['Australia/', 'Antarctica/', 'America/Argentina/', 'Brazil/', 'Chile/'];

/** Individual southern zones (canonical names plus the common legacy aliases). */
const SOUTH_ZONES = new Set([
  // Oceania & Pacific
  'Pacific/Auckland', 'Pacific/Chatham', 'NZ', 'NZ-CHAT', 'Pacific/Fiji', 'Pacific/Tongatapu', 'Pacific/Noumea',
  'Pacific/Efate', 'Pacific/Apia', 'Pacific/Tahiti', 'Pacific/Marquesas', 'Pacific/Gambier', 'Pacific/Pitcairn',
  'Pacific/Rarotonga', 'Pacific/Niue', 'Pacific/Pago_Pago', 'Pacific/Port_Moresby', 'Pacific/Bougainville',
  'Pacific/Guadalcanal', 'Pacific/Norfolk', 'Pacific/Wallis', 'Pacific/Funafuti', 'Pacific/Fakaofo', 'Pacific/Nauru',
  'Pacific/Easter',
  // South America
  'America/Santiago', 'America/Punta_Arenas', 'America/Buenos_Aires', 'America/Cordoba', 'America/Catamarca',
  'America/Jujuy', 'America/Mendoza', 'America/Rosario', 'America/Sao_Paulo', 'America/Bahia', 'America/Fortaleza',
  'America/Recife', 'America/Maceio', 'America/Araguaina', 'America/Belem', 'America/Santarem', 'America/Cuiaba',
  'America/Campo_Grande', 'America/Porto_Velho', 'America/Rio_Branco', 'America/Manaus', 'America/Eirunepe',
  'America/Noronha', 'America/Montevideo', 'America/Asuncion', 'America/La_Paz', 'America/Lima', 'America/Guayaquil',
  'Atlantic/Stanley', 'Atlantic/South_Georgia', 'Atlantic/St_Helena',
  // Africa & Indian Ocean
  'Africa/Johannesburg', 'Africa/Maputo', 'Africa/Harare', 'Africa/Lusaka', 'Africa/Windhoek', 'Africa/Gaborone',
  'Africa/Maseru', 'Africa/Mbabane', 'Africa/Blantyre', 'Africa/Lubumbashi', 'Africa/Luanda', 'Africa/Dar_es_Salaam',
  'Africa/Kinshasa', 'Africa/Bujumbura', 'Africa/Kigali', 'Indian/Antananarivo', 'Indian/Mauritius', 'Indian/Reunion',
  'Indian/Mayotte', 'Indian/Comoro', 'Indian/Mahe', 'Indian/Chagos', 'Indian/Cocos', 'Indian/Christmas', 'Indian/Kerguelen',
  // Maritime Southeast Asia south of the equator
  'Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura', 'Asia/Dili',
]);

export function hemisphereForTimeZone(timeZone: string): Hemisphere {
  if (SOUTH_ZONES.has(timeZone)) return 'south';
  return SOUTH_PREFIXES.some((p) => timeZone.startsWith(p)) ? 'south' : 'north';
}

/** Northern winter: Dec 1 – end of February. Southern winter: Jun 1 – Aug 31. */
export function seasonFor(day: DateKey, timeZone: string): Season {
  const month = Number(day.slice(5, 7));
  const winter = hemisphereForTimeZone(timeZone) === 'south' ? month >= 6 && month <= 8 : month === 12 || month <= 2;
  return winter ? 'winter' : 'none';
}

/** QA override (`__THREE_GAME_TEST_HOOKS__.setState('season=winter')`); null = follow the calendar. */
export const useSeasonOverride = create<{ season: Season | null }>(() => ({ season: null }));

export function setSeasonOverride(season: Season | null): void {
  useSeasonOverride.setState({ season });
}

/** The season right now, for this user's time zone and day start. */
export function currentSeason(now: Date = new Date()): Season {
  const forced = useSeasonOverride.getState().season;
  if (forced) return forced;
  const s = useSettings.getState();
  return seasonFor(dateKey(now, s.timeZone, s.dayStartHour), s.timeZone);
}

/** React: the current season (re-renders when the time zone, day start or QA override changes). */
export function useSeason(): Season {
  const timeZone = useSettings((s) => s.timeZone);
  const dayStartHour = useSettings((s) => s.dayStartHour);
  const forced = useSeasonOverride((s) => s.season);
  return forced ?? seasonFor(dateKey(new Date(), timeZone, dayStartHour), timeZone);
}
