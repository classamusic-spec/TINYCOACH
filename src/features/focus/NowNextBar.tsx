/**
 * Now / Next / Later (focus batch): a compact segmented header over Today's list, so the day's shape is visible at
 * a glance. All is the default (the list as it always was); a segment filters the list, and each shows how many
 * tasks are still to do there. A radio group: one Tab stop, arrow keys move the choice.
 */
import { useRef } from 'react';
import clsx from 'clsx';
import { sound } from '@/sound/soundEngine';
import type { DayBucket, DayFilter } from './nowNext';

const SEGMENTS: { value: DayFilter; label: string; long: string }[] = [
  { value: 'all', label: 'All', long: 'All of today' },
  { value: 'now', label: 'Now', long: 'Now, this part of the day' },
  { value: 'next', label: 'Next', long: 'Next part of the day' },
  { value: 'later', label: 'Later', long: 'Later today' },
  { value: 'anytime', label: 'Anytime', long: 'Anytime today' },
];

export function NowNextBar({ value, counts, onChange }: { value: DayFilter; counts: Record<DayBucket, number>; onChange: (v: DayFilter) => void }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const chosen = Math.max(0, SEGMENTS.findIndex((s) => s.value === value));
  const choose = (i: number) => {
    const n = (i + SEGMENTS.length) % SEGMENTS.length;
    sound.play('ui_tap_soft');
    onChange(SEGMENTS[n]!.value);
    refs.current[n]?.focus();
  };
  return (
    <div role="radiogroup" aria-label="Show tasks for" className="no-scrollbar flex gap-0.5 overflow-x-auto rounded-full bg-surface-2 p-1 ring-1 ring-line dark:bg-surface-3">
      {SEGMENTS.map((s, i) => {
        const on = value === s.value;
        const n = s.value === 'all' ? null : counts[s.value];
        return (
          <button
            key={s.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={n === null ? s.long : `${s.long}: ${n} to do`}
            tabIndex={i === chosen ? 0 : -1}
            onKeyDown={(e) => {
              const to = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? SEGMENTS.length - 1 : null;
              if (to === null) return;
              e.preventDefault();
              choose(to);
            }}
            onClick={() => {
              sound.play('ui_tap_soft');
              onChange(s.value);
            }}
            className={clsx(
              'flex min-h-11 min-w-11 flex-[1_0_auto] items-center justify-center gap-1 rounded-full px-1.5 text-[0.84rem] font-bold whitespace-nowrap transition',
              on ? 'bg-surface text-ink shadow-sm dark:bg-surface-2 dark:ring-1 dark:ring-primary/70 hc:ring-2 hc:ring-ink' : 'text-ink-soft hover:text-ink',
            )}
          >
            {s.label}
            {n !== null && (
              <span
                aria-hidden
                className={clsx(
                  'tabular grid min-w-5 place-items-center rounded-full px-1 text-[0.72rem] leading-5 font-extrabold',
                  n > 0 ? 'bg-[#dff0c9] text-[#2f6420] dark:bg-[#2c4a33] dark:text-lime' : 'bg-transparent text-ink-soft',
                )}
              >
                {n}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
