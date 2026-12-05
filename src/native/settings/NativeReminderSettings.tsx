/**
 * Settings → Reminders inside the phone app (SettingsScreen mounts this instead of the web's calendar section). Real
 * hellos from this phone: one switch for all of them (asking the phone's permission when turned on), a switch per
 * kind, quiet hours, at most one or two a day, what's coming up (read back from the phone), and a test hello.
 */
import { useEffect, useState } from 'react';
import { Bell, BellRing } from 'lucide-react';
import { Button, Segmented, Toggle, toast } from '@/design-system';
import { UiArt } from '@/design-system/stickers/ui';
import { SectionCard } from '@/features/settings/chrome';
import { nearestSlot, reminderSlots } from '@/features/settings/reminderIcs';
import { useHabits } from '@/stores/habitStore';
import { useProfile } from '@/stores/profileStore';
import { useSettings } from '@/stores/settingsStore';
import { sound } from '@/sound/soundEngine';
import { HARD_DAILY_CAP } from '../reminders/plan';
import { askPermission, readPermission, rescheduleNow, sendTestHello, useNativeReminders, type ComingHello } from '../reminders/scheduler';
import { nativePlatform } from '../nativePlatform';
import { DENIED_NOTE } from './NativeHello';
import { timeLabel, whenLabel } from './timeText';

const SLOTS = reminderSlots();

function kindLabel(h: ComingHello): string {
  if (h.kind === 'daily') return 'Daily hello';
  if (h.kind === 'mailbox') return 'A story in the mailbox';
  if (h.kind === 'island') return 'Island news';
  return h.title;
}

function TimeSelect({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const slot = nearestSlot(value);
  const options = SLOTS.includes(slot) ? SLOTS : [slot, ...SLOTS];
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-bold text-ink-soft">{label}</span>
      <select
        value={slot}
        onChange={(e) => {
          sound.play('ui_tap_soft');
          onChange(e.target.value);
        }}
        className="min-h-12 w-full appearance-none rounded-2xl bg-surface-2 px-4 font-semibold text-ink ring-1 ring-line"
      >
        {options.map((t) => (
          <option key={t} value={t}>
            {timeLabel(t)}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function NativeReminderSettings() {
  const n = useSettings((s) => s.notifications);
  const setNotifications = useSettings((s) => s.setNotifications);
  const timeZone = useSettings((s) => s.timeZone);
  const dayStartHour = useSettings((s) => s.dayStartHour);
  const petName = useProfile((s) => s.petName).trim() || 'Mallow';
  const timed = useHabits((s) => s.habits.filter((h) => !h.archived && h.reminder).length);
  const permission = useNativeReminders((s) => s.permission);
  const coming = useNativeReminders((s) => s.coming);
  const [asking, setAsking] = useState(false);
  const [testing, setTesting] = useState(false);
  const cap = Math.min(HARD_DAILY_CAP, Math.max(1, n.maxPerDay));
  const allowed = permission === 'granted';

  useEffect(() => {
    void readPermission();
    void rescheduleNow();
  }, []);

  const turnOn = async () => {
    setAsking(true);
    const ok = await askPermission();
    setAsking(false);
    setNotifications({
      enabled: true,
      // a daily hello set up here counts as set up (Today's card and the packing card stop offering one)
      ...(ok && n.dailyCheckin && !n.calendarReminderAt ? { calendarReminderAt: nearestSlot(n.reminderTime ?? '09:00') } : {}),
    });
  };

  const test = async () => {
    setTesting(true);
    const ok = await sendTestHello();
    setTesting(false);
    if (ok) toast({ icon: <UiArt name="sparkles" />, title: 'Test hello on its way', body: 'It arrives in about 5 seconds.' });
  };

  return (
    <SectionCard
      title="Reminders"
      icon={<Bell size={18} />}
      description={`${petName} can say hello on this phone. Hellos are set up on this phone only; nothing is sent anywhere else.`}
    >
      <div data-testid="native-reminders">
        <Toggle
          checked={n.enabled}
          onChange={(on) => (on ? void turnOn() : setNotifications({ enabled: false }))}
          disabled={asking}
          label="Send hellos"
          description={n.enabled ? `At most ${cap} a day, and none during quiet hours.` : 'Off. No hellos are sent.'}
        />

        {n.enabled && permission === 'denied' && (
          <p className="mt-1 rounded-2xl bg-[#fff1c7] p-3 text-sm font-semibold text-[#7a5408] dark:bg-[#4a3a12] dark:text-sun" role="status">
            {DENIED_NOTE} {nativePlatform() === 'ios' ? 'Look for Mallow Days, then Notifications.' : 'Look for Apps, then Mallow Days, then Notifications.'}
          </p>
        )}
        {n.enabled && (permission === 'prompt' || permission === 'unknown') && (
          <div className="mt-1 rounded-2xl bg-surface-2 p-3">
            <p className="text-sm font-semibold text-ink">This phone hasn’t allowed notifications from Mallow Days yet.</p>
            <Button size="sm" variant="secondary" className="mt-2" onClick={() => void turnOn()} disabled={asking}>
              Allow notifications
            </Button>
          </div>
        )}

        {/* only shown while hellos are on (greyed "on" switches under an "off" master read as a bug) */}
        <div className={n.enabled ? '' : 'hidden'}>
          <Toggle
            checked={n.dailyCheckin}
            onChange={(dailyCheckin) => setNotifications({ dailyCheckin })}
            label="Daily hello"
            description={`Once a day at ${timeLabel(nearestSlot(n.reminderTime ?? '09:00'))}, unless you already took a step that day.`}
          />
          {n.dailyCheckin && (
            <div className="mb-2">
              <TimeSelect label="Daily hello time" value={n.reminderTime ?? '09:00'} onChange={(reminderTime) => setNotifications({ reminderTime })} />
            </div>
          )}
          <Toggle
            checked={n.habitReminders}
            onChange={(habitReminders) => setNotifications({ habitReminders })}
            label="Habit hellos"
            description={
              timed > 0
                ? `At each habit’s reminder time, on its days. ${timed === 1 ? '1 habit has' : `${timed} habits have`} a time.`
                : 'At a habit’s reminder time, on its days. No habit has a time yet: add one in the habit’s editor.'
            }
          />
          <Toggle
            checked={n.mailbox !== false}
            onChange={(mailbox) => setNotifications({ mailbox })}
            label="Mailbox"
            description={`When ${petName} is back from a trip with a story.`}
          />
          <Toggle
            checked={n.island !== false}
            onChange={(island) => setNotifications({ island })}
            label="Island news"
            description="A morning note on days the island has a rainbow, snow or a special night sky."
          />
          <div className="mt-2 grid grid-cols-2 gap-3">
            <TimeSelect label="Quiet from" value={n.quietStart} onChange={(quietStart) => setNotifications({ quietStart })} />
            <TimeSelect label="Quiet until" value={n.quietEnd} onChange={(quietEnd) => setNotifications({ quietEnd })} />
          </div>
          <div className="mt-3 flex items-center justify-between rounded-2xl bg-surface-2 p-3">
            <span className="font-semibold text-ink">At most per day</span>
            <Segmented<string>
              label="Most hellos per day"
              value={String(cap)}
              onChange={(v) => setNotifications({ maxPerDay: Number(v) })}
              options={[
                { value: '1', label: '1' },
                { value: '2', label: '2' },
              ]}
            />
          </div>

          {allowed && (
            <div className="mt-4" data-testid="coming-up">
              <h3 className="text-sm font-bold text-ink-soft">Coming up</h3>
              {coming.length === 0 ? (
                <p className="mt-1 text-sm text-ink-soft">No hellos in the next two weeks with these settings.</p>
              ) : (
                <ul className="mt-1 space-y-1">
                  {coming.slice(0, 3).map((h) => (
                    <li key={h.id} className="flex items-baseline justify-between gap-3 rounded-xl bg-surface-2 px-3 py-2 text-sm">
                      <span className="min-w-0 truncate font-semibold text-ink">{kindLabel(h)}</span>
                      <span className="shrink-0 text-ink-soft">{whenLabel(h.at, Date.now(), timeZone, dayStartHour)}</span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-1 text-xs text-ink-soft">Hellos are planned two weeks ahead. Opening the app plans the next ones.</p>
            </div>
          )}

          <div className="mt-4">
            <Button block variant="secondary" icon={<BellRing size={18} aria-hidden />} onClick={() => void test()} disabled={testing}>
              Send a test hello
            </Button>
            <p className="mt-1 text-xs text-ink-soft">One hello in about 5 seconds, so you can see how it looks.</p>
          </div>
        </div>
      </div>
    </SectionCard>
  );
}
