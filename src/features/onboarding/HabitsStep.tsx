/**
 * First habits: up to three picks from suggestions tailored to the goals,
 * plus an optional habit written in your own words. Each pick says when it
 * fits and roughly how long it takes ("Morning · 1 min").
 * In a replay (Settings → Replay welcome) nothing is planted: the button just moves on.
 */
import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import clsx from 'clsx';
import { Check, Plus } from 'lucide-react';
import { Button, TextField } from '@/design-system';
import { HabitIcon } from '@/design-system/stickers/HabitIcon';
import { CATEGORY_META, HABIT_TEMPLATES } from '@/features/habits/catalog';
import { sound } from '@/sound/soundEngine';
import { haptic } from '@/design-system/haptics';
import { MAX_FIRST_HABITS, habitPickMeta } from './habitPicks';
import { Kicker, StepTitle } from './parts';

export function HabitsStep({
  options,
  picked,
  onPicked,
  custom,
  onCustom,
  onPlant,
  replay = false,
}: {
  options: string[];
  picked: string[];
  onPicked: (ids: string[]) => void;
  custom: string;
  onCustom: (v: string) => void;
  onPlant: () => void;
  /** A look back: your habits stay as they are, so the button only moves on. */
  replay?: boolean;
}) {
  const [writeOwn, setWriteOwn] = useState(custom.trim().length > 0);
  const [limitHint, setLimitHint] = useState(false);
  const count = picked.length + (custom.trim() ? 1 : 0);

  const toggle = (id: string) => {
    if (picked.includes(id)) {
      sound.play('ui_toggle_off');
      setLimitHint(false);
      onPicked(picked.filter((x) => x !== id));
      return;
    }
    if (count >= MAX_FIRST_HABITS) {
      sound.play('ui_error_gentle');
      haptic('light');
      setLimitHint(true);
      return;
    }
    sound.play('ui_toggle_on');
    haptic('light');
    onPicked([...picked, id]);
  };

  return (
    <>
      <Kicker>Your first tiny habits</Kicker>
      <StepTitle>Pick 1–3 tiny habits</StepTitle>
      <p className={clsx('mt-1 text-sm transition-colors', limitHint ? 'font-bold text-[#a0661a] dark:text-[#ffd27a]' : 'text-ink-soft')} aria-live="polite">
        {limitHint ? 'Three is plenty to start. Tiny is mighty.' : replay ? 'Your own habits stay just as they are.' : 'Start small. You can add more anytime.'}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {options.map((id) => {
          const t = HABIT_TEMPLATES.find((x) => x.id === id);
          if (!t) return null;
          const on = picked.includes(id);
          return (
            <button
              key={id}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(id)}
              className={clsx(
                'relative flex min-h-[3.9rem] items-center gap-2 rounded-[1.2rem] py-2 pr-4 pl-2 text-left ring-2 transition active:scale-[0.97]',
                on ? 'bg-[#eaf6dc] ring-[#7bc043] dark:bg-[#22382a] dark:ring-lime/70' : 'bg-surface-2 ring-transparent dark:bg-surface-3/60',
              )}
            >
              <span
                className="grid size-9 shrink-0 place-items-center rounded-xl"
                style={{ background: `${CATEGORY_META[t.category].color}55` }}
                aria-hidden
              >
                <HabitIcon emoji={t.emoji} size={28} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 block text-[0.82rem] leading-tight font-bold text-ink">{t.title}</span>
                <span className="mt-0.5 block text-[0.7rem] font-bold text-ink-faint">{habitPickMeta(t)}</span>
              </span>
              <AnimatePresence>
                {on && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    exit={{ scale: 0 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 20 }}
                    className="absolute -top-1.5 -right-1.5 grid size-6 place-items-center rounded-full bg-leaf text-white ring-2 ring-surface"
                    aria-hidden
                  >
                    <Check size={14} strokeWidth={3.5} />
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          );
        })}
      </div>
      {writeOwn ? (
        <TextField
          className="mt-3"
          label="Or write your own"
          placeholder="e.g. Feed the cat"
          value={custom}
          maxLength={80}
          autoFocus
          enterKeyHint="done"
          onChange={(e) => {
            const v = e.target.value;
            if (!custom.trim() && v.trim() && picked.length >= MAX_FIRST_HABITS) {
              setLimitHint(true);
              return;
            }
            onCustom(v);
          }}
        />
      ) : (
        <button
          type="button"
          onClick={() => setWriteOwn(true)}
          className="mt-2 flex min-h-11 items-center gap-1.5 rounded-full px-2 text-sm font-bold text-primary-strong hover:bg-surface-2"
        >
          <Plus size={16} /> Write your own
        </button>
      )}
      {replay ? (
        <Button block size="lg" className="mt-3" onClick={onPlant}>
          Next
        </Button>
      ) : (
        <Button block size="lg" className="mt-3" disabled={count === 0} onClick={onPlant}>
          {count === 0 ? 'Pick at least one' : `Plant ${count} habit${count === 1 ? '' : 's'}`}
        </Button>
      )}
    </>
  );
}
