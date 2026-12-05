import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Accessibility,
  Bell,
  Brush,
  Clock,
  Database,
  FileText,
  HeartHandshake,
  Info,
  LifeBuoy,
  MessageCircleHeart,
  Palette,
  RefreshCcw,
  Sparkles,
  Trash2,
  Volume2,
  Wand2,
} from 'lucide-react';
import { Page } from '@/app/AppShell';
import { Button, Dialog, Segmented, Slider, Toggle, toast } from '@/design-system';
import { UiArt } from '@/design-system/stickers/ui';
import { useSettings, type Experience, type GraphicsQuality, type MotionPref, type ThemePref } from '@/stores/settingsStore';
import { useProfile } from '@/stores/profileStore';
import { seedDemo } from '@/game/services/demo';
import { useSeasons } from '@/stores/seasonStore';
import { sound } from '@/sound/soundEngine';
import type { SoundCategory } from '@/sound/soundEvents';
import { BackupRows } from '@/features/safety/BackupSettings';
import { QuestSettings } from '@/features/quests/QuestSettings';
import { deleteAllLocalData, sealAppStorage } from './dataTools';
import { CalendarReminder } from './CalendarReminder';
import { LegacySproutsRow } from './LegacySproutsRow';
import { LinkRow, SectionCard, Portal } from './chrome';
// calm: Settings → Calm mode and What helps you (features/calm)
import { CalmSettings } from '@/features/calm/CalmSettings';
// flavor pass (shell): bonus quests' switch shows with the quests (from the third day showed up)
import { useShown } from '@/features/disclosure/unlocks';
// native (b4): inside the phone app, Reminders are real hellos from the phone (src/native/slots.ts, filled by nativeBoot)
import { isNativeApp } from '@/native/platform';
import { useNativeSlots } from '@/native/slots';
// b10 (Mallow's house): where Mallow sleeps, beside its bedtime and wake-up
import { SleepPlaceSetting } from '@/features/house/SleepPlaceSetting';

const CATEGORY_LABELS: { id: SoundCategory; label: string; test: Parameters<typeof sound.play>[0] }[] = [
  { id: 'ui', label: 'Taps & buttons', test: 'ui_tap_confirm' },
  { id: 'pet', label: 'Companion', test: 'pet_giggle_soft' },
  { id: 'reward', label: 'Rewards & celebrations', test: 'habit_complete' },
  { id: 'ambient', label: 'Ambient garden', test: 'ambient_soft_chime' },
  { id: 'voice', label: 'Coach voice', test: 'coach_voice_greeting' },
  { id: 'notification', label: 'Reminders', test: 'notif_daily_checkin' },
];

const HOURS = Array.from({ length: 24 }, (_, h) => h);

function hourLabel(h: number): string {
  const d = new Date(Date.UTC(2026, 0, 1, h));
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', timeZone: 'UTC' }).format(d);
}

function useTimeZones(current: string): string[] {
  return useMemo(() => {
    let zones: string[] = [];
    try {
      const fn = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf;
      zones = fn ? fn('timeZone') : [];
    } catch {
      zones = [];
    }
    if (zones.length === 0) {
      zones = ['UTC', 'America/Los_Angeles', 'America/Denver', 'America/Chicago', 'America/New_York', 'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'Asia/Tokyo', 'Asia/Singapore', 'Australia/Sydney'];
    }
    return zones.includes(current) ? zones : [current, ...zones];
  }, [current]);
}

export default function SettingsScreen() {
  const navigate = useNavigate();
  const s = useSettings();
  const profile = useProfile();
  const zones = useTimeZones(s.timeZone);
  const [confirm, setConfirm] = useState<null | 'delete' | 'demo' | 'replay'>(null);
  const seasonsOn = useSeasons((x) => x.island);
  const quests = useShown('quests');
  const setSeasonsOn = useSeasons((x) => x.setIsland);
  const native = isNativeApp(); // native (b4)
  const NativeReminders = useNativeSlots((x) => x.reminders);

  return (
    <Page title="Settings" subtitle="Change how Tiny Coach looks, sounds and works.">
      <div className="space-y-5">
        <SectionCard title="Appearance" icon={<Palette size={18} />}>
          <div className="space-y-4">
            <Field label="Theme">
              <Segmented<ThemePref>
                label="Theme"
                value={s.theme}
                onChange={(theme) => s.set({ theme })}
                options={[
                  { value: 'system', label: 'Auto' },
                  { value: 'light', label: 'Light' },
                  { value: 'dark', label: 'Dark' },
                ]}
              />
            </Field>
            <Field label="Text size">
              <Segmented<string>
                label="Text size"
                value={String(s.textScale)}
                onChange={(v) => s.set({ textScale: Number(v) })}
                options={[
                  { value: '1', label: 'Default' },
                  { value: '1.15', label: 'Large' },
                  { value: '1.3', label: 'Larger' },
                ]}
              />
            </Field>
            <Field label="Motion">
              <Segmented<MotionPref>
                label="Motion"
                value={s.motion}
                onChange={(motion) => s.set({ motion })}
                options={[
                  { value: 'system', label: 'Auto' },
                  { value: 'reduced', label: 'Reduced' },
                  { value: 'full', label: 'Full' },
                ]}
              />
            </Field>
            <Toggle
              checked={s.highContrast}
              onChange={(highContrast) => s.set({ highContrast })}
              label="High contrast"
              description="Stronger text and outlines."
            />
          </div>
        </SectionCard>

        <CalmSettings />

        <SectionCard title="3D world quality" icon={<Brush size={18} />} description="Lower settings save battery on older phones.">
          <div className="space-y-4">
            <Segmented<GraphicsQuality>
              label="Graphics quality"
              value={s.graphics}
              onChange={(graphics) => s.set({ graphics })}
              options={[
                { value: 'auto', label: 'Auto' },
                { value: 'high', label: 'High' },
                { value: 'balanced', label: 'Balanced' },
                { value: 'low', label: 'Low' },
              ]}
            />
            {/* (seasons engineer) the island follows the real year; off keeps the plain island all year */}
            <Toggle
              checked={seasonsOn}
              onChange={(on) => setSeasonsOn(on)}
              label="Seasons on the island"
              description="Spring blossoms, summer sunflowers, autumn leaves and winter snow, following your calendar. Turn off if your seasons work differently."
            />
          </div>
        </SectionCard>

        <SectionCard title="Sound" icon={<Volume2 size={18} />}>
          <Toggle
            checked={!s.sound.muted}
            onChange={(on) => s.setSound({ muted: !on })}
            label="Sound effects & music"
            description="Visual cues always stay on, even when muted."
          />
          <div className={s.sound.muted ? 'pointer-events-none opacity-50' : ''}>
            <Slider label="Master volume" value={s.sound.master} onChange={(master) => s.setSound({ master })} />
            <Toggle
              checked={s.sound.ambient}
              onChange={(ambient) => s.setSound({ ambient })}
              label="Ambient garden music"
              description="A soft, generated lullaby with birds by day and crickets by night."
            />
            <Toggle
              checked={s.sound.voice}
              onChange={(voice) => s.setSound({ voice })}
              label="Coach voice"
              description="Spoken encouragement using your device’s built-in voices only — nothing leaves your device."
            />
            <details className="group mt-2 rounded-2xl bg-surface-2 px-4 py-1">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between font-semibold text-ink">
                Fine-tune each sound
                <span className="text-ink-soft transition group-open:rotate-180">⌄</span>
              </summary>
              <div className="pb-3">
                {CATEGORY_LABELS.map((c) => (
                  <div key={c.id} className="flex items-end gap-2">
                    <div className="flex-1">
                      <Slider
                        label={c.label}
                        value={s.sound.categories[c.id]}
                        onChange={(v) => s.setSound({ categories: { ...s.sound.categories, [c.id]: v } })}
                      />
                    </div>
                    <Button size="sm" variant="ghost" className="mb-2" onClick={() => sound.play(c.test, { force: true })} sfx={false}>
                      Test
                    </Button>
                  </div>
                ))}
                <p className="mt-1 text-xs text-ink-soft">
                  This preview uses gentle procedurally generated sounds while the final sound pack is reviewed.
                </p>
              </div>
            </details>
          </div>
          <Toggle
            checked={s.haptics}
            onChange={(haptics) => s.set({ haptics })}
            label="Haptics"
            description="Little taps you can feel, where your device supports them."
          />
        </SectionCard>

        <SectionCard title="Experience" icon={<Accessibility size={18} />}>
          <Segmented<Experience>
            label="Experience"
            value={s.experience}
            onChange={(experience) => {
              s.set({ experience });
              toast({
                title: experience === 'simplified' ? 'Simplified mode on' : 'Standard mode on',
                body: experience === 'simplified' ? 'One task at a time, fewer things on screen.' : 'Everything’s back.',
                icon: <UiArt name={experience === 'simplified' ? 'target' : 'sprig'} />,
              });
            }}
            options={[
              { value: 'standard', label: 'Standard' },
              { value: 'simplified', label: 'Simplified' },
            ]}
          />
          <p className="mt-3 text-sm text-ink-soft">
            Simplified mode shows one task at a time, bigger timers, and fewer distractions. It’s an interface choice — not a
            diagnosis or treatment.
          </p>
          {/* tasks batch: the Bonus quests switch (once bonus quests are shown) */}
          {quests && <QuestSettings />}
        </SectionCard>

        {/* native (b4): the phone app's own Reminders section replaces the calendar one */}
        {native ? (
          NativeReminders && <NativeReminders />
        ) : (
        <SectionCard
          title="Reminders"
          icon={<Bell size={18} />}
          description="Tiny Coach can’t send notifications yet, but your calendar can give you a gentle daily nudge."
        >
          <CalendarReminder />
          <p className="mt-5 text-sm font-bold text-ink-soft">Notifications from Tiny Coach · coming soon</p>
          <Toggle
            checked={s.notifications.enabled}
            onChange={(enabled) => s.setNotifications({ enabled })}
            label="Allow gentle reminders"
            description="Saved for when the app can send them. Like “Ready for one small step today?”, never guilt."
          />
          {!s.notifications.enabled && (
            <p className="mt-2 text-sm text-ink-soft">Turn on gentle reminders to choose which ones you get and when.</p>
          )}
          {/* only shown while reminders are on (greyed "on" switches under an "off" master read as a bug) */}
          <div className={s.notifications.enabled ? '' : 'hidden'}>
            <Toggle checked={s.notifications.habitReminders} onChange={(habitReminders) => s.setNotifications({ habitReminders })} label="Habit reminders" />
            <Toggle checked={s.notifications.dailyCheckin} onChange={(dailyCheckin) => s.setNotifications({ dailyCheckin })} label="Daily check-in" />
            <Toggle checked={s.notifications.focusReminders} onChange={(focusReminders) => s.setNotifications({ focusReminders })} label="Focus reminders" />
            <div className="mt-2 grid grid-cols-2 gap-3">
              <TimeField label="Quiet from" value={s.notifications.quietStart} onChange={(quietStart) => s.setNotifications({ quietStart })} />
              <TimeField label="Quiet until" value={s.notifications.quietEnd} onChange={(quietEnd) => s.setNotifications({ quietEnd })} />
            </div>
            <div className="mt-3 flex items-center justify-between rounded-2xl bg-surface-2 p-3">
              <span className="font-semibold text-ink">At most per day</span>
              <Segmented<string>
                label="Maximum reminders per day"
                value={String(s.notifications.maxPerDay)}
                onChange={(v) => s.setNotifications({ maxPerDay: Number(v) })}
                options={[
                  { value: '1', label: '1' },
                  { value: '3', label: '3' },
                  { value: '5', label: '5' },
                ]}
              />
            </div>
          </div>
        </SectionCard>
        )}

        <SectionCard title="Time" icon={<Clock size={18} />} description="Your day resets at your chosen time, in your time zone.">
          <div className="space-y-3">
            <SelectField label="Time zone" value={s.timeZone} onChange={(timeZone) => s.set({ timeZone })}>
              {zones.map((z) => (
                <option key={z} value={z}>
                  {z.replace(/_/g, ' ')}
                </option>
              ))}
            </SelectField>
            <SelectField label="My day starts at" value={String(s.dayStartHour)} onChange={(v) => s.set({ dayStartHour: Number(v) })}>
              {[0, 1, 2, 3, 4, 5, 6].map((h) => (
                <option key={h} value={h}>
                  {h === 0 ? 'Midnight' : hourLabel(h)} {h > 0 ? '(night owl)' : ''}
                </option>
              ))}
            </SelectField>
            <div className="grid grid-cols-2 gap-3">
              <SelectField label="Bedtime" value={String(s.bedtimeHour)} onChange={(v) => s.set({ bedtimeHour: Number(v) })}>
                {HOURS.map((h) => (
                  <option key={h} value={h}>
                    {hourLabel(h)}
                  </option>
                ))}
              </SelectField>
              <SelectField label="Wake up" value={String(s.wakeHour)} onChange={(v) => s.set({ wakeHour: Number(v) })}>
                {HOURS.map((h) => (
                  <option key={h} value={h}>
                    {hourLabel(h)}
                  </option>
                ))}
              </SelectField>
            </div>
            <p className="text-sm text-ink-soft">Your companion naps around bedtime and wakes up with you.</p>
            <SleepPlaceSetting />
          </div>
        </SectionCard>

        <SectionCard title="Your data" icon={<Database size={18} />} description="Everything is stored on this device only.">
          <div className="space-y-1">
            <BackupRows />
            <LinkRow icon={<Sparkles size={20} />} label="Load demo data" description="Sample habits and progress to explore." onClick={() => setConfirm('demo')} />
            <LinkRow icon={<RefreshCcw size={20} />} label="Replay welcome" description="See the onboarding again." onClick={() => setConfirm('replay')} />
            {/* only while Little Sprouts (retired, D-098) still has saved data on this device */}
            <LegacySproutsRow />
            <LinkRow icon={<Trash2 size={20} />} label="Delete all data" description="Erase every Tiny Coach item on this device." onClick={() => setConfirm('delete')} />
          </div>
        </SectionCard>

        <SectionCard title="Help" icon={<LifeBuoy size={18} />}>
          {/* flavor pass (shell): the demo coach left the tab bar; it lives here (and in Today's brain dump) */}
          <LinkRow
            to="/coach"
            icon={<MessageCircleHeart size={20} />}
            label="Talk it through (demo, offline)"
            description={`Write to ${profile.petName || 'Mallow'} to break a task into steps or find a tiny habit. Nothing leaves this device.`}
          />
          <LinkRow to="/support" icon={<HeartHandshake size={20} />} label="Help & support" description="Answers, contact, and your requests." />
          <LinkRow to="/legal/index" icon={<FileText size={20} />} label="Privacy & legal" description="Policies and disclaimers." />
          <LinkRow to="/studio" icon={<Wand2 size={20} />} label="Design studio" description="Preview every companion stage and animation." />
        </SectionCard>

        <SectionCard title="About" icon={<Info size={18} />}>
          <p className="font-display text-lg font-semibold text-ink">Tiny Coach 0.1.0</p>
          <p className="text-sm text-ink-soft">
            Local preview build · No account · No analytics · Small steps, big growth.
            {profile.demo ? ' · Demo data loaded' : ''}
          </p>
        </SectionCard>
      </div>

      <Portal><Dialog
        open={confirm === 'delete'}
        onClose={() => setConfirm(null)}
        title="Delete everything?"
        actions={
          <>
            <Button
              variant="danger"
              block
              onClick={async () => {
                // native (b4): the phone app's own copies go too (storage copy, automatic backups, pending hellos)
                await useNativeSlots.getState().erase?.().catch(() => undefined);
                deleteAllLocalData();
                sealAppStorage(); // nothing in memory may write back before the reload
                window.location.assign('/welcome');
              }}
            >
              Delete all data
            </Button>
            <Button variant="ghost" block onClick={() => setConfirm(null)}>
              Cancel
            </Button>
          </>
        }
      >
        {native
          ? 'Everything Tiny Coach keeps on this phone will be erased: habits, progress, your companion, moods, chats and the automatic backups. Hellos stop. This can’t be undone — save a backup first if you want a copy.'
          : 'Everything Tiny Coach keeps on this device will be erased: habits, progress, your companion, moods and chats. This can’t be undone — save a backup first if you want a copy.'}
      </Dialog></Portal>

      <Portal><Dialog
        open={confirm === 'demo'}
        onClose={() => setConfirm(null)}
        title="Load demo data?"
        actions={
          <>
            <Button
              block
              onClick={() => {
                seedDemo();
                setConfirm(null);
                toast({ title: 'Demo loaded', body: 'Sample habits are ready. Your next check-in brings an evolution!', icon: <UiArt name="sparkles" /> });
                navigate('/');
              }}
            >
              Load demo
            </Button>
            <Button variant="ghost" block onClick={() => setConfirm(null)}>
              Cancel
            </Button>
          </>
        }
      >
        This replaces your current habits and progress with sample data.
      </Dialog></Portal>

      <Portal><Dialog
        open={confirm === 'replay'}
        onClose={() => setConfirm(null)}
        title="Replay the welcome?"
        actions={
          <>
            <Button
              block
              onClick={() => {
                // A read-only look back (OnboardingFlow's replay): you stay onboarded the whole time, so nothing can
                // lock you out or change your garden, and the tour ends back on Home.
                setConfirm(null);
                navigate('/welcome?replay=1');
              }}
            >
              Replay welcome
            </Button>
            <Button variant="ghost" block onClick={() => setConfirm(null)}>
              Cancel
            </Button>
          </>
        }
      >
        Your habits and progress stay exactly as they are.
      </Dialog></Portal>
    </Page>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-sm font-bold text-ink-soft">{label}</p>
      {children}
    </div>
  );
}

function SelectField({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-bold text-ink-soft">{label}</span>
      <select
        value={value}
        onChange={(e) => {
          sound.play('ui_tap_soft');
          onChange(e.target.value);
        }}
        className="min-h-12 w-full appearance-none rounded-2xl bg-surface-2 bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2212%22 height=%228%22><path d=%22M1 1l5 5 5-5%22 stroke=%22%2355665b%22 stroke-width=%222%22 fill=%22none%22 stroke-linecap=%22round%22/></svg>')] bg-[position:right_1rem_center] bg-no-repeat px-4 pr-10 font-semibold text-ink ring-1 ring-line"
      >
        {children}
      </select>
    </label>
  );
}

function TimeField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-bold text-ink-soft">{label}</span>
      <input
        type="time"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-12 w-full rounded-2xl bg-surface-2 px-4 font-semibold text-ink ring-1 ring-line"
      />
    </label>
  );
}
