/**
 * Seasons — the island follows the real year: spring, summer, autumn and winter.
 *
 * North: spring Mar–May, summer Jun–Aug, autumn Sep–Nov, winter Dec–Feb. South: six months on (winter Jun–Aug).
 * The hemisphere is guessed from the IANA time zone (no location access). The day is the user's logical local day
 * (time zone + day-start hour), same as everywhere else in the app.
 *
 * Pure and three.js-free on purpose: the garden catalog reads it to put seasonal hats on the shelf, Home's season
 * moments read it, and the world reads it to dress the island. Whether the island wears its season at all is the
 * "Seasons on the island" setting (stores/seasonStore.ts); the shop's seasonal shelf always follows the calendar.
 */
import { create } from 'zustand';
import { useSettings } from '@/stores/settingsStore';
import { dateKey, type DateKey } from '@/utils/time';

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type Hemisphere = 'north' | 'south';

/** In calendar order from March (north). */
export const SEASONS: readonly Season[] = ['spring', 'summer', 'autumn', 'winter'];

export function isSeason(v: unknown): v is Season {
  return typeof v === 'string' && (SEASONS as readonly string[]).includes(v);
}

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

/** The season of a calendar month (1–12) in a hemisphere; the south is six months on from the north. */
export function seasonOfMonth(month: number, hemisphere: Hemisphere): Season {
  const m = hemisphere === 'south' ? ((month + 5) % 12) + 1 : month;
  if (m >= 3 && m <= 5) return 'spring';
  if (m >= 6 && m <= 8) return 'summer';
  if (m >= 9 && m <= 11) return 'autumn';
  return 'winter';
}

/** North: spring Mar–May, summer Jun–Aug, autumn Sep–Nov, winter Dec–Feb. South: winter Jun–Aug and so on. */
export function seasonFor(day: DateKey, timeZone: string): Season {
  return seasonOfMonth(Number(day.slice(5, 7)), hemisphereForTimeZone(timeZone));
}

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * The first day of the season `day` falls in. Seasons start on Mar 1, Jun 1, Sep 1 and Dec 1 in both hemispheres
 * (only their names differ); January and February belong to the season that began the December before.
 */
export function seasonStart(day: DateKey): DateKey {
  const y = Number(day.slice(0, 4));
  const m = Number(day.slice(5, 7));
  const start = m >= 12 ? 12 : m >= 9 ? 9 : m >= 6 ? 6 : m >= 3 ? 3 : 12;
  return `${m < 3 ? y - 1 : y}-${pad(start)}-01`;
}

/**
 * One key per season per year, e.g. "2026-winter" for Dec 2026 – Feb 2027 in the north: the year the season began
 * in, then its name. Season arrivals are remembered by it, so each comes once a year.
 */
export function seasonKey(day: DateKey, timeZone: string): string {
  return `${seasonStart(day).slice(0, 4)}-${seasonFor(day, timeZone)}`;
}

/** The gentle label a resting seasonal item wears out of season (no urgency, no countdown). */
export function returnsLabel(season: Season): string {
  return `Returns next ${season}`;
}

/** "Spring" for headings and toasts. */
export function seasonName(season: Season): string {
  return season.charAt(0).toUpperCase() + season.slice(1);
}

// ------------------------------------------------------------------ QA overrides

/** QA: a season to show, or 'off' for the plain island (the island without its season). */
export type SeasonOverride = Season | 'off';

/**
 * QA overrides (`__THREE_GAME_TEST_HOOKS__.setState('season=autumn;date=2027-01-02')`): a forced season ('off' shows the
 * plain island; the shop keeps the calendar's season) and a forced day for everything seasonal (season, dated moments).
 * null = follow the calendar.
 */
export const useSeasonOverride = create<{ season: SeasonOverride | null; day: DateKey | null }>(() => ({ season: null, day: null }));

export function setSeasonOverride(season: SeasonOverride | null): void {
  useSeasonOverride.setState({ season });
}

export function setSeasonDayOverride(day: DateKey | null): void {
  useSeasonOverride.setState({ day });
}

/** Parse a QA value: a season, 'off' / 'none' (the plain island), anything else = follow the calendar. */
export function parseSeasonOverride(v: string | undefined): SeasonOverride | null {
  if (isSeason(v)) return v;
  return v === 'off' || v === 'none' ? 'off' : null;
}

/** Today's logical day for seasonal things (the QA day when one is forced). */
export function seasonalDay(now: Date = new Date()): DateKey {
  const forced = useSeasonOverride.getState().day;
  if (forced) return forced;
  const s = useSettings.getState();
  return dateKey(now, s.timeZone, s.dayStartHour);
}

/** The season right now, for this user's time zone and day start (a forced QA season wins). */
export function currentSeason(now: Date = new Date()): Season {
  const forced = useSeasonOverride.getState().season;
  if (forced && forced !== 'off') return forced;
  return seasonFor(seasonalDay(now), useSettings.getState().timeZone);
}

/** React: the current season (re-renders when the time zone, day start or a QA override changes). */
export function useSeason(): Season {
  const timeZone = useSettings((s) => s.timeZone);
  const dayStartHour = useSettings((s) => s.dayStartHour);
  const forced = useSeasonOverride((s) => s.season);
  const day = useSeasonOverride((s) => s.day);
  if (forced && forced !== 'off') return forced;
  return seasonFor(day ?? dateKey(new Date(), timeZone, dayStartHour), timeZone);
}

/**
 * The season the island wears: the calendar's (or a forced QA season), or null when seasons are off on the island
 * (the "Seasons on the island" setting, or QA 'off').
 */
export function islandSeason(season: Season, enabled: boolean, forced: SeasonOverride | null = useSeasonOverride.getState().season): Season | null {
  if (forced === 'off') return null;
  if (forced) return forced;
  return enabled ? season : null;
}
