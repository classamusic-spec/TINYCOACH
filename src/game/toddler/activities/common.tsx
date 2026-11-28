import { useCallback, useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import clsx from 'clsx';
import { Star } from '../art/nature';

/** Responsive square-ish wrapper for SVG art (art renders at size="100%"). */
export function Fit({
  w,
  ratio = 1,
  children,
  className,
  style,
}: {
  w: string;
  ratio?: number;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div className={clsx('relative shrink-0', className)} style={{ width: w, aspectRatio: String(ratio), ...style }}>
      {children}
    </div>
  );
}

/** Pictorial progress: little stars that fill in (no numbers to read). */
export function ProgressStars({ total, done, className }: { total: number; done: number; className?: string }) {
  return (
    <div
      className={clsx('flex items-center justify-center gap-1.5', className)}
      role="img"
      aria-label={`${done} of ${total} done`}
    >
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={clsx('block size-7 transition', i < done ? 'ls-pop' : 'opacity-35 grayscale')}>
          <Star size="100%" />
        </span>
      ))}
    </div>
  );
}

/** setTimeout that is cleared automatically on unmount. */
export function useTimers() {
  const ids = useRef<number[]>([]);
  useEffect(
    () => () => {
      for (const id of ids.current) window.clearTimeout(id);
      ids.current = [];
    },
    [],
  );
  return useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    ids.current.push(id);
    return id;
  }, []);
}

export const SIZE = {
  hero: 'min(46vw, 34vh, 280px)',
  big: 'min(30vw, 22vh, 170px)',
  mid: 'min(24vw, 17vh, 132px)',
  small: 'min(18vw, 12vh, 100px)',
};
