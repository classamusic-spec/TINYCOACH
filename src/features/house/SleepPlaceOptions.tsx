/**
 * b10 (Mallow's house): the two places Mallow can sleep, as picture choices, each a drawn sticker over its words, the
 * same two in the same order everywhere (outside first, where it always slept):
 * - `kind="buttons"` (the question card): one tap chooses; the place in effect wears its mark when the card is opened
 *   to change it;
 * - `kind="radios"` (Settings): a radio group, one Tab stop, the arrow keys move the choice (WAI-ARIA radio pattern, as
 *   the design system's Segmented).
 * The chosen one has a thicker ring and a check, never color alone. Every choice is a 44 px+ target and its name is its
 * words (the art is decorative).
 */
import { useRef } from 'react';
import clsx from 'clsx';
import { Check } from 'lucide-react';
import { SleepPlaceArt } from '@/design-system/stickers/house';
import type { SleepPlace } from '@/game/rules/house';
import { sound } from '@/sound/soundEngine';
import { SLEEP_CHOICES, SLEEP_PLACE_LABEL } from './words';

const TILE =
  'relative flex min-h-11 w-full flex-col items-center gap-1 rounded-[1.25rem] px-2 pt-2.5 pb-2 text-center font-display text-[0.98rem] leading-tight font-semibold text-ink transition active:scale-[0.97]';
const ON = 'bg-[#e9f6da] ring-2 ring-[#5f9e3e] dark:bg-[#22392a] dark:ring-lime hc:bg-surface hc:ring-3 hc:ring-ink';
const OFF = 'bg-surface-2 ring-1 ring-line hover:bg-surface-3 dark:bg-surface-3 hc:ring-2 hc:ring-ink';

export function SleepPlaceOptions({
  kind,
  value,
  onChoose,
  label,
  art = 56,
}: {
  kind: 'buttons' | 'radios';
  /** The place marked as chosen (null: none marked, as when the card first asks). */
  value: SleepPlace | null;
  onChoose: (place: SleepPlace) => void;
  /** The group's accessible name ("Where Mallow sleeps"). */
  label: string;
  /** The pictures' size (px). */
  art?: number;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const chosen = Math.max(0, value ? SLEEP_CHOICES.indexOf(value) : 0);
  const radios = kind === 'radios';
  const move = (i: number) => {
    const n = (i + SLEEP_CHOICES.length) % SLEEP_CHOICES.length;
    onChoose(SLEEP_CHOICES[n]!);
    refs.current[n]?.focus();
  };
  return (
    <div role={radios ? 'radiogroup' : 'group'} aria-label={label} className="grid grid-cols-2 gap-2" data-sleep-choices={kind}>
      {SLEEP_CHOICES.map((place, i) => {
        const on = value === place;
        return (
          <button
            key={place}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            data-place={place}
            {...(radios
              ? {
                  role: 'radio',
                  'aria-checked': on,
                  tabIndex: i === chosen ? 0 : -1,
                  onKeyDown: (e: React.KeyboardEvent) => {
                    const to =
                      e.key === 'ArrowRight' || e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? SLEEP_CHOICES.length - 1 : null;
                    if (to === null) return;
                    e.preventDefault();
                    sound.play('ui_tap_soft');
                    move(to);
                  },
                }
              : value
                ? { 'aria-pressed': on }
                : {})}
            onClick={() => {
              sound.play(radios ? 'ui_tap_soft' : 'ui_tap_confirm');
              onChoose(place);
            }}
            className={clsx(TILE, on ? ON : OFF)}
          >
            <SleepPlaceArt place={place} size={art} />
            <span className="max-w-full break-words">{SLEEP_PLACE_LABEL[place]}</span>
            {on && (
              <span className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-[#5f9e3e] text-white ring-2 ring-surface dark:bg-lime dark:text-[#173022] hc:bg-ink hc:text-surface" aria-hidden>
                <Check size={14} strokeWidth={3} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
