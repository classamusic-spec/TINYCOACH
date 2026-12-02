/**
 * Onboarding's optional "What helps you?" step (calm batch; between the goals and the habit picks). Seven choices,
 * each with one literal line; pick any, or skip. "Continue" sets them (helps.ts `helpsPatch`): Calm mode, Simplified
 * mode, quieter sound, reminders, and the short-steps and timer preferences. "Skip" changes nothing. In a replay
 * (Settings → Replay welcome) the choices stay on the card and nothing is saved.
 */
import { useState } from 'react';
import clsx from 'clsx';
import { Check } from 'lucide-react';
import { Button } from '@/design-system';
import { haptic } from '@/design-system/haptics';
import { sound } from '@/sound/soundEngine';
import { usePrefs } from '@/stores/prefsStore';
import { useSettings } from '@/stores/settingsStore';
import { Kicker, StepTitle } from '@/features/onboarding/parts';
import { HELPS, HELPS_COPY as COPY, helpsFrom, helpsPatch, type HelpId, type HelpsState } from './helps';

/** What the step reads now (settings and the preferences store). */
export function currentHelps(): HelpsState {
  const s = useSettings.getState();
  const p = usePrefs.getState();
  return {
    calm: s.calm,
    experience: s.experience,
    sound: { master: s.sound.master, ambient: s.sound.ambient },
    remindersOn: s.notifications.enabled,
    shortSteps: p.shortSteps,
    timers: p.timers,
  };
}

/** Save a set of picks (only what changed is written). */
export function applyHelps(picked: readonly HelpId[]): void {
  const before = currentHelps();
  const next = helpsPatch(picked, before);
  const s = useSettings.getState();
  if (next.calm.lowStim !== before.calm.lowStim || next.calm.fewerSurprises !== before.calm.fewerSurprises) s.setCalm(next.calm);
  if (next.experience !== before.experience) s.set({ experience: next.experience });
  if (next.sound !== before.sound) s.setSound(next.sound);
  if (next.remindersOn !== before.remindersOn) s.setNotifications({ enabled: next.remindersOn });
  if (next.shortSteps !== before.shortSteps || next.timers !== before.timers) usePrefs.getState().setPrefs({ shortSteps: next.shortSteps, timers: next.timers });
}

export function HelpsStep({ replay, onDone }: { replay: boolean; onDone: () => void }) {
  const [picked, setPicked] = useState<HelpId[]>(() => helpsFrom(currentHelps()));
  const toggle = (id: HelpId) => {
    const on = picked.includes(id);
    sound.play(on ? 'ui_toggle_off' : 'ui_toggle_on');
    haptic('light');
    setPicked((p) => (on ? p.filter((x) => x !== id) : [...p, id]));
  };
  return (
    <>
      <Kicker>{COPY.kicker}</Kicker>
      <StepTitle>{COPY.title}</StepTitle>
      <p className="mt-1 text-sm text-ink-soft">{COPY.hint}</p>
      {/* (compact rows: the whole step, Continue included, fits a 390×664 phone) */}
      <div className="mt-2.5 flex flex-col gap-1" role="group" aria-label={COPY.title}>
        {HELPS.map((h) => {
          const on = picked.includes(h.id);
          return (
            <button
              key={h.id}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(h.id)}
              className={clsx(
                'flex min-h-11 items-center gap-2.5 rounded-[1.1rem] py-1 pr-2.5 pl-2 text-left ring-2 transition active:scale-[0.98]',
                on ? 'bg-[#eaf6dc] ring-[#7bc043] dark:bg-[#22382a] dark:ring-lime/70 hc:ring-ink' : 'bg-surface-2 ring-transparent dark:bg-surface-3/60',
              )}
            >
              <span
                className={clsx('grid size-6 shrink-0 place-items-center rounded-full ring-2', on ? 'bg-leaf text-white ring-leaf hc:bg-ink hc:ring-ink' : 'ring-line')}
                aria-hidden
              >
                {on && <Check size={14} strokeWidth={3.5} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[0.92rem] leading-tight font-bold text-ink">{h.label}</span>
                <span className="block text-[0.8rem] leading-snug text-ink-soft">{h.body}</span>
              </span>
            </button>
          );
        })}
      </div>
      {replay && <p className="mt-2 text-xs font-semibold text-ink-soft">{COPY.replay}</p>}
      <div className="mt-3 flex gap-2">
        <Button variant="ghost" onClick={onDone}>
          {COPY.skip}
        </Button>
        <Button
          block
          size="lg"
          onClick={() => {
            if (!replay) applyHelps(picked);
            onDone();
          }}
        >
          {COPY.next}
        </Button>
      </div>
    </>
  );
}
