/**
 * Which hellos the phone app schedules, and when (retention 2, "real reminders"). Pure: tested in
 * tests/unit/native-reminders.test.ts; the glue that hands the plan to the phone is ./scheduler.ts.
 *
 * - Opt-in: nothing at all unless reminders are on (`notifications.enabled`) and the phone allowed notifications.
 * - **Habit hellos** (`habitReminders`): at a habit's own reminder time (set in the habit's editor), on the days the
 *   habit is expected (`isExpectedOn`: its weekdays; a weekly habit until its goal is met). Not for a habit already
 *   done that day, not on a rest day. Hellos within MERGE_WINDOW_MIN of each other become one ("Stretch and Water").
 * - **Daily hello** (`dailyCheckin`, Settings or day one's "Want a hello tomorrow?"): once a day at `reminderTime`,
 *   with the calendar notes' weekday line. Not on a day that already has a step, not on a rest day, and not when a
 *   habit hello comes within MERGE_WINDOW_MIN of it (that one already says hello).
 * - **Mailbox** (`mailbox`): when a trip or a dream is home with its story, at the first moment the app would bring it
 *   home (`isDueHome` in game/services/expeditions.ts), never earlier. A bag not yet set off counts from the start of
 *   the next day (always true). Inside quiet hours it waits for their end.
 * - **Island note** (`island`, b7): a morning note in the companion's voice when the island's own weather is special
 *   that day (rules/weather.ts `islandWeather` and `SPECIAL_WEATHER`: a rainbow, snow, shooting stars, an aurora), only
 *   on the first day of it (three snowy days are one note), ISLAND_NOTE_AFTER_WAKE_MIN after the person's wake-up hour;
 *   inside quiet hours it waits for their end, and a note that would come at noon or later isn't sent (it is a morning
 *   note). Never for today (the app is open: the island is right there), never near another hello (MERGE_WINDOW_MIN),
 *   and at most one a day. Seeded by the save (`weatherSeed`, the same seed the island uses), never real weather.
 * - **Quiet hours** (`quietStart`–`quietEnd`): no hello inside them (a hello there is skipped).
 * - **Caps:** at most `maxPerDay`, and never more than HARD_DAILY_CAP ("a couple") on any day. When a day has more,
 *   habit hellos come first (times the person set), then the mailbox, then the daily hello, then the island note.
 * - Planned PLAN_DAYS ahead (so an app left closed stops saying hello after two weeks); ids are stable per day and
 *   slot, so re-planning only touches what changed. iOS keeps at most 64 pending notifications: this uses ≤ 29.
 */
import { REMINDER_LINES } from '@/features/settings/reminderIcs';
import { HABIT_HELLO_LINES, ISLAND_NOTE_FALLBACK, ISLAND_NOTE_LINES, MAILBOX_LINES, TEST_HELLO_LINE } from '@/features/home/lines/notifications';
import { isBedtime } from '@/game/rules/care';
import { islandWeather, SPECIAL_WEATHER, type IslandWeather, type WeatherOptions } from '@/game/rules/weather';
import { MORNING_FROM_HOUR, RETURN_AFTER_MS } from '@/game/services/expeditions';
import { completionKey, isExpectedOn, type Completion, type Habit } from '@/stores/habitStore';
import { addDays, dateKey, diffDays, weekdayOfKey, zonedParts, type DateKey } from '@/utils/time';

export const PLAN_DAYS = 14;
/** "Never more than a couple a day", whatever `maxPerDay` says. */
export const HARD_DAILY_CAP = 2;
/** Hellos this close together are one hello. */
export const MERGE_WINDOW_MIN = 30;
/** A hello is never scheduled less than this far ahead (it would arrive while the app is still open). */
const LEAD_MS = 60_000;
/** The mailbox notice comes this long after the story is ready (the clock check is never a hair early). */
const MAILBOX_MARGIN_MS = 60_000;

/** The island note comes this long after the person's wake-up hour (Settings → Wake up). */
export const ISLAND_NOTE_AFTER_WAKE_MIN = 30;
/** …and only in the morning: a note pushed to this hour or later (by quiet hours) isn't sent. */
export const ISLAND_NOTE_BEFORE_HOUR = 12;

/** Notification ids (Android needs 32-bit ints): hellos by day and slot, island notes by day, one mailbox notice, one test hello. */
export const IDS = { helloBase: 1_000_000, islandBase: 1_900_000, mailbox: 1_990_000, test: 1_999_999 } as const;
/** Every id this app uses (anything else pending isn't ours to touch). */
export const isOurId = (id: number): boolean => id >= IDS.helloBase && id <= IDS.test;

const ID_EPOCH: DateKey = '2026-01-01';

export type ReminderKind = 'habit' | 'daily' | 'mailbox' | 'island' | 'test';

export interface ReminderPrefs {
  enabled: boolean;
  habitReminders: boolean;
  dailyCheckin: boolean;
  /** Absent (older saves): on. */
  mailbox?: boolean;
  /** The island note (b7). Absent: on. */
  island?: boolean;
  reminderTime?: string;
  quietStart: string;
  quietEnd: string;
  maxPerDay: number;
}

/** The current trip or dream (expeditionStore `current`), as far as the plan cares. */
export interface TripForPlan {
  id: string;
  kind: 'trip' | 'dream';
  dateKey: DateKey;
  packedAt: number;
  departedAt: number | null;
  departedDay: DateKey | null;
  returnedAt: number | null;
  wakeDay?: DateKey | null;
}

export interface PlanInput {
  now: number;
  timeZone: string;
  dayStartHour: number;
  prefs: ReminderPrefs;
  habits: readonly Habit[];
  completions: Readonly<Record<string, Completion>>;
  restDays: readonly DateKey[];
  /** Steps already taken today (Sunbeam keys): the daily hello stays quiet once there is one. */
  stepsToday: number;
  trip: TripForPlan | null;
  sleep: { bedtimeHour: number; wakeHour: number };
  /** The companion's name (titles of the daily hello, the mailbox notice and the island note). */
  petName: string;
  /** The save's seed for the island's weather (progress `deckSeed`, as the island itself uses); absent: no island notes. */
  weatherSeed?: string;
  /**
   * "Seasons on the island" (seasonStore `island`; default on). With the time zone's hemisphere, the note reads the
   * same weather the island shows (game/services/islandWeather.ts `weatherOn`): no snow note on a plain island, and a
   * southern July is winter.
   */
  weatherSeasons?: boolean;
  days?: number;
}

export interface PlannedReminder {
  id: number;
  at: number;
  kind: ReminderKind;
  title: string;
  body: string;
  /** The logical day it belongs to. */
  day: DateKey;
  habitIds?: string[];
}

/* ------------------------------------------------------------------ time */

const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** Minutes after midnight for "HH:MM" (null when it isn't one). */
export function minutesOf(hhmm: string | undefined | null): number | null {
  const m = HHMM.exec(hhmm ?? '');
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** Epoch ms for the wall-clock time `minutes` after midnight on the calendar date `day` in `timeZone` (DST-safe). */
export function zonedEpoch(day: DateKey, minutes: number, timeZone: string): number {
  const [y, mo, d] = day.split('-').map(Number) as [number, number, number];
  const wall = Date.UTC(y, mo - 1, d, 0, minutes);
  let t = wall;
  for (let i = 0; i < 4; i += 1) {
    const p = zonedParts(new Date(t), timeZone);
    const shown = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
    if (shown === wall) return t;
    t += wall - shown;
  }
  return t; // a time the clocks skip (spring forward) lands just after the gap
}

/** A time on a *logical* day: hours before the day-start hour belong to the night after it (the next calendar date). */
export function logicalEpoch(day: DateKey, minutes: number, timeZone: string, dayStartHour: number): number {
  return zonedEpoch(minutes < dayStartHour * 60 ? addDays(day, 1) : day, minutes, timeZone);
}

/** Inside quiet hours [start, end) (wrapping midnight when start > end; equal = no quiet hours). */
export function inQuietHours(minutes: number, quietStart: string, quietEnd: string): boolean {
  const s = minutesOf(quietStart);
  const e = minutesOf(quietEnd);
  if (s === null || e === null || s === e) return false;
  return s < e ? minutes >= s && minutes < e : minutes >= s || minutes < e;
}

function wallMinutes(at: number, timeZone: string): number {
  const p = zonedParts(new Date(at), timeZone);
  return p.hour * 60 + p.minute;
}

/** `at`, or the end of the quiet hours it falls in. */
export function afterQuietHours(at: number, prefs: Pick<ReminderPrefs, 'quietStart' | 'quietEnd'>, timeZone: string): number {
  const m = wallMinutes(at, timeZone);
  if (!inQuietHours(m, prefs.quietStart, prefs.quietEnd)) return at;
  const end = minutesOf(prefs.quietEnd)!;
  const p = zonedParts(new Date(at), timeZone);
  const today = `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
  return zonedEpoch(m < end ? today : addDays(today, 1), end, timeZone);
}

/* --------------------------------------------------------------- mailbox */

/** The first whole hour that counts as "morning" for a dream (expeditions.ts `isMorningOrLater`) on a logical day. */
function morningHour(sleep: PlanInput['sleep'], dayStartHour: number): number {
  for (let h = Math.max(MORNING_FROM_HOUR, dayStartHour); h < 24; h += 1) if (!isBedtime(h, sleep.bedtimeHour, sleep.wakeHour)) return h;
  return 12;
}

/**
 * When the current trip or dream is home with its story: the first moment `isDueHome` is true (4 hours after it set
 * off, or the next day; a dream also waits for the morning of its wake day). A bag that hasn't set off yet counts
 * from the start of the next day, which is never early. Null when there is nothing on its way.
 */
export function mailboxReadyAt(trip: TripForPlan, timeZone: string, dayStartHour: number, sleep: PlanInput['sleep']): number | null {
  if (trip.returnedAt !== null) return null;
  const dayStart = (day: DateKey) => zonedEpoch(day, dayStartHour * 60, timeZone);
  const depDay = trip.departedDay ?? trip.dateKey;
  if (trip.kind === 'trip') {
    if (trip.departedAt === null) return dayStart(addDays(trip.dateKey, 1));
    return Math.min(trip.departedAt + RETURN_AFTER_MS, dayStart(addDays(depDay, 1)));
  }
  const wake = trip.wakeDay ?? addDays(depDay, 1);
  let at = logicalEpoch(wake, morningHour(sleep, dayStartHour) * 60, timeZone, dayStartHour);
  const departed = trip.departedAt ?? trip.packedAt;
  if (wake === depDay) at = Math.max(at, departed + RETURN_AFTER_MS);
  return at;
}

/* ------------------------------------------------------------------ plan */

interface Candidate {
  kind: Exclude<ReminderKind, 'test'>;
  at: number;
  habits?: Habit[];
  weather?: IslandWeather;
}

const dayNumber = (day: DateKey) => ((diffDays(day, ID_EPOCH) % 10_000) + 10_000) % 10_000;
const pick = <T,>(list: readonly T[], n: number): T => list[((n % list.length) + list.length) % list.length]!;

function hashOf(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** "Stretch" · "Stretch and Drink water" · "Stretch, Drink water and 1 more". */
export function habitsTitle(habits: readonly Pick<Habit, 'title'>[]): string {
  const names = habits.map((h) => h.title.trim() || 'Tiny habit');
  if (names.length <= 1) return names[0] ?? 'Tiny habit';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]}, ${names[1]} and ${names.length - 2} more`;
}

/**
 * The island's weather on `day` when it is news: special, and not the same as the day before (null otherwise). Pass the
 * island's own options (its time zone and whether it wears its seasons) so the note and the sky agree.
 */
export function islandNews(day: DateKey, seed: string, opts: WeatherOptions = {}): IslandWeather | null {
  const w = islandWeather(day, seed, opts);
  if (!SPECIAL_WEATHER.includes(w.kind)) return null;
  return islandWeather(addDays(day, -1), seed, opts).kind === w.kind ? null : w;
}

/** The island note's words for this weather (its own lines, or the fallback for its time of day). */
export function islandNoteLine(w: IslandWeather, n: number): string {
  const own = (ISLAND_NOTE_LINES as Readonly<Record<string, readonly string[] | undefined>>)[w.kind];
  return pick(own ?? ISLAND_NOTE_FALLBACK[w.night ? 'night' : 'day'], n);
}

/** Habit hellos within MERGE_WINDOW_MIN of the first in a group become one, at the first one's time. */
function mergeHabitHellos(cands: Candidate[]): Candidate[] {
  const sorted = [...cands].sort((a, b) => a.at - b.at);
  const out: Candidate[] = [];
  for (const c of sorted) {
    const last = out[out.length - 1];
    if (last && c.at - last.at <= MERGE_WINDOW_MIN * 60_000) last.habits = [...(last.habits ?? []), ...(c.habits ?? [])];
    else out.push({ ...c, habits: [...(c.habits ?? [])] });
  }
  return out;
}

/** Every hello to schedule from `now`, in time order (empty when reminders are off). */
export function planReminders(input: PlanInput): PlannedReminder[] {
  const { now, timeZone, dayStartHour, prefs, habits, completions, restDays, stepsToday, trip, sleep } = input;
  if (!prefs.enabled) return [];
  const cap = Math.max(0, Math.min(HARD_DAILY_CAP, Math.floor(prefs.maxPerDay)));
  if (cap === 0) return [];
  const petName = input.petName.trim() || 'Mallow';
  const today = dateKey(new Date(now), timeZone, dayStartHour);
  const days = input.days ?? PLAN_DAYS;
  const quiet = (at: number) => inQuietHours(wallMinutes(at, timeZone), prefs.quietStart, prefs.quietEnd);
  const soonest = now + LEAD_MS;

  let mailbox: { at: number; day: DateKey } | null = null;
  if (prefs.mailbox !== false && trip) {
    const ready = mailboxReadyAt(trip, timeZone, dayStartHour, sleep);
    if (ready !== null) {
      const at = Math.max(afterQuietHours(ready, prefs, timeZone) + MAILBOX_MARGIN_MS, soonest);
      mailbox = { at, day: dateKey(new Date(at), timeZone, dayStartHour) };
    }
  }

  const reminderAt = minutesOf(prefs.reminderTime) ?? 9 * 60;
  const out: PlannedReminder[] = [];
  for (let d = 0; d < days; d += 1) {
    const day = addDays(today, d);
    const rest = restDays.includes(day);
    const cands: Candidate[] = [];

    if (prefs.habitReminders && !rest) {
      const hellos: Candidate[] = [];
      for (const habit of habits) {
        const minutes = minutesOf(habit.reminder);
        if (minutes === null || !isExpectedOn(habit, day, completions)) continue;
        if (completions[completionKey(habit.id, day)]) continue; // already done that day
        const at = logicalEpoch(day, minutes, timeZone, dayStartHour);
        if (at < soonest || quiet(at)) continue;
        hellos.push({ kind: 'habit', at, habits: [habit] });
      }
      cands.push(...mergeHabitHellos(hellos));
    }

    if (prefs.dailyCheckin && !rest && !(d === 0 && stepsToday > 0)) {
      const at = logicalEpoch(day, reminderAt, timeZone, dayStartHour);
      const nearHabit = cands.some((c) => c.kind === 'habit' && Math.abs(c.at - at) <= MERGE_WINDOW_MIN * 60_000);
      if (at >= soonest && !quiet(at) && !nearHabit) cands.push({ kind: 'daily', at });
    }

    if (mailbox && mailbox.day === day) cands.push({ kind: 'mailbox', at: mailbox.at });

    if (prefs.island !== false && input.weatherSeed !== undefined && d > 0) {
      const weather = islandNews(day, input.weatherSeed, { timeZone, seasons: input.weatherSeasons ?? true });
      if (weather) {
        const minutes = Math.max(sleep.wakeHour * 60 + ISLAND_NOTE_AFTER_WAKE_MIN, dayStartHour * 60);
        const at = afterQuietHours(logicalEpoch(day, minutes, timeZone, dayStartHour), prefs, timeZone);
        const hour = zonedParts(new Date(at), timeZone).hour;
        const morning = hour < ISLAND_NOTE_BEFORE_HOUR && dateKey(new Date(at), timeZone, dayStartHour) === day;
        const near = cands.some((c) => Math.abs(c.at - at) <= MERGE_WINDOW_MIN * 60_000);
        if (at >= soonest && morning && !isBedtime(hour, sleep.bedtimeHour, sleep.wakeHour) && !near) cands.push({ kind: 'island', at, weather });
      }
    }

    const rank = { habit: 0, mailbox: 1, daily: 2, island: 3 } as const;
    const chosen = cands
      .sort((a, b) => rank[a.kind] - rank[b.kind] || a.at - b.at)
      .slice(0, cap)
      .sort((a, b) => a.at - b.at);

    let slot = 0;
    const n = dayNumber(day);
    for (const c of chosen) {
      if (c.kind === 'mailbox') {
        const lines = MAILBOX_LINES[trip!.kind];
        out.push({ id: IDS.mailbox, at: c.at, kind: 'mailbox', title: petName, body: pick(lines, hashOf(trip!.id)), day });
        continue;
      }
      if (c.kind === 'island') {
        out.push({ id: IDS.islandBase + n, at: c.at, kind: 'island', title: petName, body: islandNoteLine(c.weather!, n), day });
        continue;
      }
      const id = IDS.helloBase + n * 10 + slot;
      if (c.kind === 'habit') {
        const hs = c.habits ?? [];
        out.push({ id, at: c.at, kind: 'habit', title: habitsTitle(hs), body: pick(HABIT_HELLO_LINES, n + slot), day, habitIds: hs.map((h) => h.id) });
      } else {
        out.push({ id, at: c.at, kind: 'daily', title: petName, body: REMINDER_LINES[(weekdayOfKey(day) + 6) % 7]!, day });
      }
      slot += 1;
    }
  }
  return out;
}

/** Settings → "Send a test hello": one hello `seconds` from now. */
export function testHello(now: number, petName: string, seconds = 5): PlannedReminder {
  const at = now + seconds * 1000;
  return { id: IDS.test, at, kind: 'test', title: petName.trim() || 'Mallow', body: TEST_HELLO_LINE, day: '' };
}

/** What a planned hello looks like to the phone (unchanged signature = nothing to re-send). */
export function signatureOf(r: Pick<PlannedReminder, 'at' | 'title' | 'body'>): string {
  return `${r.at}|${r.title}|${r.body}`;
}
