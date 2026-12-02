/**
 * "Show me" (flavor pass, shell): a short spotlight walk through things that just appeared, drawn by the Home tour
 * (features/home/CoachMarks.tsx) with the same scrim, cut-outs and tip. An introduction note asks for it; nothing
 * starts one by itself. Not saved.
 */
import { create } from 'zustand';

export interface SpotMark {
  /** An element id, or a selector starting with `[` (e.g. `[data-testid="week-strip"]`). */
  target: string;
  title: string;
  body: string;
}

export interface SpotRequest {
  marks: SpotMark[];
  /** Called once when the walk ends (its last Got it, Close or Escape). */
  done: () => void;
}

export const useSpotlight = create<{ request: SpotRequest | null }>(() => ({ request: null }));

export function showSpotlight(request: SpotRequest | null): void {
  useSpotlight.setState({ request });
}

/** A spotlight target on the page (an id, or a `[…]` selector). */
export function findTarget(target: string): HTMLElement | null {
  return target.startsWith('[') ? document.querySelector<HTMLElement>(target) : document.getElementById(target);
}

/** Something to show: on the page, and not an empty, hidden holder (a card its owner hid leaves its slot empty). */
export function showable(target: string): boolean {
  const el = findTarget(target);
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 || r.height > 0 || el.childElementCount > 0;
}
