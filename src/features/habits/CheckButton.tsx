import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import clsx from 'clsx';
import { ctaGreen } from '@/design-system/cta';

const BURST = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2);
const BURST_COLORS = ['#ffd23f', '#7bc043', '#f4a3a8', '#a9d8f5'];

/**
 * The satisfying round check: draws a check, pops, and bursts tiny seeds.
 * Purely presentational — the parent decides what completion means.
 */
export function CheckButton({
  done,
  onToggle,
  label,
  size = 48,
  tone = 'leaf',
}: {
  done: boolean;
  onToggle: () => void;
  label: string;
  size?: number;
  tone?: 'leaf' | 'honey';
}) {
  const reduce = useReducedMotion();
  const [burstKey, setBurstKey] = useState(0);
  // Leaf checks wear the shared green CTA fill (the white tick reads at ≥ 4.5:1 on it); honey keeps its own.
  const honeyFill = 'linear-gradient(180deg,#ffe27e 0%,#f5b829 100%)';
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={label}
      onClick={() => {
        if (!done) setBurstKey((k) => k + 1);
        onToggle();
      }}
      // the tick takes the CTA's foreground colour (white; the strong fill's own colour in high contrast)
      className="relative grid shrink-0 place-items-center rounded-full text-white transition active:scale-90 hc:text-on-primary"
      style={{ width: Math.max(44, size), height: Math.max(44, size) }}
    >
      <span
        className={clsx(
          'absolute inset-0 rounded-full transition-all duration-300',
          done
            ? clsx('shadow-[0_1px_0_rgba(255,255,255,0.6)_inset,0_6px_14px_-6px_rgba(47,122,74,0.9)]', tone !== 'honey' && ctaGreen)
            : // the empty ring is ≥ 3:1 against the card in every theme (WCAG 1.4.11; it was 1.3:1)
              'bg-surface ring-[3px] ring-ink-faint/80 ring-inset',
        )}
        style={done && tone === 'honey' ? { background: honeyFill } : undefined}
      />
      <svg viewBox="0 0 24 24" width={size * 0.5} height={size * 0.5} className="relative" aria-hidden>
        <motion.path
          d="M5 12.5l4.2 4.2L19 7"
          fill="none"
          stroke={done ? 'currentColor' : 'rgba(38,53,45,0.18)'}
          strokeWidth={3.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{ pathLength: done ? 1 : reduce ? 1 : 0.0001, opacity: done ? 1 : 0 }}
          transition={{ duration: reduce ? 0 : 0.32, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <AnimatePresence>
        {done && burstKey > 0 && !reduce && (
          <motion.span key={burstKey} className="pointer-events-none absolute inset-0" aria-hidden>
            {BURST.map((a, i) => (
              <motion.span
                key={i}
                className="absolute top-1/2 left-1/2 size-2 rounded-full"
                style={{ background: BURST_COLORS[i % BURST_COLORS.length], marginLeft: -4, marginTop: -4 }}
                initial={{ x: 0, y: 0, scale: 0.4, opacity: 1 }}
                animate={{ x: Math.cos(a) * size * 0.85, y: Math.sin(a) * size * 0.85, scale: 1, opacity: 0 }}
                transition={{ duration: 0.55, ease: 'easeOut' }}
              />
            ))}
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}
