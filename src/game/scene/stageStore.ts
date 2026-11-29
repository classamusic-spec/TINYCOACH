/**
 * Which 3D "set" the persistent world canvas is showing. Screens declare
 * their view with `useStageView`; the canvas renders (or pauses) to match.
 */
import { useEffect } from 'react';
import { create } from 'zustand';
import type { PetAction } from '@/game/core/events';

export type StageView = 'hidden' | 'home' | 'garden' | 'onboarding' | 'focus' | 'studio';

export interface PetOverride {
  stage?: number;
  hat?: string | null;
  asleep?: boolean;
  environment?: string;
  hour?: number;
}

export type CinematicPhase = 'charging' | 'swap' | 'reveal';

/** Onboarding framing hint: wide = the whole island, close = face to face with the seed. */
export type CameraHint = 'wide' | 'medium' | 'close';

export interface Cinematic {
  kind: 'evolve' | 'hatch';
  from: number;
  to: number;
  startedAt: number;
  phase: CinematicPhase;
}

export interface StageState {
  view: StageView;
  /** Studio / onboarding can force a specific look. */
  override: PetOverride | null;
  cinematic: Cinematic | null;
  hatchProgress: number;
  /** Normalized screen position of the companion's head (for UI bubbles). */
  petScreen: { x: number; y: number; visible: boolean };
  queued: PetAction[];
  ready: boolean;
  /** Stage currently rendered by the 3D world (after overrides/test hooks). */
  renderedStage: number;
  /** Hour the world is currently rendering (real clock unless previewing). */
  renderedHour: number | null;
  /** Free screen band (normalized 0..1, y from top) the UI leaves for the companion. */
  band: { top: number; bottom: number; left: number; right: number } | null;
  setBand: (b: StageState['band']) => void;
  cameraHint: CameraHint | null;
  setCameraHint: (h: CameraHint | null) => void;
  setView: (v: StageView) => void;
  setOverride: (o: PetOverride | null) => void;
  startCinematic: (kind: 'evolve' | 'hatch', from: number, to: number) => void;
  setCinematicPhase: (phase: CinematicPhase) => void;
  endCinematic: () => void;
  tapHatch: () => void;
  resetHatch: () => void;
  trigger: (a: PetAction) => void;
  drain: () => PetAction[];
}

export const useStage = create<StageState>((set, get) => ({
  view: 'hidden',
  override: null,
  cinematic: null,
  hatchProgress: 0,
  petScreen: { x: 0.5, y: 0.3, visible: false },
  queued: [],
  ready: false,
  renderedStage: -1,
  renderedHour: null,
  band: null,
  cameraHint: null,
  setCameraHint: (cameraHint) => {
    if (get().cameraHint !== cameraHint) set({ cameraHint });
  },
  setBand: (band) => {
    const b = get().band;
    if (b && band && Math.abs(b.top - band.top) < 0.002 && Math.abs(b.bottom - band.bottom) < 0.002 && Math.abs(b.right - band.right) < 0.002 && Math.abs(b.left - band.left) < 0.002) return;
    set({ band });
  },
  setView: (view) => set({ view }),
  setOverride: (override) => set({ override }),
  startCinematic: (kind, from, to) =>
    set({ cinematic: { kind, from, to, startedAt: performance.now(), phase: 'charging' } }),
  setCinematicPhase: (phase) => {
    const c = get().cinematic;
    if (c && c.phase !== phase) set({ cinematic: { ...c, phase } });
  },
  endCinematic: () => set({ cinematic: null }),
  tapHatch: () => set({ hatchProgress: Math.min(3, get().hatchProgress + 1) }),
  resetHatch: () => set({ hatchProgress: 0 }),
  trigger: (a) => set({ queued: [...get().queued, a] }),
  drain: () => {
    const q = get().queued;
    if (q.length) set({ queued: [] });
    return q;
  },
}));

/**
 * Declare the 3D view for the current screen. Framing (where the companion
 * sits on screen) is decided by the WorldDirector per view and aspect ratio;
 * the optional second argument is accepted for compatibility and ignored.
 */
export function useStageView(view: StageView, _legacyFocusY?: number) {
  void _legacyFocusY;
  const setView = useStage((s) => s.setView);
  useEffect(() => {
    setView(view);
    return () => setView('hidden');
  }, [view, setView]);
}
