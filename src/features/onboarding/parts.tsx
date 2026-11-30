/**
 * Shared onboarding building blocks: the one persistent card shell (it follows its content's height with a
 * spring), the step pane that swaps inside it, the kicker and heading, and the simple form steps
 * (about you, goals, experience).
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { motion, useIsPresent } from 'motion/react';
import clsx from 'clsx';
import { Check } from 'lucide-react';
import { Button, Chip, TextField, Toggle } from '@/design-system';
import { GOALS, PET_NAME_IDEAS, type GoalId } from '@/stores/profileStore';
import type { Experience } from '@/stores/settingsStore';
import { sound } from '@/sound/soundEngine';
import { haptic } from '@/design-system/haptics';
import { HEIGHT_SPRING, swapVariants, type SwapCustom } from './motion';
import { IconTile, type OnboardingIconName } from './icons';

/**
 * The card stays mounted for the whole flow; only its content swaps. Its height springs to the new content
 * (measured with a ResizeObserver), so a step change never flashes an empty island.
 */
export function CardShell({ children, calm, onHeight }: { children: ReactNode; calm: boolean; onHeight?: (h: number) => void }) {
  const inner = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  const report = useRef(onHeight);
  report.current = onHeight;
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const h = el.offsetHeight;
      setHeight(h);
      report.current?.(h);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <motion.div
      className="pointer-events-auto relative mx-auto w-full max-w-md overflow-hidden rounded-[2rem] bg-surface shadow-[0_24px_60px_-28px_rgba(20,40,30,0.55),0_1px_0_rgba(255,255,255,0.7)_inset] ring-1 ring-line lg:max-w-none"
      initial={false}
      animate={height === null ? undefined : { height }}
      transition={calm ? { duration: 0 } : HEIGHT_SPRING}
    >
      <div ref={inner} className="p-5 sm:p-6">
        {children}
      </div>
    </motion.div>
  );
}

/**
 * One step's content inside the shell. While it animates away it's inert, so a fast second tap can't hit the old
 * buttons (D-025). When it arrives after a step change, its heading takes focus (screen readers hear where they
 * are; keyboard users continue from there).
 */
export function StepPane({ children, custom, focusHeading, className }: { children: ReactNode; custom: SwapCustom; focusHeading: boolean; className?: string }) {
  const present = useIsPresent();
  const ref = useRef<HTMLDivElement>(null);
  const focusOnMount = useRef(focusHeading);
  useEffect(() => {
    if (!focusOnMount.current) return;
    ref.current?.querySelector<HTMLElement>('[data-step-heading]')?.focus({ preventScroll: true });
  }, []);
  return (
    <motion.div
      ref={ref}
      inert={!present}
      style={present ? undefined : { pointerEvents: 'none' }}
      custom={custom}
      variants={swapVariants}
      initial="enter"
      animate="center"
      exit="exit"
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function Kicker({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={clsx('text-[0.72rem] font-extrabold tracking-[0.12em] text-[#4b7a3a] uppercase dark:text-lime', className)}>{children}</p>;
}

/** The step's heading: balanced lines, and the focus target when the step changes. */
export function StepTitle({ children, className, level = 2, id }: { children: ReactNode; className?: string; level?: 1 | 2; id?: string }) {
  const Tag = level === 1 ? 'h1' : 'h2';
  return (
    <Tag id={id} data-step-heading tabIndex={-1} className={clsx('mt-1 text-[1.6rem] leading-tight font-semibold text-balance text-ink outline-none', className)}>
      {children}
    </Tag>
  );
}

/**
 * A one-line button label: shows the first option that fits the button, falling back to shorter ones (the last
 * one truncates). Buttons stay a single-line pill whatever the name or text size.
 */
export function FitLabel({ options }: { options: string[] }) {
  const ref = useRef<HTMLSpanElement>(null);
  const key = options.join('\u0000');
  const [pick, setPick] = useState({ key, i: 0 });
  const i = pick.key === key ? pick.i : 0;
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && el.scrollWidth > el.clientWidth + 1 && i < options.length - 1) setPick({ key, i: i + 1 });
  });
  return (
    <span ref={ref} className="min-w-0 truncate">
      {options[i]}
    </span>
  );
}

/** The suggested name when none is typed (D-049). */
export const DEFAULT_PET_NAME = 'Mallow';

/** "Bartholomew Alexandria" → "Bartholomew": buttons greet by first name and never wrap into a tall pill. */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? '';
}

export function YouStep({ value, onChange, onNext }: { value: string; onChange: (v: string) => void; onNext: () => void }) {
  const first = firstName(value);
  return (
    <form
      noValidate
      onSubmit={(e) => {
        // Enter / Go on the keyboard submits too.
        e.preventDefault();
        onNext();
      }}
    >
      <Kicker>About you</Kicker>
      <StepTitle>What should we call you?</StepTitle>
      <TextField
        className="mt-4"
        label="Your name"
        placeholder="e.g. Sam"
        value={value}
        maxLength={24}
        autoComplete="given-name"
        autoCapitalize="words"
        enterKeyHint="next"
        onChange={(e) => onChange(e.target.value)}
        hint="Only used for friendly greetings."
      />
      <div className="mt-5 flex gap-2">
        <Button
          variant="ghost"
          onClick={() => {
            onChange('');
            onNext();
          }}
        >
          Skip
        </Button>
        <Button type="submit" block size="lg" className="min-w-0">
          <FitLabel options={first ? [`Nice to meet you, ${first}!`, `Hi, ${first}!`, 'Nice to meet you!'] : ['Continue']} />
        </Button>
      </div>
    </form>
  );
}

export function NameStep({
  value,
  onType,
  onPick,
  onSubmit,
}: {
  value: string;
  onType: (v: string) => void;
  onPick: (name: string) => void;
  onSubmit: () => void;
}) {
  const petName = value.trim() || DEFAULT_PET_NAME;
  return (
    <form
      noValidate
      onSubmit={(e) => {
        // Enter / Go on the keyboard names it too.
        e.preventDefault();
        onSubmit();
      }}
    >
      <Kicker>Almost there</Kicker>
      <StepTitle>What will you call your companion?</StepTitle>
      <TextField
        className="mt-4"
        label="Companion name"
        placeholder={DEFAULT_PET_NAME}
        value={value}
        maxLength={20}
        autoComplete="off"
        autoCapitalize="words"
        enterKeyHint="go"
        onChange={(e) => onType(e.target.value)}
      />
      <div className="mt-3 flex flex-wrap gap-2">
        {PET_NAME_IDEAS.map((n) => (
          <Chip key={n} selected={value === n} onToggle={() => onPick(n)}>
            {n}
          </Chip>
        ))}
      </div>
      <Button type="submit" block size="lg" className="mt-5 min-w-0">
        <FitLabel options={[`Hello, ${petName}!`, 'Hello!']} />
      </Button>
    </form>
  );
}

const GOAL_ICON: Record<GoalId, OnboardingIconName> = {
  routines: 'routines',
  organized: 'organized',
  focus: 'focus',
  selfcare: 'selfcare',
  easier: 'easier',
};

/** Keep "self-care" on one line (non-breaking hyphen). */
const keepTogether = (label: string) => label.replace('self-care', 'self‑care');

export function GoalsStep({ goals, onToggle, onSkip, onNext }: { goals: GoalId[]; onToggle: (g: GoalId) => void; onSkip: () => void; onNext: () => void }) {
  return (
    <>
      <Kicker>Your garden</Kicker>
      <StepTitle>What would feel good to grow?</StepTitle>
      <p className="mt-1 text-sm text-ink-soft">Pick any. We’ll suggest tiny habits to match.</p>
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
              <IconTile name={GOAL_ICON[g.id]} />
              <span className="min-w-0 flex-1 text-[0.86rem] leading-tight font-bold text-ink">{keepTogether(g.label)}</span>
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
    </>
  );
}

const EXPERIENCES: { id: Experience; icon: OnboardingIconName; title: string; body: string }[] = [
  { id: 'standard', icon: 'standard', title: 'Standard', body: 'Your day at a glance, routines and a cozy garden.' },
  { id: 'simplified', icon: 'simplified', title: 'Simplified', body: 'One thing at a time, with bigger buttons. Switch any time.' },
];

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
  const radios = useRef<(HTMLButtonElement | null)[]>([]);
  const pick = (i: number) => {
    const o = EXPERIENCES[i];
    if (!o) return;
    sound.play('ui_tap_soft');
    onExperience(o.id);
  };
  return (
    <>
      <Kicker>Your style</Kicker>
      <StepTitle id="tc-experience-title">How should it feel?</StepTitle>
      <div className="mt-4 flex flex-col gap-2.5" role="radiogroup" aria-labelledby="tc-experience-title">
        {EXPERIENCES.map((o, i) => {
          const on = experience === o.id;
          return (
            <button
              key={o.id}
              ref={(el) => {
                radios.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              onClick={() => pick(i)}
              onKeyDown={(e) => {
                // Radio group keys: arrows move the choice (and focus) between the two styles.
                const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
                if (!step) return;
                e.preventDefault();
                const n = (i + step + EXPERIENCES.length) % EXPERIENCES.length;
                pick(n);
                radios.current[n]?.focus();
              }}
              className={clsx(
                'flex items-center gap-3 rounded-[1.3rem] p-3 text-left ring-2 transition active:scale-[0.98]',
                on ? 'bg-[#eaf6dc] ring-[#7bc043] dark:bg-[#22382a] dark:ring-lime/70' : 'bg-surface-2 ring-transparent dark:bg-surface-3/60',
              )}
            >
              <IconTile name={o.icon} size="lg" />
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
      </div>
      {/* Not one of the styles: its own switch, outside the radio group. */}
      <div className="mt-3 rounded-[1.3rem] bg-surface-2 px-3.5 dark:bg-surface-3/60">
        <Toggle
          checked={littleSprouts}
          onChange={onLittleSprouts}
          label="I’ll also play Little Sprouts with my child"
          description="A separate, parent-supervised game for ages 2–5."
        />
      </div>
      <Button block size="lg" className="mt-4" onClick={onNext}>
        Continue
      </Button>
    </>
  );
}
