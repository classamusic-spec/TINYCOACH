/**
 * First-run intro: three swipeable slides over the live island.
 * Swipe, arrow keys, dots or the button all move between slides. One slide leaves (120 ms) before the next
 * arrives, so text never overlaps, and the card's height springs between them (CardShell).
 */
import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import clsx from 'clsx';
import { Button } from '@/design-system';
import { StagePortrait } from '@/features/home/StagePortrait';
import { STAGES } from '@/game/rules/evolution';
import { sound } from '@/sound/soundEngine';
import { swapVariants, useCalmMotion, type SwapCustom } from './motion';
import { IconTile, type OnboardingIconName } from './icons';
import { Kicker, StepTitle } from './parts';

/** Every form after the seed, straight from the evolution rules (never hard-coded here). */
const FORMS = STAGES.filter((s) => s.index >= 1);
const COUNT_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
const count = (n: number) => COUNT_WORDS[n] ?? String(n);

const SLIDES = [
  {
    kicker: 'Meet your companion',
    title: 'A tiny friend for tiny steps',
    body: 'Something small is dreaming inside this seed. It grows a little every time you do something kind for yourself.',
  },
  {
    kicker: 'Grow together',
    title: `${count(FORMS.length)} forms to discover`,
    // D-048: forms grow by days showed up, not by grinding one long day.
    body: 'Show up for one tiny step on any day and your companion grows.',
  },
  {
    kicker: 'Kind by design',
    title: 'No streaks. No guilt.',
    body: null,
  },
] as const;

const KIND: { icon: OnboardingIconName; text: string }[] = [
  { icon: 'rest', text: 'Rest days count. Nothing breaks if you take a break.' },
  { icon: 'heart', text: 'Your companion never gets sad, sick or lost.' },
  { icon: 'care', text: 'Care is just for fun. Your companion is always okay.' },
  { icon: 'device', text: 'Your garden stays on this device.' },
];

/** The Sprout in colour, then the later forms as "?" silhouettes: something to look forward to. */
function FormsStrip() {
  const calm = useCalmMotion();
  const later = FORMS.length - 1;
  return (
    <div
      className="mt-4 flex items-start justify-between gap-1"
      role="img"
      aria-label={`The Sprout comes first, then ${count(later).toLowerCase()} more forms to discover.`}
    >
      {FORMS.map((f, i) => {
        const known = i === 0;
        return (
          <motion.div
            key={f.id}
            className="relative flex min-w-0 flex-1 flex-col items-center gap-1"
            initial={calm ? false : { opacity: 0, y: 12, scale: 0.88 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={calm ? { duration: 0 } : { type: 'spring', stiffness: 320, damping: 20, delay: 0.1 + i * 0.07 }}
          >
            <span
              className={clsx(
                'relative grid size-[3.6rem] place-items-center rounded-full bg-surface-2 dark:bg-surface-3/60 [@media(max-width:360px)]:size-[3.1rem]',
                known && 'ring-2 ring-[#bfe69a] dark:ring-lime/50',
              )}
            >
              <span className={known ? undefined : 'opacity-35 [filter:brightness(0)] dark:[filter:brightness(0)_invert(1)]'}>
                <StagePortrait stage={f.index} size={46} />
              </span>
              {!known && (
                <span className="absolute inset-0 grid place-items-center font-display text-[1.35rem] font-bold text-ink [text-shadow:0_0_6px_var(--tc-surface-2),0_0_2px_var(--tc-surface-2)]">
                  ?
                </span>
              )}
            </span>
            <span className="h-4 w-full text-center text-[0.68rem] leading-tight font-extrabold text-ink-soft">{known ? f.name : ''}</span>
          </motion.div>
        );
      })}
    </div>
  );
}

export function IntroCarousel({ onDone }: { onDone: () => void }) {
  const calm = useCalmMotion();
  const [[i, dir], setI] = useState<[number, number]>([0, 1]);
  const go = (n: number) => {
    if (n < 0 || n > SLIDES.length - 1 || n === i) return;
    sound.play('ui_tap_soft');
    setI([n, n > i ? 1 : -1]);
  };
  const slide = SLIDES[i]!;
  const last = i === SLIDES.length - 1;
  const custom: SwapCustom = { dir, calm, exit: 0.12 };

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="Welcome to Mallow Days"
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(i + 1);
        if (e.key === 'ArrowLeft') go(i - 1);
      }}
    >
      <div className="relative overflow-hidden" aria-live="polite">
        <AnimatePresence mode="wait" initial={false} custom={custom}>
          <motion.div
            key={i}
            custom={custom}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${SLIDES.length}`}
            drag={calm ? false : 'x'}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.3}
            onDragEnd={(_, info) => {
              if (info.offset.x < -50 || info.velocity.x < -450) go(i + 1);
              else if (info.offset.x > 50 || info.velocity.x > 450) go(i - 1);
            }}
            variants={swapVariants}
            initial="enter"
            animate="center"
            exit="exit"
            className="cursor-grab touch-pan-y active:cursor-grabbing"
          >
            <Kicker>{slide.kicker}</Kicker>
            <StepTitle level={1} className="text-[1.75rem]">
              {slide.title}
            </StepTitle>
            {slide.body && <p className="mt-2 text-[0.98rem] text-ink-soft">{slide.body}</p>}
            {i === 1 && <FormsStrip />}
            {i === 2 && (
              <ul className="mt-3 flex flex-col gap-2">
                {KIND.map((k, n) => (
                  <motion.li
                    key={k.text}
                    className="flex list-none items-center gap-3 rounded-2xl bg-surface-2 py-1.5 pr-3 pl-1.5 dark:bg-surface-3/60"
                    initial={calm ? false : { opacity: 0, x: 14 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={calm ? { duration: 0 } : { delay: 0.08 + n * 0.07 }}
                  >
                    <IconTile name={k.icon} />
                    <span className="text-[0.9rem] leading-snug font-semibold text-ink">{k.text}</span>
                  </motion.li>
                ))}
              </ul>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="mt-5 flex items-center gap-3">
        <div className="flex flex-1 items-center" role="tablist" aria-label="Slides">
          {SLIDES.map((s, n) => (
            <button
              key={s.kicker}
              type="button"
              role="tab"
              aria-selected={n === i}
              aria-label={`Slide ${n + 1}: ${s.kicker}`}
              onClick={() => go(n)}
              className="grid h-11 min-w-11 place-items-center"
            >
              <span className={clsx('block h-2.5 rounded-full transition-all duration-300', n === i ? 'w-7 bg-leaf' : 'w-2.5 bg-ink-faint/35')} />
            </button>
          ))}
        </div>
        <Button size="lg" className="min-w-36" onClick={() => (last ? onDone() : go(i + 1))}>
          {last ? 'Get started' : 'Next'}
        </Button>
      </div>
    </div>
  );
}
