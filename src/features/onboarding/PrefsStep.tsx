/**
 * Reminders & comfort: a reminder preference (saved only — delivery comes
 * with a future update) and quick comfort switches.
 */
import clsx from 'clsx';
import { Button, Toggle } from '@/design-system';
import { useSettings } from '@/stores/settingsStore';
import { sound } from '@/sound/soundEngine';
import { haptic } from '@/design-system/haptics';
import { Card, Kicker, StepTitle } from './parts';

const REMINDER_TIMES = [
  { id: '08:30', label: 'Morning', emoji: '🌅' },
  { id: '12:30', label: 'Midday', emoji: '🌤️' },
  { id: '19:00', label: 'Evening', emoji: '🌙' },
];

function ComfortTile({ emoji, label, on, onToggle }: { emoji: string; label: string; on: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => {
        sound.play(on ? 'ui_toggle_off' : 'ui_toggle_on');
        haptic('light');
        onToggle();
      }}
      className={clsx(
        'flex min-h-[4.5rem] flex-col items-center justify-center gap-1 rounded-[1.15rem] px-1 py-2 text-center ring-2 transition active:scale-[0.96]',
        on ? 'bg-[#eaf6dc] ring-[#7bc043] dark:bg-[#22382a] dark:ring-lime/70' : 'bg-surface-2 ring-transparent dark:bg-surface-3/60',
      )}
    >
      <span className="text-[1.3rem] leading-none" aria-hidden>
        {emoji}
      </span>
      <span className="text-[0.76rem] leading-tight font-bold text-ink">{label}</span>
      <span className={clsx('text-[0.62rem] font-extrabold tracking-wide uppercase', on ? 'text-[#3f7a2a] dark:text-lime' : 'text-ink-faint')} aria-hidden>
        {on ? 'On' : 'Off'}
      </span>
    </button>
  );
}

export function PrefsStep({ onNext }: { onNext: () => void }) {
  const s = useSettings();
  const reminder = s.notifications.reminderTime ?? '09:00';
  return (
    <Card>
      <Kicker>Make it comfy</Kicker>
      <StepTitle>Reminders & comfort</StepTitle>
      <p className="mt-1 text-sm text-ink-soft">All optional. Change anything later in Settings.</p>
      <div className="mt-3 rounded-[1.4rem] bg-surface-2 px-3.5 dark:bg-surface-3/60">
        <Toggle
          checked={s.notifications.enabled}
          onChange={(v) => s.setNotifications({ enabled: v })}
          label="Gentle reminders"
          description="A soft nudge, never a nag. Saved now — reminders arrive in a future update."
        />
        {s.notifications.enabled && (
          <div className="flex gap-2 pb-3" role="radiogroup" aria-label="Reminder time">
            {REMINDER_TIMES.map((t) => {
              const on = reminder === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => {
                    sound.play('ui_tap_soft');
                    s.setNotifications({ reminderTime: t.id });
                  }}
                  className={clsx(
                    'flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full text-[0.82rem] font-bold transition',
                    on ? 'bg-forest text-cream dark:bg-lime dark:text-forest' : 'bg-surface text-ink ring-1 ring-line',
                  )}
                >
                  <span aria-hidden>{t.emoji}</span> {t.label}
                </button>
              );
            })}
          </div>
        )}
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <ComfortTile emoji="🔔" label="Sounds" on={!s.sound.muted} onToggle={() => s.setSound({ muted: !s.sound.muted })} />
        <ComfortTile emoji="🎶" label="Garden music" on={s.sound.ambient} onToggle={() => s.setSound({ ambient: !s.sound.ambient })} />
        <ComfortTile emoji="📳" label="Haptics" on={s.haptics} onToggle={() => s.set({ haptics: !s.haptics })} />
        <ComfortTile emoji="🍃" label="Calm motion" on={s.motion === 'reduced'} onToggle={() => s.set({ motion: s.motion === 'reduced' ? 'system' : 'reduced' })} />
        <ComfortTile emoji="🔍" label="Larger text" on={s.textScale > 1} onToggle={() => s.set({ textScale: s.textScale > 1 ? 1 : 1.15 })} />
        <ComfortTile emoji="◐" label="High contrast" on={s.highContrast} onToggle={() => s.set({ highContrast: !s.highContrast })} />
      </div>
      <div className="mt-4 flex gap-2">
        <Button variant="ghost" onClick={onNext}>
          Skip
        </Button>
        <Button block size="lg" onClick={onNext}>
          Looks good
        </Button>
      </div>
    </Card>
  );
}
