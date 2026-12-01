/**
 * Which island decor slot the Garden's Island shelf is looking at (features/garden/IslandShelf.tsx): the Garden
 * camera frames that slot so a piece you place, swap or take off is in view on any screen (world/decor.ts `frame`).
 * Not saved; cleared when the shelf leaves the screen. No three.js here, so the shelf can import it.
 */
import { create } from 'zustand';

export const useDecorFocus = create<{ focus: string | null }>(() => ({ focus: null }));

export function setDecorFocus(focus: string | null): void {
  if (useDecorFocus.getState().focus !== focus) useDecorFocus.setState({ focus });
}
