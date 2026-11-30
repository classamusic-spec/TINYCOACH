import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import clsx from 'clsx';
import { sound } from '@/sound/soundEngine';
import type { SoundEventKey } from '@/sound/soundEvents';
import { haptic } from './haptics';
import { ctaGreen } from './cta';

export type ButtonVariant = 'primary' | 'sun' | 'secondary' | 'ghost' | 'soft' | 'danger' | 'cosmic';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'xl';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  iconRight?: ReactNode;
  block?: boolean;
  /** Sound to play on press (false = silent). */
  sfx?: SoundEventKey | false;
}

const VARIANTS: Record<ButtonVariant, string> = {
  // The shared green CTA (cta.ts, D-067): the white label reads at ≥ 4.5:1 (D-063's #5aab62 → #2f7a45 was ≈3.6:1).
  primary: `btn-candy ${ctaGreen}`,
  sun: 'btn-candy text-[#4a3205] bg-[linear-gradient(180deg,#ffe07a_0%,#f5b829_100%)] [--btn-lip:#c48a12]',
  cosmic: 'btn-candy text-white bg-[linear-gradient(180deg,#5a7be6_0%,#2a3f94_100%)] [--btn-lip:#1b2a66]',
  secondary:
    'btn-candy text-ink bg-surface [--btn-lip:rgba(38,53,45,0.16)] dark:[--btn-lip:rgba(0,0,0,0.5)] ring-1 ring-line',
  soft: 'rounded-full bg-surface-2 text-ink hover:bg-surface-3 active:scale-[0.97] transition',
  ghost: 'rounded-full text-ink-soft hover:bg-surface-2 active:scale-[0.97] transition',
  danger:
    'btn-candy text-white bg-[linear-gradient(180deg,#e88b7e_0%,#c4574a_100%)] [--btn-lip:#8f3a30]',
};

const SIZES: Record<ButtonSize, string> = {
  sm: 'min-h-11 px-4 text-sm gap-1.5', // ≥44px adult touch target
  md: 'min-h-12 px-5 text-base gap-2',
  lg: 'min-h-14 px-7 text-lg gap-2.5',
  xl: 'min-h-16 px-8 text-xl gap-3',
};

/** Button look for elements that must stay links (e.g. a real file a calendar app opens). */
export function buttonClassName(variant: ButtonVariant = 'primary', size: ButtonSize = 'md', block?: boolean): string {
  // Big primary buttons get a bold label: white on green needs the extra weight to read as large text.
  const bold = variant === 'primary' && (size === 'lg' || size === 'xl');
  return clsx(
    'inline-flex select-none items-center justify-center font-display tracking-normal',
    bold ? 'font-bold' : 'font-semibold',
    VARIANTS[variant],
    SIZES[size],
    block && 'w-full',
  );
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', icon, iconRight, block, sfx = 'ui_tap_soft', className, onClick, children, type, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type ?? 'button'}
      data-variant={variant}
      className={clsx(buttonClassName(variant, size, block), className)}
      onClick={(e) => {
        if (sfx) sound.play(sfx);
        haptic('light');
        onClick?.(e);
      }}
      {...rest}
    >
      {icon}
      {children}
      {iconRight}
    </button>
  );
});
