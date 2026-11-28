import clsx from 'clsx';
import { ArtIcon } from '../art/registry';

/** A die-cut sticker: white border, soft shadow, slight tilt. */
export function StickerCard({
  art,
  size = 72,
  tilt = 0,
  collected = true,
  className,
  label,
}: {
  art: string;
  size?: number;
  tilt?: number;
  collected?: boolean;
  className?: string;
  label?: string;
}) {
  const island = art.startsWith('island-');
  return (
    <div
      role="img"
      aria-label={label ? (collected ? `${label} sticker` : `${label} sticker, not found yet`) : undefined}
      className={clsx(
        'relative grid place-items-center rounded-[30%] transition',
        collected
          ? 'bg-white shadow-[0_6px_0_rgba(0,0,0,0.05),0_14px_26px_-12px_rgba(30,40,30,0.45)] ring-1 ring-black/5'
          : 'border-[3px] border-dashed border-[#b9c7b5] bg-white/40',
        className,
      )}
      style={{ width: size + 24, height: size + 24, transform: `rotate(${tilt}deg)` }}
    >
      <div className={clsx(!collected && 'opacity-20 grayscale')} style={{ width: size, height: island ? size * 0.77 : size }}>
        <ArtIcon art={art} size={size} />
      </div>
      {collected && (
        <span
          aria-hidden
          className="absolute -top-1 -right-1 size-5 rounded-full bg-[linear-gradient(135deg,#fff,#e6e6e6)] shadow-[0_1px_2px_rgba(0,0,0,0.2)]"
        />
      )}
    </div>
  );
}
