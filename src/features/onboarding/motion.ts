/**
 * Onboarding motion, in one place so every card swap feels the same.
 * - Content swap (≤320 ms end to end): the old content leaves in 140 ms (ease-in, fade, 16 px against the
 *   direction of travel); the new content springs in from 20 px after 60 ms (420/34).
 * - The persistent card shell follows its content's height with a 380/36 spring.
 * - Reduced motion (the system setting or Settings → Calm motion): crossfades, no slides, no height spring.
 */
import { useReducedMotion, type Transition, type Variants } from 'motion/react';
import { useSettings } from '@/stores/settingsStore';

export function useCalmMotion(): boolean {
  const pref = useSettings((s) => s.motion);
  const system = useReducedMotion();
  if (pref === 'reduced') return true;
  if (pref === 'full') return false;
  return !!system;
}

export interface SwapCustom {
  /** +1 forward, −1 back. */
  dir: number;
  calm: boolean;
  /** Exit duration (s); the intro slides use a shorter one. */
  exit?: number;
}

export const HEIGHT_SPRING: Transition = { type: 'spring', stiffness: 380, damping: 36 };

export const swapVariants: Variants = {
  enter: ({ dir, calm }: SwapCustom) => (calm ? { opacity: 0 } : { opacity: 0, x: 20 * dir }),
  center: ({ calm }: SwapCustom) => ({
    opacity: 1,
    x: 0,
    transition: calm
      ? { opacity: { duration: 0.16, delay: 0.04 } }
      : { x: { type: 'spring', stiffness: 420, damping: 34, delay: 0.06 }, opacity: { duration: 0.12, ease: 'easeOut', delay: 0.06 } },
  }),
  exit: ({ dir, calm, exit = 0.14 }: SwapCustom) =>
    calm
      ? { opacity: 0, transition: { duration: 0.1 } }
      : { opacity: 0, x: -16 * dir, transition: { duration: exit, ease: 'easeIn' } },
};
