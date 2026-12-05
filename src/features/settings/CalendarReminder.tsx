/**
 * "Remind me every day at …" — a daily reminder that lives in the person's own calendar (D-050).
 * Mallow Days can't send notifications yet; the calendar can. The reminder file is the same for
 * everyone (no personal details), and afterwards the calendar owns it.
 */
import { useMemo } from 'react';
import { CalendarPlus } from 'lucide-react';
import { buttonClassName, haptic, toast } from '@/design-system';
import { UiArt } from '@/design-system/stickers/ui';
import { useSettings } from '@/stores/settingsStore';
import { sound } from '@/sound/soundEngine';
import { gameEvents } from '@/game/core/events';
import { googleCalendarUrl, nearestSlot, nextStartDate, reminderFilePath, reminderSlots } from './reminderIcs';
// native (b4): inside the phone app the phone itself says hello, so day one's "Want a hello tomorrow?" and the first
// packing card's offer schedule a notification instead of a calendar file (src/native/settings/NativeHello.tsx).
import { isNativeApp } from '@/native/platform';
import { useNativeSlots } from '@/native/slots';

/** Morning to late evening in 15-minute steps (plus the saved time if it's outside that range). */
const PICKER_SLOTS = reminderSlots().filter((t) => t >= '05:00');

function timeLabel(time: string): string {
  const [h, m] = time.split(':').map(Number) as [number, number];
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(
    new Date(Date.UTC(2026, 0, 1, h, m)),
  );
}

function platform() {
  if (typeof navigator === 'undefined') return { android: false, iosStandalone: false, ios: false };
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  return {
    android: /Android/i.test(ua),
    ios,
    iosStandalone: (navigator as Navigator & { standalone?: boolean }).standalone === true,
  };
}

export function CalendarReminder() {
  const NativeHello = useNativeSlots((s) => s.hello);
  if (isNativeApp()) return NativeHello ? <NativeHello /> : null;
  return <WebCalendarReminder />;
}

function WebCalendarReminder() {
  const saved = useSettings((s) => s.notifications.reminderTime ?? '09:00');
  const addedAt = useSettings((s) => s.notifications.calendarReminderAt);
  const setNotifications = useSettings((s) => s.setNotifications);
  const slot = nearestSlot(saved);
  const { android, ios, iosStandalone } = useMemo(platform, []);
  const options = PICKER_SLOTS.includes(slot) ? PICKER_SLOTS : [slot, ...PICKER_SLOTS];
  const appUrl = typeof window === 'undefined' ? 'https://tinycoach.vercel.app/' : `${window.location.origin}/`;
  const googleHref = googleCalendarUrl({ time: slot, startDate: nextStartDate(slot, new Date()), url: appUrl });

  const added = (where: 'file' | 'google') => {
    sound.play('ui_tap_confirm');
    haptic('light');
    setNotifications({ calendarReminderAt: slot });
    gameEvents.emit('moment:shown', { kind: 'reminder-added' }); // the ledger keeps the first day (facts only)
    // iOS shows its own "Add to Calendar" sheet; elsewhere the file downloads, so say what to do next.
    if (where === 'file' && !ios) {
      toast({ icon: <UiArt name="calendar" />, title: 'Reminder ready', body: 'Open the downloaded file to add it to your calendar.' });
    }
  };

  const fileLink = (
    <a
      href={reminderFilePath(slot)}
      // The installed iOS app opens files in a Safari sheet with its own "Done" button.
      target={iosStandalone ? '_blank' : undefined}
      rel="noopener"
      onClick={() => added('file')}
      className={buttonClassName(android ? 'secondary' : 'primary', 'md', true)}
    >
      <CalendarPlus size={18} className="mr-2" aria-hidden />
      Add to my calendar
    </a>
  );
  const googleLink = (
    <a
      href={googleHref}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => added('google')}
      className={buttonClassName(android ? 'primary' : 'secondary', 'md', true)}
    >
      Google Calendar
    </a>
  );

  return (
    <div className="rounded-2xl bg-surface-2 p-3" id="calendar-reminder">
      <label className="block">
        <span className="mb-1.5 block text-sm font-bold text-ink-soft">Remind me every day at</span>
        <select
          value={slot}
          onChange={(e) => {
            sound.play('ui_tap_soft');
            setNotifications({ reminderTime: e.target.value });
          }}
          className="min-h-12 w-full appearance-none rounded-2xl bg-surface bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%228%22><path d=%22M1 1l5 5 5-5%22 stroke=%22%2355665b%22 stroke-width=%222%22 fill=%22none%22 stroke-linecap=%22round%22/></svg>')] bg-[position:right_1rem_center] bg-no-repeat px-4 pr-10 font-semibold text-ink ring-1 ring-line"
        >
          {options.map((t) => (
            <option key={t} value={t}>
              {timeLabel(t)}
            </option>
          ))}
        </select>
      </label>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        {android ? (
          <>
            {googleLink}
            {fileLink}
          </>
        ) : (
          <>
            {fileLink}
            {googleLink}
          </>
        )}
      </div>
      {addedAt && (
        <p className="mt-2 text-sm font-semibold text-forest dark:text-mint" role="status">
          ✓ Sent to your calendar for {timeLabel(addedAt)}
          {addedAt !== slot && (
            <span className="block text-xs font-normal text-ink-soft">
              Changed the time? Add it again, then delete the {timeLabel(addedAt)} one in your calendar.
            </span>
          )}
        </p>
      )}
      <p className="mt-2 text-xs leading-relaxed text-ink-soft">
        Works with Apple Calendar, Google and Outlook. Your calendar keeps the reminder, so you can change or delete it
        there anytime. It holds no personal details.
      </p>
    </div>
  );
}
