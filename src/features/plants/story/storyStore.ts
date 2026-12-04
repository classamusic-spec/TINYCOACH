/**
 * Which plant's story is open (b8 stories). Tiny and not saved: it is in the first load only because the app shell's
 * host reads it (PlantStoryHost.tsx); the sheet is a lazy chunk. Anything may open a story: a tap on a plant on the
 * island (game/scene/plantTaps.ts), a row of the journal's Plants page, the habit page's "Its story".
 */
import { create } from 'zustand';

export interface PlantStoryState {
  /** The habit whose plant's story is open, or null. */
  habitId: string | null;
  /** Counts opens (the host mounts the sheet's chunk from the first one on). */
  n: number;
  open: (habitId: string) => void;
  close: () => void;
}

export const usePlantStory = create<PlantStoryState>((set, get) => ({
  habitId: null,
  n: 0,
  open: (habitId) => {
    if (habitId) set({ habitId, n: get().n + 1 });
  },
  close: () => {
    if (get().habitId !== null) set({ habitId: null });
  },
}));

/** Open a plant's story (by its habit's id). */
export const openPlantStory = (habitId: string): void => usePlantStory.getState().open(habitId);
export const closePlantStory = (): void => usePlantStory.getState().close();
