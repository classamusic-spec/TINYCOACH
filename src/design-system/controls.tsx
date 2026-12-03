/**
 * Small accessible controls: IconButton, Chip, Toggle, Slider, Segmented,
 * TextField, Pill. All meet the 44px adult touch-target minimum.
 */
import { forwardRef, useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import clsx from 'clsx';
import { sound } from '@/sound/soundEngine';
import { haptic } from './haptics';

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  tone?: 'glass' | 'surface' | 'plain' | 'primary';
  size?: 'sm' | 'md' | 'lg';
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, tone = 'glass', size = 'md', className, children, onClick, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      className={clsx(
        'inline-flex shrink-0 items-center justify-center rounded-full transition active:scale-[0.92]',
        size === 'sm' && 'size-11',
        size === 'md' && 'size-12',
        size === 'lg' && 'size-14',
        tone === 'glass' && 'glass text-ink',
        tone === 'surface' && 'bg-surface text-ink shadow-sm ring-1 ring-line',
        tone === 'plain' && 'text-ink-soft hover:bg-surface-2',
        tone === 'primary' && 'bg-primary-strong text-on-primary shadow-md',
        className,
      )}
      onClick={(e) => {
        sound.play('ui_tap_soft');
        haptic('light');
        onClick?.(e);
      }}
      {...rest}
    >
      {children}
    </button>
  );
});

export function Chip({
  selected,
  onToggle,
  children,
  icon,
  className,
}: {
  selected: boolean;
  onToggle: () => void;
  children: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => {
        sound.play(selected ? 'ui_toggle_off' : 'ui_toggle_on');
        haptic('light');
        onToggle();
      }}
      className={clsx(
        'inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[0.95rem] font-semibold transition active:scale-[0.96]',
        selected
          ? 'bg-forest text-cream shadow-[0_6px_16px_-8px_rgba(36,75,58,0.8)] dark:bg-lime dark:text-forest'
          : 'bg-surface text-ink ring-1 ring-line hover:bg-surface-2',
        className,
      )}
    >
      {icon}
      {children}
    </button>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className={clsx('flex min-h-14 items-center justify-between gap-4 py-2', disabled && 'opacity-50')}>
      <label htmlFor={id} className="flex-1 cursor-pointer">
        <span className="block font-semibold text-ink">{label}</span>
        {description && <span className="mt-0.5 block text-sm text-ink-soft">{description}</span>}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => {
          sound.play(checked ? 'ui_toggle_off' : 'ui_toggle_on');
          haptic('light');
          onChange(!checked);
        }}
        // b4 r3 (arc): the touch target is 52 × 44 (the switch is still drawn 52 × 32 inside it, with its focus ring)
        className="group grid h-11 w-[3.25rem] shrink-0 place-items-center rounded-full focus-visible:outline-0"
      >
        <span
          aria-hidden
          className={clsx(
            'relative h-8 w-[3.25rem] rounded-full transition-colors duration-200 group-focus-visible:outline-3 group-focus-visible:outline-offset-3 group-focus-visible:outline-focus',
            checked ? 'bg-primary' : 'bg-surface-3 ring-1 ring-line',
          )}
        >
          <span
            className={clsx(
              'absolute top-1 left-1 size-6 rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.25)] transition-transform duration-200 [transition-timing-function:var(--ease-spring)]',
              checked && 'translate-x-[1.25rem]',
            )}
          />
        </span>
      </button>
    </div>
  );
}

export function Slider({
  value,
  onChange,
  min = 0,
  max = 1,
  step = 0.05,
  label,
  format,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label: string;
  format?: (v: number) => string;
}) {
  const id = useId();
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="py-2">
      <div className="mb-2 flex items-center justify-between">
        <label htmlFor={id} className="font-semibold text-ink">
          {label}
        </label>
        <span className="tabular text-sm text-ink-soft">{format ? format(value) : `${Math.round(pct)}%`}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="tc-range h-11 w-full cursor-pointer appearance-none bg-transparent"
        style={{ ['--pct' as string]: `${pct}%` }}
      />
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  grid,
}: {
  value: T;
  options: { value: T; label: string; icon?: ReactNode }[];
  onChange: (v: T) => void;
  label: string;
  /** b4 r3 (arc): two options a row, for a narrow panel (every option shows and none scrolls sideways at any text size). */
  grid?: boolean;
}) {
  // A radio group: one Tab stop (the chosen option), arrow keys move the choice and focus with it, Home/End jump
  // to the ends, and the arrows wrap around (WAI-ARIA radio group pattern).
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const chosen = Math.max(0, options.findIndex((o) => o.value === value));
  const choose = (i: number) => {
    const n = (i + options.length) % options.length;
    sound.play('ui_tap_soft');
    onChange(options[n]!.value);
    refs.current[n]?.focus();
  };
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={clsx('gap-1 bg-surface-2 p-1 ring-1 ring-line', grid ? 'grid grid-cols-2 rounded-[1.625rem]' : 'no-scrollbar flex overflow-x-auto rounded-full')}
    >
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          tabIndex={i === chosen ? 0 : -1}
          onKeyDown={(e) => {
            const to =
              e.key === 'ArrowRight' || e.key === 'ArrowDown'
                ? i + 1
                : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
                  ? i - 1
                  : e.key === 'Home'
                    ? 0
                    : e.key === 'End'
                      ? options.length - 1
                      : null;
            if (to === null) return;
            e.preventDefault();
            choose(to);
          }}
          onClick={() => {
            sound.play('ui_tap_soft');
            onChange(o.value);
          }}
          className={clsx(
            // grow to share the track, never shrink below the label (larger text scrolls instead of clipping)
            'flex min-h-11 items-center justify-center gap-1.5 rounded-full text-sm font-bold whitespace-nowrap transition',
            grid ? 'min-w-0 px-2' : 'min-w-11 flex-[1_0_auto] px-3',
            // the selected chip must stand out from the track in every theme (dark: lighter tile + green ring)
            value === o.value
              ? 'bg-surface text-ink shadow-sm dark:bg-surface-3 dark:ring-1 dark:ring-primary/70 hc:ring-2 hc:ring-ink'
              : 'text-ink-soft hover:text-ink',
          )}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}

export const TextField = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }
>(function TextField({ label, hint, className, id, ...rest }, ref) {
  const auto = useId();
  const fieldId = id ?? auto;
  return (
    <div className={className}>
      <label htmlFor={fieldId} className="mb-1.5 block text-sm font-bold text-ink-soft">
        {label}
      </label>
      <input
        ref={ref}
        id={fieldId}
        className="min-h-13 w-full rounded-2xl bg-surface px-4 py-3 text-base text-ink ring-1 ring-line outline-none transition placeholder:text-ink-faint focus:ring-2 focus:ring-primary"
        {...rest}
      />
      {hint && <p className="mt-1.5 text-sm text-ink-soft">{hint}</p>}
    </div>
  );
});

export function Pill({ children, className, title }: { children: ReactNode; className?: string; title?: string }) {
  return (
    <span
      title={title}
      className={clsx(
        'inline-flex h-10 items-center gap-1.5 rounded-full px-3 font-display text-[0.95rem] font-semibold',
        className,
      )}
    >
      {children}
    </span>
  );
}
