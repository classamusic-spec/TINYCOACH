/**
 * Small, tactile building blocks of the Today sheet: the Sunbeam trail
 * (5 tiny steps → a postcard), reward chips, and the big squishy check.
 */
import { motion, useReducedMotion } from 'motion/react';
import clsx from 'clsx';
import { DewdropIcon, LeafXpIcon, SunbeamIcon } from '@/design-system';
import { SUNBEAM_GOAL } from '@/game/rules/economy';
import { sunbeamTripStatus } from '@/game/services/expeditions';
import { useExpeditions } from '@/stores/expeditionStore';
import type { DateKey } from '@/utils/time';
// flavor pass (shell): Dewdrops show with the wardrobe, from the third day showed up (features/disclosure)
import { useShown } from '@/features/disclosure/unlocks';

/** The done fill is the middle of ctaGreen (cta.ts): the white tick reads at ≈5.4:1 (was #5fb04a, ≈2.7:1). */
export function CheckCircle({ done, size = 48, color = '#337745' }: { done: boolean; size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <circle
        cx="24"
        cy="24"
        r="21"
        fill={done ? color : 'transparent'}
        stroke={done ? color : 'currentColor'}
        strokeWidth="3"
        // unchecked ring ≥ 3:1 against its tile in light, dark and high contrast (WCAG 1.4.11; 0.3 was 1.8:1)
        opacity={done ? 1 : 0.55}
      />
      {done && <ellipse cx="16.5" cy="13.5" rx="6" ry="3.2" transform="rotate(-32 16.5 13.5)" fill="#fff" opacity="0.38" />}
      <motion.path
        d="M14 25 L21 32 L35 17"
        fill="none"
        stroke="#fff"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={false}
        animate={{ pathLength: done ? 1 : 0, opacity: done ? 1 : 0 }}
        transition={{ duration: 0.32, ease: 'easeOut' }}
      />
    </svg>
  );
}

export function PostcardIcon({ size = 26, open = false }: { size?: number; open?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect x="3.5" y="7.5" width="25" height="18" rx="3.5" fill="#fffaf0" stroke="#b07a1f" strokeWidth="2" />
      {open ? (
        <path d="M4.5 9.5 16 3l11.5 6.5" fill="#fff3d0" stroke="#b07a1f" strokeWidth="2" strokeLinejoin="round" />
      ) : (
        <path d="m4.5 9.5 11.5 8 11.5-8" fill="none" stroke="#b07a1f" strokeWidth="2" strokeLinejoin="round" />
      )}
      <path d="M16 23.4s-4-2.4-4-5.1a2.1 2.1 0 0 1 4-1 2.1 2.1 0 0 1 4 1c0 2.7-4 5.1-4 5.1Z" fill="#f47c8f" />
    </svg>
  );
}

/**
 * Chunky progress trail for today's Sunbeam. Five segments, a shimmering fill, a postcard at the end. Calm by design
 * (flavor pass): the trail is the picture; screen readers keep the literal count ("2 of 4 tiny steps"), and the words
 * beside it never count down.
 */
export function SunbeamTrail({
  count,
  claimed,
  petName,
  goal = SUNBEAM_GOAL,
  day,
}: {
  count: number;
  claimed?: boolean;
  petName: string;
  goal?: number;
  /** Today's key: while this Sunbeam's trip is packed or away, its postcard comes home with the story. */
  day?: DateKey;
}) {
  const reduce = useReducedMotion();
  const tripPacked = useExpeditions((s) => (day ? sunbeamTripStatus(s, day) === 'packed' : false));
  const g = Math.max(1, goal);
  const filled = Math.min(g, count);
  // A claimed Sunbeam stays full even if a step is undone later (it never promises a second postcard).
  const full = !!claimed || filled >= g;
  return (
    <div
      id="tc-sunbeam"
      className="rounded-[1.35rem] bg-[linear-gradient(180deg,#fff8e1,#fff0c9)] px-3.5 pt-2.5 pb-3 ring-1 ring-[#f1dca0] shadow-[0_1px_0_rgba(255,255,255,0.85)_inset] dark:bg-[linear-gradient(180deg,#2c2818,#252113)] dark:ring-[#4a4126] dark:shadow-none"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 font-display text-[0.98rem] font-semibold text-[#7a5410] dark:text-[#ffe08a]">
          <SunbeamIcon size={20} /> Sunbeam
        </p>
        <p className="text-[0.78rem] font-extrabold text-[#7a5a12] dark:text-[#e9cf86]">
          {full
            ? claimed
              ? tripPacked
                ? `${petName} packed a little bag`
                : `${petName} sent you a postcard`
              : 'Postcard unlocked!'
            : 'A ray for each tiny step'}
        </p>
      </div>
      <div className="mt-2 flex items-center gap-2.5">
        <div
          className="relative h-[1.1rem] flex-1 overflow-hidden rounded-full bg-white ring-1 ring-[#efd891] dark:bg-black/30 dark:ring-[#4a4126]"
          role="progressbar"
          aria-label="Sunbeam: tiny steps toward today's postcard"
          aria-valuemin={0}
          aria-valuemax={g}
          aria-valuenow={filled}
          aria-valuetext={`${full ? g : filled} of ${g} tiny steps`}
        >
          <motion.div
            className={clsx(
              'absolute inset-y-0 left-0 overflow-hidden rounded-full bg-[linear-gradient(180deg,#ffe78f,#ffc23d)] shadow-[0_-3px_0_rgba(214,140,20,0.25)_inset]',
              filled > 0 && !reduce && 'tc-shimmer',
            )}
            initial={false}
            animate={{ width: `${((full ? g : filled) / g) * 100}%` }}
            transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 140, damping: 20 }}
          />
          {Array.from({ length: g - 1 }, (_, i) => (
            <span
              key={i}
              aria-hidden
              className="absolute top-[3px] bottom-[3px] w-[2px] -translate-x-1/2 rounded-full bg-[#f3e2b0] mix-blend-multiply dark:bg-white/15 dark:mix-blend-normal"
              style={{ left: `${((i + 1) / g) * 100}%` }}
            />
          ))}
        </div>
        <motion.span
          className="grid size-9 shrink-0 place-items-center rounded-full bg-white shadow-[0_4px_10px_-6px_rgba(150,100,20,0.7)] ring-1 ring-[#efd891] dark:bg-[#3a3320] dark:ring-[#5a4e2a]"
          initial={false}
          animate={full && !reduce ? { rotate: [0, -12, 10, -6, 0], scale: [1, 1.15, 1] } : { rotate: 0, scale: 1 }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
          aria-hidden
        >
          <PostcardIcon size={24} open={full} />
        </motion.span>
      </div>
    </div>
  );
}

export function RewardChips({ xp, dew, done, className }: { xp: number; dew: number; done?: boolean; className?: string }) {
  // (Dewdrops appear with the wardrobe: before it, nothing on Today talks of them)
  const wardrobe = useShown('wardrobe');
  return (
    <span className={clsx('flex shrink-0 items-center gap-1.5 text-[0.75rem] leading-none font-extrabold whitespace-nowrap', className)}>
      <span
        className={clsx(
          'flex items-center gap-1 rounded-full px-2 py-1 ring-1',
          done
            ? 'bg-[#d4ecbb] text-[#3a7225] ring-[#c2e2a2] dark:bg-[#2c4a33] dark:text-lime dark:ring-[#3d6446]'
            : 'bg-[#eef8e2] text-[#3f7a2a] ring-[#d3ebbb] dark:bg-[#2a4632] dark:text-[#cdeeb0] dark:ring-[#3d6446]',
        )}
      >
        <LeafXpIcon size={13} /> +{xp} XP
      </span>
      {wardrobe && (
        <span className="flex items-center gap-1 rounded-full bg-[#e8f4fd] px-2 py-1 text-[#1f6a98] ring-1 ring-[#cfe6f7] dark:bg-[#1c3240] dark:text-[#a6dcf7] dark:ring-[#2b4b60]">
          <DewdropIcon size={13} /> +{dew}
          <span className="sr-only">{` Dewdrop${dew === 1 ? '' : 's'}`}</span>
        </span>
      )}
    </span>
  );
}

/** The big round check: squishes on press, pops when it fills. */
export function BigCheck({
  done,
  label,
  onClick,
  size = 52,
  className,
}: {
  done: boolean;
  label: string;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  size?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.button
      type="button"
      aria-pressed={done}
      aria-label={label}
      onClick={onClick}
      whileTap={reduce ? undefined : { scale: 0.84 }}
      className={clsx(
        'grid shrink-0 place-items-center rounded-full transition-colors',
        done ? 'text-[#337745]' : 'text-ink hover:text-[#337745]',
        className,
      )}
      style={{ width: size + 8, height: size + 8 }}
    >
      <motion.span
        className="grid place-items-center"
        initial={false}
        animate={done && !reduce ? { scale: [1, 1.22, 0.96, 1] } : { scale: 1 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
      >
        <CheckCircle done={done} size={size} />
      </motion.span>
    </motion.button>
  );
}
