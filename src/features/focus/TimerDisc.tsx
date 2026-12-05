/**
 * The quick timer's first face (focus batch): a disc in the task's category colour that shrinks as the time passes, like
 * a kitchen timer seen from above — the coloured part is the time left — with the minutes on a plain hub in the middle.
 * Nothing flashes; it is redrawn as the time passes (no animation of its own).
 *
 * (b9 time) The sheets now draw the sun face (TimeFace.tsx); the HUD pills keep the small disc, drawn with `wedgePath`
 * and `shade` from here.
 */
import clsx from 'clsx';

/** A darker edge for the disc (the category colours are pastel). */
export function shade(hex: string, k = 0.55): string {
  const n = Number.parseInt(hex.replace('#', ''), 16);
  if (!Number.isFinite(n)) return hex;
  const c = (v: number) => Math.round(v * k).toString(16).padStart(2, '0');
  return `#${c((n >> 16) & 255)}${c((n >> 8) & 255)}${c(n & 255)}`;
}

/** The wedge for the time left: from 12 o'clock, clockwise, `fraction` of the way round. */
export function wedgePath(fraction: number, r: number, cx = r, cy = r): string {
  const f = Math.max(0, Math.min(1, fraction));
  if (f <= 0) return '';
  if (f >= 0.9999) return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`;
  const a = f * Math.PI * 2;
  const x = cx + r * Math.sin(a);
  const y = cy - r * Math.cos(a);
  return `M ${cx} ${cy} L ${cx} ${cy - r} A ${r} ${r} 0 ${f > 0.5 ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z`;
}

export function TimerDisc({
  fraction,
  color,
  size = 176,
  children,
  className,
}: {
  fraction: number;
  color: string;
  size?: number;
  children?: React.ReactNode;
  className?: string;
}) {
  const r = size / 2;
  const edge = shade(color);
  return (
    <div className={clsx('relative mx-auto', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden className="block">
        {/* the dial: a soft face with twelve marks */}
        <circle cx={r} cy={r} r={r - 1} className="fill-surface-2 stroke-[color:var(--tc-line)] hc:stroke-ink" strokeWidth={2} />
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2;
          const r1 = r - 6;
          const r2 = r - (i % 3 === 0 ? 13 : 10);
          return (
            <line
              key={i}
              x1={r + r1 * Math.sin(a)}
              y1={r - r1 * Math.cos(a)}
              x2={r + r2 * Math.sin(a)}
              y2={r - r2 * Math.cos(a)}
              className="stroke-ink-faint/60"
              strokeWidth={i % 3 === 0 ? 2.5 : 1.5}
              strokeLinecap="round"
            />
          );
        })}
        <path d={wedgePath(fraction, r - 16, r, r)} fill={color} stroke={edge} strokeWidth={2} strokeLinejoin="round" />
        {/* the hub the minutes are written on (text never sits on the pastel colour: it reads in every theme) */}
        <circle cx={r} cy={r} r={size * 0.27} className="fill-surface" stroke={edge} strokeWidth={2} />
      </svg>
      {children && <div className="absolute inset-0 grid place-items-center">{children}</div>}
    </div>
  );
}
