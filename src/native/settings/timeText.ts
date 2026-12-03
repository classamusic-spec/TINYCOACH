/** Times and days as people read them, in the app's own time zone (Settings → Time). */
import { dateKey, diffDays } from '@/utils/time';

/** "9:00 AM" (or the device's own style) for "HH:MM". */
export function timeLabel(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number) as [number, number];
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 0, 1, h, m)));
}

/** "Today, 9:00 AM" · "Tomorrow, 6:30 PM" · "Thursday, 9:00 AM" for a moment, in `timeZone` on logical days. */
export function whenLabel(at: number, now: number, timeZone: string, dayStartHour: number): string {
  const days = diffDays(dateKey(new Date(at), timeZone, dayStartHour), dateKey(new Date(now), timeZone, dayStartHour));
  const time = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone }).format(new Date(at));
  const day = days <= 0 ? 'Today' : days === 1 ? 'Tomorrow' : new Intl.DateTimeFormat(undefined, { weekday: 'long', timeZone }).format(new Date(at));
  return `${day}, ${time}`;
}
