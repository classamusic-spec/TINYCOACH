import type { ComponentType } from 'react';

export interface ActivitySettings {
  countingMax: number;
  memoryPairs: number;
  reducedMotion: boolean;
}

export interface ActivityProps {
  /** Increments whenever the pictorial hint should (re)play. */
  hintKey: number;
  /** Call exactly once when the activity is finished. */
  onComplete: () => void;
  settings: ActivitySettings;
  /** Speaks on-device if a grown-up enabled spoken instructions; returns false otherwise. */
  say: (text: string) => boolean;
  /** Deterministic random source for this play-through. */
  rand: () => number;
}

export type ActivityComponent = ComponentType<ActivityProps>;
