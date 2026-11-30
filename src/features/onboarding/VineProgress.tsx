/**
 * Onboarding progress as a growing vine: the stem grows to the current
 * step, finished steps sprout a leaf, the current step is a glowing bud.
 * When the seed hatches (`bloom`), the last bud opens into a flower.
 */
import { motion } from 'motion/react';
import { useCalmMotion } from './motion';

const W = 196;
const H = 30;
const PAD = 10;

function vineY(x: number) {
  return H / 2 + Math.sin((x / W) * Math.PI * 3.2) * 4.2;
}

function vinePath() {
  const pts: string[] = [];
  for (let i = 0; i <= 48; i += 1) {
    const x = PAD + ((W - PAD * 2) * i) / 48;
    pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${vineY(x).toFixed(1)}`);
  }
  return pts.join(' ');
}

const D = vinePath();

function Flower({ x, y, calm }: { x: number; y: number; calm: boolean }) {
  return (
    <motion.g
      initial={calm ? false : { scale: 0, rotate: -40 }}
      animate={{ scale: 1, rotate: 0 }}
      transition={calm ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 16 }}
      style={{ transformOrigin: `${x}px ${y}px`, transformBox: 'view-box' }}
    >
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        return <circle key={i} cx={x + Math.cos(a) * 4.4} cy={y + Math.sin(a) * 4.4} r={3.5} fill="#ffc2d4" stroke="#c8566e" strokeWidth={1.2} />;
      })}
      <circle cx={x} cy={y} r={2.7} fill="#ffd23f" stroke="#b07a1f" strokeWidth={1.2} />
    </motion.g>
  );
}

export function VineProgress({ current, total, bloom = false }: { current: number; total: number; bloom?: boolean }) {
  const reduce = useCalmMotion();
  const xs = Array.from({ length: total }, (_, i) => PAD + ((W - PAD * 2) * i) / Math.max(1, total - 1));
  const grown = total > 1 ? (current - 1) / (total - 1) : 1;
  const spring = reduce ? { duration: 0 } : { type: 'spring' as const, stiffness: 120, damping: 20 };
  return (
    <div
      className="glass pointer-events-auto rounded-full px-2.5 py-1"
      role="progressbar"
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={current}
      aria-label={bloom ? `Step ${current} of ${total}: hatched` : `Step ${current} of ${total}`}
    >
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden className="block">
        <path d={D} fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" className="text-ink-faint/30" />
        <motion.path
          d={D}
          fill="none"
          stroke="#6fb046"
          strokeWidth={3.4}
          strokeLinecap="round"
          initial={false}
          animate={{ pathLength: Math.max(0.001, grown) }}
          transition={spring}
        />
        {xs.map((x, i) => {
          const y = vineY(x);
          const up = i % 2 === 0;
          if (i < current - 1) {
            return (
              <motion.g
                key={i}
                initial={reduce ? false : { scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 16, delay: 0.15 }}
                style={{ transformOrigin: `${x}px ${y}px`, transformBox: 'view-box' }}
              >
                <path
                  d={`M${x} ${y} c2 ${up ? -6 : 6} 7 ${up ? -9 : 9} 11 ${up ? -8 : 8} c-1 ${up ? 4 : -4} -6 ${up ? 8 : -8} -11 ${up ? 8 : -8}z`}
                  fill="#8fd16a"
                  stroke="#3f7a2a"
                  strokeWidth={1.3}
                  strokeLinejoin="round"
                />
              </motion.g>
            );
          }
          if (i === current - 1 && bloom) return <Flower key={i} x={x} y={y} calm={reduce} />;
          if (i === current - 1) {
            return (
              <g key={i}>
                <motion.circle
                  cx={x}
                  cy={y}
                  r={7}
                  fill="#ffe27a"
                  opacity={0.45}
                  animate={reduce ? undefined : { r: [6, 9, 6], opacity: [0.5, 0.15, 0.5] }}
                  transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                />
                <circle cx={x} cy={y} r={4.6} fill="#ffd23f" stroke="#b07a1f" strokeWidth={1.4} />
              </g>
            );
          }
          return <circle key={i} cx={x} cy={y} r={2.6} className="fill-ink-faint/45" />;
        })}
      </svg>
    </div>
  );
}
