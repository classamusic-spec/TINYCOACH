/**
 * Toddler controls: big pictorial buttons, the out-of-the-way grown-ups
 * corner, drag-or-tap helper, and the animated hint hand.
 */
import { useCallback, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import clsx from 'clsx';
import { Lock } from 'lucide-react';
import { HoldButton } from './HoldButton';
import { sfx } from '../engine/audio';

export function BigButton({
  label,
  onClick,
  children,
  className,
  size = 84,
  tone = 'cream',
  sound: soundKey = 'toddler_big_tap',
  disabled,
  style,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  className?: string;
  size?: number;
  tone?: 'cream' | 'green' | 'sun' | 'sky' | 'clear';
  sound?: 'toddler_big_tap' | false;
  disabled?: boolean;
  style?: CSSProperties;
}) {
  const tones: Record<string, string> = {
    cream: 'bg-[linear-gradient(180deg,#fffdf6,#f3e7cf)] shadow-[0_6px_0_#d9c7a3,0_14px_24px_-12px_rgba(60,40,10,0.45)]',
    green: 'bg-[linear-gradient(180deg,#8fdc7a,#4fae58)] shadow-[0_6px_0_#2f7a3d,0_14px_24px_-12px_rgba(20,60,30,0.5)]',
    sun: 'bg-[linear-gradient(180deg,#ffe892,#f5b829)] shadow-[0_6px_0_#c48a12,0_14px_24px_-12px_rgba(120,80,10,0.5)]',
    sky: 'bg-[linear-gradient(180deg,#d6f1ff,#8fd0f0)] shadow-[0_6px_0_#4e9cc6,0_14px_24px_-12px_rgba(20,60,100,0.45)]',
    clear: '',
  };
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={() => {
        if (soundKey) sfx(soundKey);
        onClick();
      }}
      className={clsx(
        'ls-tap relative grid shrink-0 place-items-center rounded-full ring-4 ring-white/70 disabled:opacity-40',
        tones[tone],
        className,
      )}
      style={{ width: size, height: size, ...style }}
    >
      {children}
    </button>
  );
}

/** Small, low-key grown-ups button: press-and-hold 1.2s so toddler taps don't open it. */
export function ParentCorner({ onOpen, className }: { onOpen: () => void; className?: string }) {
  return (
    <div className={clsx('z-30', className)}>
      <HoldButton
        onComplete={onOpen}
        durationMs={1200}
        size={52}
        label="Grown-ups: press and hold to open the parent menu"
        ringColor="#2f7a4a"
        trackColor="rgba(255,255,255,0.35)"
      >
        <span className="grid size-10 place-items-center rounded-full bg-white/55 text-[#2f5e3a] backdrop-blur-sm">
          <Lock size={18} />
        </span>
      </HoldButton>
    </div>
  );
}

/**
 * Drag OR tap. A short press (<8px movement) is a tap (select), a drag drops
 * onto the element under the pointer that carries `data-drop-id`.
 */
export function useDragOrTap({
  disabled,
  onDrop,
  onTap,
}: {
  disabled?: boolean;
  onDrop: (targetId: string | null) => boolean;
  onTap?: () => void;
}) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const moved = useRef(false);

  const reset = useCallback(() => {
    start.current = null;
    setDragging(false);
    setOffset({ x: 0, y: 0 });
  }, []);

  const handlers = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (disabled) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      start.current = { x: e.clientX, y: e.clientY };
      moved.current = false;
      setDragging(true);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (!start.current) return;
      const dx = e.clientX - start.current.x;
      const dy = e.clientY - start.current.y;
      if (Math.hypot(dx, dy) > 8) moved.current = true;
      setOffset({ x: dx, y: dy });
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      if (!start.current) return;
      const self = e.currentTarget;
      const wasDrag = moved.current;
      start.current = null;
      setDragging(false);
      if (!wasDrag) {
        setOffset({ x: 0, y: 0 });
        onTap?.();
        return;
      }
      const target = document
        .elementsFromPoint(e.clientX, e.clientY)
        .find((n): n is HTMLElement => n instanceof HTMLElement && !!n.dataset.dropId && !self.contains(n));
      const accepted = onDrop(target?.dataset.dropId ?? null);
      if (!accepted) setOffset({ x: 0, y: 0 });
    },
    onPointerCancel: reset,
  };

  const style: CSSProperties = {
    transform: `translate(${offset.x}px, ${offset.y}px) scale(${dragging && moved.current ? 1.08 : 1})`,
    transition: dragging ? 'none' : 'transform 420ms cubic-bezier(.34,1.56,.64,1)',
    touchAction: 'none',
    zIndex: dragging ? 40 : undefined,
    cursor: disabled ? 'default' : dragging ? 'grabbing' : 'grab',
  };
  return { handlers, style, dragging };
}

/** Animated pointing hand: shows the motion to make (pictorial instruction). */
export function HintHand({
  from,
  to,
  playKey,
  tap = false,
}: {
  from: { x: string; y: string };
  to: { x: string; y: string };
  playKey: number;
  tap?: boolean;
}) {
  if (playKey <= 0) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden" aria-hidden>
      <div
        key={playKey}
        className="ls-hint-hand absolute top-0 left-0"
        style={
          {
            '--fx': from.x,
            '--fy': from.y,
            '--tx': tap ? from.x : to.x,
            '--ty': tap ? from.y : to.y,
          } as CSSProperties
        }
      >
        <svg width={64} height={72} viewBox="0 0 64 72" style={{ marginLeft: -14, marginTop: -6 }}>
          <path
            d="M22 6 C 26 6, 28 9, 28 13 L28 34 L32 33 C 34 26, 42 26, 43 33 C 46 28, 53 30, 53 36 C 57 33, 62 36, 62 42 L62 52 C 62 64, 52 70, 40 70 L34 70 C 26 70, 20 66, 16 58 L8 42 C 6 37, 12 33, 16 37 L20 42 L20 13 C 20 9, 18 6, 22 6 Z"
            fill="#FFE3C8"
            stroke="#8A5A2B"
            strokeWidth={3.5}
            strokeLinejoin="round"
          />
          <ellipse cx={24} cy={12} rx={2.5} ry={4} fill="#fff" opacity={0.7} />
        </svg>
      </div>
    </div>
  );
}

/** Soft celebration burst of confetti petals (pure CSS, pooled per mount). */
export function Confetti({ count = 18, playKey }: { count?: number; playKey: number }) {
  if (playKey <= 0) return null;
  const colors = ['#F2797B', '#FFD23F', '#7BC043', '#5BB4F0', '#A57FD8', '#F7A8BE'];
  return (
    <div key={playKey} className="pointer-events-none absolute inset-0 z-40 overflow-hidden" aria-hidden>
      {Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2;
        const dist = 140 + ((i * 37) % 90);
        return (
          <span
            key={i}
            className="ls-confetti absolute top-1/2 left-1/2 block rounded-[40%]"
            style={
              {
                width: 12 + (i % 3) * 4,
                height: 8 + (i % 2) * 6,
                background: colors[i % colors.length],
                '--cx': `${Math.cos(a) * dist}px`,
                '--cy': `${Math.sin(a) * dist - 60}px`,
                '--cr': `${(i % 2 ? 1 : -1) * (200 + i * 20)}deg`,
                animationDelay: `${(i % 5) * 0.03}s`,
              } as CSSProperties
            }
          />
        );
      })}
    </div>
  );
}
