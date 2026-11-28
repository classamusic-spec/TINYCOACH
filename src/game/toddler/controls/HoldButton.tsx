/**
 * Press-and-hold button with a filling ring. Used by the parental gate and the
 * small grown-ups corner button so a quick toddler tap never opens them.
 * Keyboard: hold Space or Enter.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import clsx from 'clsx';

export function HoldButton({
  onComplete,
  durationMs = 2000,
  label,
  children,
  className,
  size = 120,
  ringColor = '#4c9a5e',
  trackColor = 'rgba(38,53,45,0.14)',
}: {
  onComplete: () => void;
  durationMs?: number;
  label: string;
  children?: ReactNode;
  className?: string;
  size?: number;
  ringColor?: string;
  trackColor?: string;
}) {
  const [progress, setProgress] = useState(0);
  const start = useRef<number | null>(null);
  const raf = useRef<number | null>(null);
  const done = useRef(false);

  const stop = useCallback(() => {
    start.current = null;
    if (raf.current !== null) cancelAnimationFrame(raf.current);
    raf.current = null;
    if (!done.current) setProgress(0);
  }, []);

  const loop = useCallback(() => {
    if (start.current === null) return;
    const p = Math.min(1, (performance.now() - start.current) / durationMs);
    setProgress(p);
    if (p >= 1) {
      done.current = true;
      start.current = null;
      raf.current = null;
      onComplete();
      window.setTimeout(() => {
        done.current = false;
        setProgress(0);
      }, 400);
      return;
    }
    raf.current = requestAnimationFrame(loop);
  }, [durationMs, onComplete]);

  const begin = useCallback(() => {
    if (start.current !== null || done.current) return;
    start.current = performance.now();
    raf.current = requestAnimationFrame(loop);
  }, [loop]);

  useEffect(() => stop, [stop]);

  const r = size / 2 - 7;
  const c = 2 * Math.PI * r;
  return (
    <button
      type="button"
      aria-label={label}
      className={clsx('relative grid place-items-center rounded-full select-none touch-none', className)}
      style={{ width: size, height: size }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        begin();
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          begin();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') stop();
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <svg width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={trackColor} strokeWidth={8} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={ringColor}
          strokeWidth={8}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - progress)}
        />
      </svg>
      <span className="relative grid place-items-center">{children}</span>
    </button>
  );
}
