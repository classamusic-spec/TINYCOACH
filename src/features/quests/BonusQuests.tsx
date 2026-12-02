/**
 * The "Bonus quests" card on Today (tasks batch, 2026-12-01): three optional micro-quests for the day, each about a
 * minute, in a small card that stays closed until it is opened (and remembers). Loaded lazily (BonusQuestsSlot.tsx),
 * at the end of Today, so it never moves anything above it.
 *
 * - Done: one tap on a quest's check. It is a tiny step (services/quests.ts): small XP once, the day counts, and the
 *   day's first step packs Mallow's bag. The toast's Undo, or a second tap, takes it back.
 * - Swap: up to three a day, each brings in the day's next quest. No pressure, no countdown, nothing "missed".
 * - "Hide bonus quests" hides the card (Settings → Experience brings it back; the toast offers Undo).
 * Calm mode's low stimulation plays the softest sound; reduced motion fades instead of sliding.
 */
import { useId } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import clsx from 'clsx';
import { ChevronDown, Shuffle } from 'lucide-react';
import { haptic, toast } from '@/design-system';
import { HabitIcon, habitToastIcon } from '@/design-system/stickers/HabitIcon';
import { QUEST_XP } from '@/game/rules/economy';
import { questById, type Quest } from '@/game/rules/questPool';
import { QUEST_SWAPS_PER_DAY, QUESTS_PER_DAY, questKey, questsFor, swapQuest, swapsLeft } from '@/game/rules/quests';
import { completeQuest, undoQuest } from '@/game/services/quests';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { BigCheck } from '@/features/home/TodayBits';
import { questLine } from '@/features/home/lines/tasks';
import { sound } from '@/sound/soundEngine';
import { useProgress } from '@/stores/progressStore';
import { useQuests } from '@/stores/questStore';
import { useSettings } from '@/stores/settingsStore';
import type { DateKey } from '@/utils/time';

/** Calm mode's low stimulation (settings.calm, added by the calm batch); false until it exists. */
const useLowStim = () => useSettings((s) => (s as { calm?: { lowStim?: boolean } }).calm?.lowStim ?? false);

/** The swap rule in plain words (no countdown): what you can still do today, or that new quests come tomorrow. */
function swapNote(left: number): string {
  if (left >= QUEST_SWAPS_PER_DAY) return `You can swap up to ${QUEST_SWAPS_PER_DAY} a day.`;
  if (left > 0) return `You can swap ${left} more today.`;
  return 'That’s all the swaps for today. New quests come tomorrow.';
}

/** Say a line once no other reply is showing (never over one: D-087's chip shares the toast lane). */
function sayWhenFree(text: string, tries = 0): void {
  const line = usePetLineStore.getState();
  if (line.text && !line.ambient && tries < 40) {
    window.setTimeout(() => sayWhenFree(text, tries + 1), 250);
    return;
  }
  line.say(text);
}

export default function BonusQuests({ day }: { day: DateKey }) {
  const hidden = useQuests((s) => s.hidden);
  const open = useQuests((s) => s.open);
  const savedDay = useQuests((s) => s.day);
  const slots = useQuests((s) => s.slots);
  const swaps = useQuests((s) => s.swaps);
  const seed = useProgress((s) => s.deckSeed);
  const awards = useProgress((s) => s.awards);
  const reduce = useReducedMotion();
  const lowStim = useLowStim();
  const headId = useId();
  const bodyId = useId();
  if (hidden) return null;

  const ids = questsFor({ day: savedDay, slots }, seed, day);
  const quests = ids.map(questById).filter((q): q is Quest => !!q);
  const done = (q: Quest) => !!awards[questKey(day, q.id)];
  const doneCount = quests.filter(done).length;
  const left = swapsLeft({ day: savedDay, swaps }, day);

  const toggleOpen = () => {
    sound.play(open ? 'ui_toggle_off' : 'ui_toggle_on');
    useQuests.getState().setOpen(!open);
  };

  const finish = (q: Quest) => {
    if (!completeQuest(q.id, day)) return;
    sound.play(lowStim ? 'ui_toggle_on' : 'success_soft_chime');
    haptic('success');
    sayWhenFree(questLine());
    toast({
      title: `+${QUEST_XP} XP · Bonus quest done`,
      body: q.text,
      icon: habitToastIcon(q.emoji),
      actionLabel: 'Undo',
      onAction: () => {
        if (undoQuest(q.id, day)) sound.play('habit_undo');
      },
    });
  };

  const uncheck = (q: Quest) => {
    if (!undoQuest(q.id, day)) return;
    sound.play('habit_undo');
    haptic('light');
  };

  const swap = (slot: number) => {
    sound.play('ui_tap_soft');
    haptic('light');
    useQuests.getState().apply((d) => swapQuest(d, seed, day, slot));
  };

  const hide = () => {
    sound.play('ui_toggle_off');
    useQuests.getState().setHidden(true);
    toast({
      title: 'Bonus quests are hidden',
      body: 'Turn them on again in Settings → Experience.',
      icon: habitToastIcon('✨'),
      actionLabel: 'Undo',
      onAction: () => useQuests.getState().setHidden(false),
    });
  };

  return (
    <section
      aria-labelledby={headId}
      className="mt-1 rounded-[1.45rem] bg-[linear-gradient(160deg,#fff8e3,#fdf0cc)] ring-1 ring-[#f1dc9f] dark:bg-[linear-gradient(160deg,#322b17,#282213)] dark:ring-[#4d4220] hc:ring-2 hc:ring-ink"
    >
      <h3 className="m-0">
        <button
          id={headId}
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={toggleOpen}
          className="flex min-h-14 w-full items-center gap-3 rounded-[1.45rem] px-3.5 py-2 text-left"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white/80 dark:bg-white/10" aria-hidden>
            <HabitIcon emoji="✨" size={30} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-[1.05rem] leading-tight font-semibold text-ink">Bonus quests</span>
            <span className="block text-[0.76rem] font-bold text-ink-soft">
              {doneCount >= QUESTS_PER_DAY ? 'All 3 done today' : `${doneCount} of ${QUESTS_PER_DAY} done · just for fun`}
            </span>
          </span>
          <ChevronDown size={20} className={clsx('shrink-0 text-ink-soft transition-transform', open && 'rotate-180')} aria-hidden />
        </button>
      </h3>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={bodyId}
            key="body"
            initial={reduce || lowStim ? { opacity: 0 } : { opacity: 0, height: 0 }}
            animate={reduce || lowStim ? { opacity: 1 } : { opacity: 1, height: 'auto' }}
            exit={reduce || lowStim ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <div className="px-3 pb-3">
              <p className="px-0.5 pb-2 text-[0.8rem] text-ink-soft">Three tiny extras, about a minute each. Do any of them, all, or none.</p>
              <ul className="flex flex-col gap-2">
                {quests.map((q, slot) => {
                  const isDone = done(q);
                  return (
                    <li key={q.id} className="flex items-center gap-2 rounded-[1.1rem] bg-white/85 py-1 pr-1 pl-2.5 dark:bg-white/5 hc:ring-1 hc:ring-ink">
                      <HabitIcon emoji={q.emoji} size={32} />
                      <p className={clsx('min-w-0 flex-1 text-[0.9rem] leading-snug font-semibold', isDone ? 'text-ink-soft line-through decoration-[#7bc043]/70 decoration-2' : 'text-ink')}>
                        {q.text}
                      </p>
                      {!isDone && left > 0 && (
                        <button
                          type="button"
                          onClick={() => swap(slot)}
                          aria-label={`Swap: ${q.text}`}
                          className="flex min-h-11 shrink-0 items-center gap-1 rounded-full px-2.5 text-[0.78rem] font-bold text-ink-soft transition hover:bg-surface-2 active:scale-95"
                        >
                          <Shuffle size={15} aria-hidden /> Swap
                        </button>
                      )}
                      <BigCheck
                        done={isDone}
                        size={40}
                        label={isDone ? `Uncheck: ${q.text}` : `Mark done: ${q.text}`}
                        onClick={() => (isDone ? uncheck(q) : finish(q))}
                      />
                    </li>
                  );
                })}
              </ul>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 px-0.5">
                <span className="text-[0.76rem] font-bold text-ink-soft">{swapNote(left)}</span>
                <button
                  type="button"
                  onClick={hide}
                  className="min-h-11 rounded-full px-2 text-[0.8rem] font-bold text-ink-soft transition hover:bg-white/60 dark:hover:bg-white/10"
                >
                  Hide bonus quests
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
