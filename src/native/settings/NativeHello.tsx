/**
 * "A hello every day at …" inside the phone app: what `CalendarReminder` shows natively (day one's "Want a hello
 * tomorrow?" card in Today, and the first packing card's offer). The phone itself says hello: choosing a time asks
 * for permission, then schedules a notification (src/native/reminders). The web keeps the calendar files unchanged.
 *
 * Choosing a time also records it as `calendarReminderAt` (the field the web's offers use for "a daily reminder was
 * set up"), so Today's card and the packing card's offer stop asking, exactly as after adding a calendar reminder.
 */
import { useState } from 'react';
import { BellRing } from 'lucide-react';
import { Button, haptic } from '@/design-system';
import { gameEvents } from '@/game/core/events';
import { nearestSlot, reminderSlots } from '@/features/settings/reminderIcs';
import { useProfile } from '@/stores/profileStore';
import { useSettings } from '@/stores/settingsStore';
import { sound } from '@/sound/soundEngine';
import { askPermission, useNativeReminders } from '../reminders/scheduler';
import { timeLabel } from './timeText';

/** Morning to late evening in 15-minute steps (plus the saved time if it's outside that range). */
const PICKER_SLOTS = reminderSlots().filter((t) => t >= '05:00');

export const DENIED_NOTE = 'This phone has notifications turned off for Mallow Days. You can turn them on in the phone’s Settings app.';

export default function NativeHello() {
  const n = useSettings((s) => s.notifications);
  const setNotifications = useSettings((s) => s.setNotifications);
  const petName = useProfile((s) => s.petName).trim() || 'Mallow';
  const permission = useNativeReminders((s) => s.permission);
  const [slot, setSlot] = useState(() => nearestSlot(n.reminderTime ?? '09:00'));
  const [asking, setAsking] = useState(false);
  const [denied, setDenied] = useState(false);
  const on = n.enabled && n.dailyCheckin && permission === 'granted' && n.reminderTime === slot;
  const options = PICKER_SLOTS.includes(slot) ? PICKER_SLOTS : [slot, ...PICKER_SLOTS];

  const setUp = async () => {
    if (asking) return;
    setAsking(true);
    const ok = await askPermission();
    setAsking(false);
    if (!ok) {
      setDenied(true);
      sound.play('ui_error_gentle');
      return;
    }
    setDenied(false);
    sound.play('ui_tap_confirm');
    haptic('light');
    setNotifications({ enabled: true, dailyCheckin: true, reminderTime: slot, calendarReminderAt: slot });
    gameEvents.emit('moment:shown', { kind: 'reminder-added' }); // the ledger keeps the first day (facts only)
  };

  return (
    <div className="rounded-2xl bg-surface-2 p-3" id="calendar-reminder" data-testid="native-hello">
      <label className="block">
        <span className="mb-1.5 block text-sm font-bold text-ink-soft">Say hello every day at</span>
        <select
          value={slot}
          onChange={(e) => {
            sound.play('ui_tap_soft');
            setSlot(e.target.value);
          }}
          className="min-h-12 w-full appearance-none rounded-2xl bg-surface px-4 font-semibold text-ink ring-1 ring-line"
        >
          {options.map((t) => (
            <option key={t} value={t}>
              {timeLabel(t)}
            </option>
          ))}
        </select>
      </label>
      {!on && (
        <Button block className="mt-3" icon={<BellRing size={18} aria-hidden />} onClick={() => void setUp()} disabled={asking} sfx={false}>
          Send me a hello at this time
        </Button>
      )}
      {on && (
        <p className="mt-2 text-sm font-semibold text-forest dark:text-mint" role="status">
          ✓ {petName} will say hello every day at {timeLabel(slot)}.
        </p>
      )}
      {denied && (
        <p className="mt-2 text-sm font-semibold text-[#a4473a] dark:text-coral" role="alert">
          {DENIED_NOTE}
        </p>
      )}
      <p className="mt-2 text-xs leading-relaxed text-ink-soft">
        One hello a day, from this phone only. You can change the time or stop it in Settings → Reminders.
      </p>
    </div>
  );
}
