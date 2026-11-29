/**
 * Shared onboarding building blocks: the floating card, kicker label,
 * and the simple form steps (about you, goals, experience).
 */
import { useIsPresent } from 'motion/react';
import clsx from 'clsx';
import { Check } from 'lucide-react';
import { Button, TextField, Toggle } from '@/design-system';
import { GOALS, type GoalId } from '@/stores/profileStore';
import type { Experience } from '@/stores/settingsStore';
import { sound } from '@/sound/soundEngine';
import { haptic } from '@/design-system/haptics';

export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  // Outgoing step cards must not take taps while they animate away (fast double-taps).
  const present = useIsPresent();
  return (
    <div
      inert={!present}
      style={present ? undefined : { pointerEvents: 'none' }}
      className={clsx(
        'pointer-events-auto mx-auto w-full max-w-md rounded-[2rem] bg-surface p-5 shadow-[0_24px_60px_-28px_rgba(20,40,30,0.55),0_1px_0_rgba(255,255,255,0.7)_inset] ring-1 ring-line backdrop-blur-xl sm:p-6 lg:max-w-none',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Kicker({ children }: { children: React.ReactNode }) {
  return <p className="text-[0.72rem] font-extrabold tracking-[0.12em] text-[#4b7a3a] uppercase dark:text-lime">{children}</p>;
}

export function StepTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-1 text-[1.6rem] leading-tight font-semibold text-ink">{children}</h2>;
}

export function YouStep({ value, onChange, onNext }: { value: string; onChange: (v: string) => void; onNext: () => void }) {
  const name = value.trim();
  return (
    <Card>
      <Kicker>About you</Kicker>
      <StepTitle>What should we call you?</StepTitle>
      <TextField
        className="mt-4"
        label="Your name"
        placeholder="e.g. Sam"
        value={value}
        maxLength={24}
        autoComplete="given-name"
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onNext();
        }}
        hint="Only used for friendly greetings. It stays on this device."
      />
      <div className="mt-5 flex gap-2">
        <Button variant="ghost" onClick={() => { onChange(''); onNext(); }}>
          Skip
        </Button>
        <Button block size="lg" onClick={onNext}>
          {name ? `Nice to meet you, ${name}!` : 'Continue'}
        </Button>
      </div>
    </Card>
  );
}

export function GoalsStep({ goals, onToggle, onSkip, onNext }: { goals: GoalId[]; onToggle: (g: GoalId) => void; onSkip: () => void; onNext: () => void }) {
  return (
    <Card>
      <Kicker>Your garden</Kicker>
      <StepTitle>What would feel good to grow?</StepTitle>
      <p className="mt-1 text-sm text-ink-soft">Pick any — we’ll suggest tiny habits to match.</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {GOALS.map((g) => {
          const on = goals.includes(g.id);
          return (
            <button
              key={g.id}
              type="button"
              aria-pressed={on}
              onClick={() => {
                sound.play(on ? 'ui_toggle_off' : 'ui_toggle_on');
                haptic('light');
                onToggle(g.id);
              }}
              className={clsx(
                'relative flex min-h-[3.6rem] items-center gap-2.5 rounded-[1.2rem] py-2 pr-2 pl-2.5 text-left ring-2 transition active:scale-[0.97]',
                on ? 'bg-[#eaf6dc] ring-[#7bc043] dark:bg-[#22382a] dark:ring-lime/70' : 'bg-surface-2 ring-transparent dark:bg-surface-3/60',
                g.id === 'easier' && 'col-span-2',
              )}
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/80 text-[1.25rem] leading-none dark:bg-white/10" aria-hidden>
                {g.emoji}
              </span>
              <span className="min-w-0 flex-1 text-[0.86rem] leading-tight font-bold text-ink">{g.label}</span>
              {on && (
                <span className="absolute -top-1.5 -right-1.5 grid size-6 place-items-center rounded-full bg-leaf text-white ring-2 ring-surface" aria-hidden>
                  <Check size={14} strokeWidth={3.5} />
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="mt-5 flex gap-2">
        <Button variant="ghost" onClick={onSkip}>
          Skip
        </Button>
        <Button block size="lg" onClick={onNext}>
          Continue
        </Button>
      </div>
    </Card>
  );
}

const EXPERIENCES = [
  { id: 'standard', emoji: '🌿', title: 'Standard', body: 'Your day at a glance, routines, and a cosy garden.' },
  { id: 'simplified', emoji: '🎯', title: 'Simplified', body: 'One task at a time, big buttons. An interface style, not a diagnosis.' },
] as const;

export function ExperienceStep({
  experience,
  onExperience,
  littleSprouts,
  onLittleSprouts,
  onNext,
}: {
  experience: Experience;
  onExperience: (e: Experience) => void;
  littleSprouts: boolean;
  onLittleSprouts: (v: boolean) => void;
  onNext: () => void;
}) {
  return (
    <Card>
      <Kicker>Your style</Kicker>
      <StepTitle>How should it feel?</StepTitle>
      <div className="mt-4 flex flex-col gap-2.5" role="radiogroup" aria-label="Experience">
        {EXPERIENCES.map((o) => {
          const on = experience === o.id;
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => {
                sound.play('ui_tap_soft');
                onExperience(o.id);
              }}
              className={clsx(
                'flex items-center gap-3 rounded-[1.3rem] p-3 text-left ring-2 transition active:scale-[0.98]',
                on ? 'bg-[#eaf6dc] ring-[#7bc043] dark:bg-[#22382a] dark:ring-lime/70' : 'bg-surface-2 ring-transparent dark:bg-surface-3/60',
              )}
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white/80 text-[1.45rem] dark:bg-white/10" aria-hidden>
                {o.emoji}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-lg leading-tight font-semibold text-ink">{o.title}</span>
                <span className="block text-sm text-ink-soft">{o.body}</span>
              </span>
              <span
                className={clsx('grid size-6 shrink-0 place-items-center rounded-full ring-2', on ? 'bg-leaf text-white ring-leaf' : 'ring-line')}
                aria-hidden
              >
                {on && <Check size={14} strokeWidth={3.5} />}
              </span>
            </button>
          );
        })}
        <Toggle
          checked={littleSprouts}
          onChange={onLittleSprouts}
          label="I’ll also play Little Sprouts with my child"
          description="A separate, parent-supervised game for ages 2–5."
        />
      </div>
      <Button block size="lg" className="mt-3" onClick={onNext}>
        Continue
      </Button>
    </Card>
  );
}
