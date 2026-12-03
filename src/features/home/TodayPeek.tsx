/**
 * b4/home (retention 4): the Today sheet's one-row peek on phones. At rest the sheet shows its handle and only the next
 * tiny step: its sticker, "Next tiny step" and its title, and the big check (one tap completes it, exactly as on the
 * full card). A tap on the row's words opens the whole sheet (so does the handle, a pull up, or the keyboard). With
 * nothing left to do the row says so plainly instead. Numbers (XP, Dewdrops) appear only once a step is done.
 */
import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { HabitIcon } from '@/design-system/stickers/HabitIcon';
import { BigCheck } from './TodayBits';
import { StagePortrait } from './StagePortrait';
import { TODAY_OPEN_EVENT } from './homeLayout';

/** Open the whole Today sheet (HomeScreen listens). */
export const openTodaySheet = () => window.dispatchEvent(new Event(TODAY_OPEN_EVENT));

const ROW =
  'relative flex items-center gap-3 rounded-[1.4rem] bg-[linear-gradient(160deg,#ecf8dc,#d5efb9)] py-1.5 pr-1 pl-2 shadow-[0_12px_26px_-20px_rgba(47,94,42,0.7),0_1px_0_rgba(255,255,255,0.8)_inset] ring-1 ring-[#c4e3a4] dark:bg-[linear-gradient(160deg,#25402d,#1c3123)] dark:shadow-none dark:ring-[#335239] hc:bg-surface hc:ring-2 hc:ring-ink';

/** The words of a peek row: a small label over the title (two lines at most). A tap opens the sheet (the handle is its keyboard way). */
function Words({ label, title, sub }: { label: string; title: string; sub?: string }) {
  return (
    <div className="min-w-0 flex-1 cursor-pointer py-1" onClick={openTodaySheet}>
      <p className="text-[0.74rem] leading-tight font-extrabold text-[#447334] dark:text-lime hc:text-ink">{label}</p>
      {/* (a long title, or larger text, wraps to a second line rather than being cut short) */}
      <p className="line-clamp-2 font-display text-[1.08rem] leading-snug font-semibold break-words text-ink">{title}</p>
      {sub && <p className="truncate text-[0.8rem] leading-snug font-semibold text-ink-soft">{sub}</p>}
    </div>
  );
}

/** The next tiny step, checkable in one tap. `held`: just done, shown checked for a moment before the next one. */
export function PeekStep({
  id,
  emoji,
  title,
  held,
  onDone,
}: {
  id: string;
  emoji: string;
  title: string;
  held: boolean;
  onDone: (el: HTMLElement) => void;
}) {
  const reduce = useReducedMotion();
  return (
    <section id="tc-next-step" aria-label="Your next tiny step" data-peek="" inert={held ? true : undefined} className={ROW}>
      <motion.div
        key={id}
        className="flex min-w-0 flex-1 items-center gap-3"
        initial={reduce || held ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
      >
        <span className="grid size-12 shrink-0 place-items-center rounded-[1.05rem] bg-white/75 shadow-[0_6px_14px_-10px_rgba(47,94,42,0.8)] dark:bg-white/10" aria-hidden>
          <HabitIcon emoji={emoji} size={38} />
        </span>
        <Words label="Next tiny step" title={title} />
      </motion.div>
      <BigCheck
        done={held}
        size={46}
        label={`Complete ${title}`}
        className="bg-white shadow-[0_8px_20px_-10px_rgba(47,94,42,0.8)] dark:bg-[#2f5238] dark:text-lime"
        onClick={(e) => onDone(e.currentTarget)}
      />
    </section>
  );
}

/** A plain row instead of a step: everything done, nothing due, or no habit yet (with its one action). */
export function PeekNote({ stage, title, sub, action }: { stage: number; title: string; sub?: string; action?: ReactNode }) {
  return (
    <section aria-label="Today" data-peek="" className={ROW}>
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-white/75 dark:bg-white/10" aria-hidden>
        <StagePortrait stage={Math.max(1, stage)} size={40} />
      </span>
      <Words label="Today" title={title} sub={sub} />
      {action}
    </section>
  );
}
