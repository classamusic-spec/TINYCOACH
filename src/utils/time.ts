/**
 * Time helpers. All "which day is it" questions go through here so the
 * local-day boundary is computed exactly one way across the app.
 *
 * - Day keys are `YYYY-MM-DD` strings in the adult user's IANA timezone.
 * - `dayStartHour` lets night owls keep 1am check-ins on "yesterday"
 *   (default 0 = midnight). See DECISIONS.md D-006.
 */

export type DateKey = string; // YYYY-MM-DD

export function detectTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  weekday: number; // 0 = Sunday
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const formatterCache = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let f = formatterCache.get(timeZone);
  if (!f) {
    try {
      f = new Intl.DateTimeFormat('en-US', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        weekday: 'short',
        hourCycle: 'h23',
      });
    } catch {
      f = new Intl.DateTimeFormat('en-US', {
        timeZone: 'UTC',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        weekday: 'short',
        hourCycle: 'h23',
      });
    }
    formatterCache.set(timeZone, f);
  }
  return f;
}

export function zonedParts(date: Date, timeZone: string): ZonedParts {
  const parts = formatterFor(timeZone).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '0';
  return {
    year: Number(get('year')),
    month: Number(get('month')),
    day: Number(get('day')),
    hour: Number(get('hour')) % 24,
    minute: Number(get('minute')),
    weekday: Math.max(0, WEEKDAYS.indexOf(get('weekday'))),
  };
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Local day key for `date` in `timeZone`, honoring the day-start offset. */
export function dateKey(date: Date, timeZone: string, dayStartHour = 0): DateKey {
  const shifted = new Date(date.getTime() - dayStartHour * 3_600_000);
  const p = zonedParts(shifted, timeZone);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** Weekday (0 = Sunday) of the logical local day. */
export function weekdayOf(date: Date, timeZone: string, dayStartHour = 0): number {
  const shifted = new Date(date.getTime() - dayStartHour * 3_600_000);
  return zonedParts(shifted, timeZone).weekday;
}

/** Fractional local hour 0..24 — drives the world's time-of-day lighting. */
export function localHour(date: Date, timeZone: string): number {
  const p = zonedParts(date, timeZone);
  return p.hour + p.minute / 60;
}

/** Pure calendar math on day keys (timezone independent once keyed). */
export function addDays(key: DateKey, days: number): DateKey {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  const t = Date.UTC(y, m - 1, d) + days * 86_400_000;
  const nd = new Date(t);
  return `${nd.getUTCFullYear()}-${pad(nd.getUTCMonth() + 1)}-${pad(nd.getUTCDate())}`;
}

export function weekdayOfKey(key: DateKey): number {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function diffDays(a: DateKey, b: DateKey): number {
  const [ay, am, ad] = a.split('-').map(Number) as [number, number, number];
  const [by, bm, bd] = b.split('-').map(Number) as [number, number, number];
  return Math.round((Date.UTC(ay, am - 1, ad) - Date.UTC(by, bm - 1, bd)) / 86_400_000);
}

export type DayPart = 'dawn' | 'morning' | 'afternoon' | 'evening' | 'night';

export function dayPartForHour(hour: number): DayPart {
  if (hour >= 5 && hour < 8) return 'dawn';
  if (hour >= 8 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

export function greetingForHour(hour: number): string {
  const part = dayPartForHour(hour);
  switch (part) {
    case 'dawn':
      return 'Early start';
    case 'morning':
      return 'Good morning';
    case 'afternoon':
      return 'Good afternoon';
    case 'evening':
      return 'Good evening';
    default:
      return 'Hello, night owl';
  }
}

export function prettyDate(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      timeZone,
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    }).format(date);
  } catch {
    return date.toDateString();
  }
}

/** "Monday, Nov 30" for a day key. The key is already the person's local (logical) day, so format it as-is. */
export function prettyDayKey(key: DateKey): string {
  const d = new Date(`${key}T12:00:00Z`);
  if (!Number.isFinite(d.getTime())) return key;
  try {
    return new Intl.DateTimeFormat(undefined, { timeZone: 'UTC', weekday: 'long', month: 'short', day: 'numeric' }).format(d);
  } catch {
    return key;
  }
}
