/**
 * Gentle reminders without a server (D-050).
 *
 * Mallow Days can't send notifications yet, so the person's own calendar does it: standard iCalendar events
 * (RFC 5545), one per weekday at the time they pick, each repeating weekly with its own warm line, with an alert
 * when it starts. Together they remind once a day; the words change through the week instead of repeating.
 *
 * - The build ships one small static file per 15-minute slot (`/reminders/daily-HHMM.ics`, made by the
 *   `reminderFiles` plugin in vite.config.ts). A plain link to a real file is what iOS opens in its
 *   "Add to Calendar" sheet; blob downloads fail silently in installed iOS web apps.
 * - The files hold nothing personal (the same gentle words for everyone), so nothing about the person
 *   leaves the device. Afterwards the calendar owns the reminder: they change or delete it there.
 * - Floating local time (no time zone, no "Z"): 9:00 stays 9:00 wherever they are, and no VTIMEZONE
 *   block is needed.
 * - Android's Google Calendar app can't import .ics files, so we also offer Google's own prefilled
 *   "new event" page, opened only when the person taps it.
 *
 * Keep this file free of `@/` imports and DOM access: vite.config.ts imports it at build time.
 */

export const REMINDER_SLOT_MINUTES = 15;
export const REMINDER_TITLE = 'One tiny step 🌱';
/**
 * The .ics: one line per weekday, Monday first, in Mallow's voice (docs/design/VOICE.md): its hello from your
 * calendar, one small fact from the island, then the step as an offer. Never "waiting", never about anything
 * missed, never the companion's name (the file is the same for everyone). ≤ 64 characters, no semicolons.
 */
export const REMINDER_LINES: readonly string[] = [
  'Monday. The snail is out early. One tiny step, when you like.',
  'Hello from the pond. One small step today, if you like.',
  'A cloud like a teapot went by. One tiny step, if it suits you.',
  'Thursday. I counted the bees: four. A tiny step, if you like.',
  'Friday. The pebbles are lined up. A small step, any time.',
  'Saturday. The pond is very still. One small step, if you like.',
  'Sunday. A rest counts too. The snail agrees.',
];
/** The Google Calendar event stays a single daily event, with one line. */
export const REMINDER_BODY = 'Hello from the island. One tiny step today, if you like.';
/** For people who added the app to their Home Screen: the calendar's link opens the browser instead. */
export const HOME_SCREEN_HINT = 'Open Mallow Days from your Home Screen';
const BYDAY = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'] as const;
/** How long the calendar event lasts (it is "free" time, so it never blocks the day). */
const EVENT_MINUTES = 10;

const pad = (n: number) => String(n).padStart(2, '0');

function toMinutes(time: string): number {
  const m = /^(\d{1,2}):(\d{2})/.exec(time.trim());
  if (!m) return 9 * 60;
  const h = Math.min(23, Math.max(0, Number(m[1])));
  const min = Math.min(59, Math.max(0, Number(m[2])));
  return h * 60 + min;
}

const fromMinutes = (total: number) => `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;

/** Every slot of the day as HH:MM ('00:00', '00:15', … '23:45'). */
export function reminderSlots(): string[] {
  return Array.from({ length: (24 * 60) / REMINDER_SLOT_MINUTES }, (_, i) => fromMinutes(i * REMINDER_SLOT_MINUTES));
}

/** Round any HH:MM to the nearest slot (late evening rounds down, never into the next day). */
export function nearestSlot(time: string): string {
  let total = Math.round(toMinutes(time) / REMINDER_SLOT_MINUTES) * REMINDER_SLOT_MINUTES;
  if (total >= 24 * 60) total = 24 * 60 - REMINDER_SLOT_MINUTES;
  return fromMinutes(total);
}

export const reminderFileName = (time: string) => `daily-${nearestSlot(time).replace(':', '')}.ics`;
export const reminderFilePath = (time: string) => `/reminders/${reminderFileName(time)}`;

/** Escape a TEXT value (RFC 5545 §3.3.11). */
export function escapeIcsText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

const utf8Length = (codePoint: number) => (codePoint < 0x80 ? 1 : codePoint < 0x800 ? 2 : codePoint < 0x10000 ? 3 : 4);

/** Fold a content line to at most 75 octets per physical line without splitting a character (§3.1). */
export function foldIcsLine(line: string): string {
  const out: string[] = [];
  let current = '';
  let bytes = 0;
  for (const ch of line) {
    const n = utf8Length(ch.codePointAt(0)!);
    if (bytes + n > 75) {
      out.push(current);
      current = ' '; // a continuation line starts with one space, which counts toward its 75 octets
      bytes = 1;
    }
    current += ch;
    bytes += n;
  }
  out.push(current);
  return out.join('\r\n');
}

/** Floating local date-time `YYYYMMDDTHHMMSS` for a civil date plus minutes (rolls over midnight). */
function civil(dateKey: string, minutes: number): string {
  const [y, mo, d] = dateKey.split('-').map(Number) as [number, number, number];
  const t = new Date(Date.UTC(y, mo - 1, d, 0, minutes));
  return `${t.getUTCFullYear()}${pad(t.getUTCMonth() + 1)}${pad(t.getUTCDate())}T${pad(t.getUTCHours())}${pad(t.getUTCMinutes())}00`;
}

const utcStamp = (d: Date) =>
  `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;

export interface ReminderEvent {
  /** HH:MM local time (rounded to the nearest slot). */
  time: string;
  /** First day of the series, YYYY-MM-DD. */
  startDate: string;
  /** Absolute link back to the app, shown in the event. */
  url: string;
  /** When the file was made (DTSTAMP). */
  stamp: Date;
}

/** The first day on or after `dateKey` that falls on `weekday` (0 = Monday … 6 = Sunday). */
function onOrAfter(dateKey: string, weekday: number): string {
  const [y, mo, d] = dateKey.split('-').map(Number) as [number, number, number];
  const t = new Date(Date.UTC(y, mo - 1, d));
  t.setUTCDate(t.getUTCDate() + ((weekday - ((t.getUTCDay() + 6) % 7) + 7) % 7));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/**
 * The daily reminder as an .ics file (CRLF line endings, folded lines): seven events, one per weekday at the same
 * time, each repeating weekly with its own line (REMINDER_LINES) and the Home Screen hint.
 */
export function buildReminderIcs(e: ReminderEvent): string {
  const slot = nearestSlot(e.time);
  const minutes = toMinutes(slot);
  const hhmm = slot.replace(':', '');
  const events = BYDAY.flatMap((day, i) => {
    const start = onOrAfter(e.startDate, i);
    return [
      'BEGIN:VEVENT',
      // Stable per time and weekday: adding the same reminder twice updates it instead of making more. Monday keeps
      // the id of the single daily event this file used to hold (a newer SEQUENCE), so adding it again replaces that.
      `UID:tinycoach-daily-${hhmm}${i === 0 ? '' : `-${day.toLowerCase()}`}@tinycoach.app`,
      ...(i === 0 ? ['SEQUENCE:1'] : []),
      `DTSTAMP:${utcStamp(e.stamp)}`,
      `DTSTART:${civil(start, minutes)}`,
      `DTEND:${civil(start, minutes + EVENT_MINUTES)}`,
      `RRULE:FREQ=WEEKLY;BYDAY=${day}`,
      `SUMMARY:${escapeIcsText(REMINDER_TITLE)}`,
      `DESCRIPTION:${escapeIcsText(`${REMINDER_LINES[i]}\n${HOME_SCREEN_HINT}, or go to ${e.url}`)}`,
      `URL:${e.url}`,
      'TRANSP:TRANSPARENT',
      'STATUS:CONFIRMED',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(REMINDER_TITLE)}`,
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT',
    ];
  });
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mallow Days//Gentle reminder//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...events,
    'END:VCALENDAR',
  ];
  return `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
}

/** The next day this time still lies ahead on the device clock (today if it hasn't passed yet). */
export function nextStartDate(time: string, now: Date): string {
  const minutes = toMinutes(nearestSlot(time));
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (nowMinutes < minutes ? 0 : 1));
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Google Calendar's own prefilled "new event" page for the same daily reminder (no time zone: the
 * person's Google Calendar time zone applies, like the floating .ics). */
export function googleCalendarUrl(opts: { time: string; startDate: string; url: string }): string {
  const minutes = toMinutes(nearestSlot(opts.time));
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: REMINDER_TITLE,
    details: `${REMINDER_BODY}\n${HOME_SCREEN_HINT}, or go to ${opts.url}`,
    dates: `${civil(opts.startDate, minutes)}/${civil(opts.startDate, minutes + EVENT_MINUTES)}`,
    recur: 'RRULE:FREQ=DAILY',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
