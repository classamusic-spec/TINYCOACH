/**
 * First-run intro: three swipeable slides over the live island.
 * Swipe, arrow keys, dots or the button all move between slides.
 */
import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import clsx from 'clsx';
import { Button } from '@/design-system';
import { StagePortrait } from '@/features/home/StagePortrait';
import { STAGES } from '@/game/rules/evolution';
import { sound } from '@/sound/soundEngine';

/** Every form after the seed, straight from the evolution rules (never hard-coded here). */
const FORMS = STAGES.filter((s) => s.index >= 1);
const COUNT_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

const SLIDES = [
  {
    kicker: 'Meet your companion',
    title: 'A tiny friend for tiny steps',
    body: 'Something small is dreaming inside this seed. It grows a little every time you do something kind for yourself.',
  },
  {
    kicker: 'Grow together',
    title: `${COUNT_WORDS[FORMS.length] ?? FORMS.length} forms to discover`,
    body: 'A sip of water, a stretch, one tidy shelf — every tiny step helps your companion evolve.',
  },
  {
    kicker: 'Kind by design',
    title: 'No streaks. No guilt.',
    body: null,
  },
] as const;

const KIND = [
  { icon: '🌙', text: 'Rest days count. Nothing breaks if you take a break.' },
  { icon: '💛', text: 'Your companion never gets sad, sick or lost.' },
  { icon: '🪴', text: 'Care is optional. Joy rests at “content”, never below.' },
  { icon: '🔒', text: 'Everything stays on this device for now.' },
];

function EvolutionStrip() {
  const reduce = useReducedMotion();
  const roomy = FORMS.length <= 4;
  return (
    <ol className="mt-4 flex items-start justify-between gap-0.5" aria-label={`Evolution: ${FORMS.map((f) => f.name).join(', ')}`}>
      {FORMS.map((f, i) => (
        <motion.li
          key={f.id}
          className="relative flex min-w-0 flex-1 list-none flex-col items-center gap-1"
          initial={reduce ? false : { opacity: 0, y: 14, scale: 0.85 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 300, damping: 18, delay: 0.12 + i * 0.1 }}
        >
          <span
            className={clsx(
              'grid place-items-center rounded-full bg-[radial-gradient(circle_at_50%_40%,#fff,rgba(255,255,255,0.35))] ring-1 ring-white/70 dark:bg-[radial-gradient(circle_at_50%_40%,rgba(255,255,255,0.22),rgba(255,255,255,0.04))] dark:ring-white/10',
              roomy ? 'size-[3.9rem] [@media(max-height:700px)]:size-[3.3rem]' : 'size-[3.3rem] [@media(max-width:360px)]:size-[2.8rem]',
            )}
          >
            <StagePortrait stage={f.index} size={roomy ? 52 : 44} />
          </span>
          <span className="w-full text-center text-[0.66rem] leading-tight font-extrabold break-words text-ink-soft">{f.name}</span>
          {i < FORMS.length - 1 && (
            <span aria-hidden className={clsx('absolute -right-1 text-[0.8rem] font-black text-ink-faint/70', roomy ? 'top-[1.65rem]' : 'top-[1.35rem]')}>
              ›
            </span>
          )}
        </motion.li>
      ))}
    </ol>
  );
}

export function IntroCarousel({ onDone }: { onDone: () => void }) {
  const reduce = useReducedMotion();
  const [[i, dir], setI] = useState<[number, number]>([0, 1]);
  const go = (n: number) => {
    if (n < 0 || n > SLIDES.length - 1 || n === i) return;
    sound.play('ui_tap_soft');
    setI([n, n > i ? 1 : -1]);
  };
  const slide = SLIDES[i]!;
  const last = i === SLIDES.length - 1;

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="Welcome to Tiny Coach"
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(i + 1);
        if (e.key === 'ArrowLeft') go(i - 1);
      }}
    >
      <div className="relative min-h-[11.5rem] overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.div
            key={i}
            custom={dir}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${SLIDES.length}`}
            drag={reduce ? false : 'x'}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.3}
            onDragEnd={(_, info) => {
              if (info.offset.x < -50 || info.velocity.x < -450) go(i + 1);
              else if (info.offset.x > 50 || info.velocity.x > 450) go(i - 1);
            }}
            variants={{
              enter: (d: number) => (reduce ? { opacity: 0 } : { x: d * 60, opacity: 0 }),
              center: { x: 0, opacity: 1 },
              exit: (d: number) => (reduce ? { opacity: 0 } : { x: d * -60, opacity: 0 }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={reduce ? { duration: 0.15 } : { type: 'spring', stiffness: 300, damping: 30 }}
            className="cursor-grab touch-pan-y active:cursor-grabbing"
          >
            <p className="text-[0.72rem] font-extrabold tracking-[0.12em] text-[#4b7a3a] uppercase dark:text-lime">{slide.kicker}</p>
            <h1 className="mt-1 text-[1.75rem] leading-tight font-semibold text-ink">{slide.title}</h1>
            {slide.body && <p className="mt-2 text-[0.98rem] text-ink-soft">{slide.body}</p>}
            {i === 1 && <EvolutionStrip />}
            {i === 2 && (
              <ul className="mt-3 flex flex-col gap-2">
                {KIND.map((k, n) => (
                  <motion.li
                    key={k.text}
                    className="flex list-none items-center gap-3 rounded-2xl bg-surface-2 px-3 py-2 dark:bg-surface-3/60"
                    initial={reduce ? false : { opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={reduce ? { duration: 0 } : { delay: 0.08 + n * 0.08 }}
                  >
                    <span className="text-xl" aria-hidden>
                      {k.icon}
                    </span>
                    <span className="text-[0.9rem] leading-snug font-semibold text-ink">{k.text}</span>
                  </motion.li>
                ))}
              </ul>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="mt-5 flex items-center gap-3">
        <div className="flex flex-1 items-center gap-1.5" role="tablist" aria-label="Slides">
          {SLIDES.map((s, n) => (
            <button
              key={s.kicker}
              type="button"
              role="tab"
              aria-selected={n === i}
              aria-label={`Slide ${n + 1}: ${s.kicker}`}
              onClick={() => go(n)}
              className="grid h-11 min-w-6 place-items-center"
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
