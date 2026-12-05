/**
 * Which 3D "set" the persistent world canvas is showing. Screens declare
 * their view with `useStageView`; the canvas renders (or pauses) to match.
 */
import { useEffect } from 'react';
import { create } from 'zustand';
import type { PetAction } from '@/game/core/events';
import type { FormLook } from '@/game/rules/looks';

export type StageView = 'hidden' | 'home' | 'garden' | 'onboarding' | 'focus' | 'studio';

export interface PetOverride {
  stage?: number;
  hat?: string | null;
  asleep?: boolean;
  environment?: string;
  hour?: number;
  /** b11 looks: the studio previews a look (rules/looks.ts); missing: the look the companion wears. */
  look?: FormLook;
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
  /** Taps on the seed count toward hatching only on the hatch step (audit: early taps pre-cracked it). */
  hatchArmed: boolean;
  armHatch: (on: boolean) => void;
  /** Normalized screen position of the companion's head (for UI bubbles). */
  petScreen: { x: number; y: number; visible: boolean };
  queued: PetAction[];
  ready: boolean;
  /** Stage currently rendered by the 3D world (after overrides/test hooks). */
  renderedStage: number;
  /** Hour the world is currently rendering (real clock unless previewing). */
  renderedHour: number | null;
  /**
   * Free screen band (normalized 0..1, y from top) the UI leaves for the companion. (b4 r2 home: `card` while a card
   * rests under it on a phone's Home: the camera frames the companion alone there, bigger, and reframes quickly.)
   * (b7 fix-layout: `hud`, wide screens: the HUD's bottom, 0..1 — taller with a pill under its card — for the tiny-step
   * moment's glance, which keeps Mallow's face out from under it.)
   */
  band: { top: number; bottom: number; left: number; right: number; card?: boolean; hud?: number } | null;
  setBand: (b: StageState['band']) => void;
  cameraHint: CameraHint | null;
  setCameraHint: (h: CameraHint | null) => void;
  /**
   * Onboarding → 3D contract (2026-11-29 polish). How far through onboarding the person is, 0 (intro) … 1 (hatch);
   * the director dollies steadily toward the seed as it grows. null outside onboarding.
   */
  onboardingProgress: number | null;
  setOnboardingProgress: (p: number | null) => void;
  /** True while the brand splash covers the app (screens can stage their entrance for when it lifts). */
  splashUp: boolean;
  setSplashUp: (v: boolean) => void;
  /** Hold-to-breathe on the hatch step: 0 at rest → 1 at the top of an inhale (the seed swells with it). */
  hatchBreath: number;
  setHatchBreath: (v: number) => void;
  /**
   * home (b4 r3): the tiny step's moment is playing (scene/stepMoment.ts `active`, published by WorldCanvas when it
   * changes): the open Today sheet rests at its peek until it is over.
   */
  stepping: boolean;
  /**
   * b10 (Mallow's house): Mallow is inside its cottage right now (sleeping inside, or a short visit), published by the
   * 3D world. The app shows the "inside" cue and lets care wait while it is true.
   */
  inside: boolean;
  /**
   * b10 (lead, at the merge): why Mallow is inside, while it is (null outside): asleep inside (`sleep`), or a visit —
   * in the rain or snow (`rain`, `snow`, the island's weather as it went in) or any other (`visit`). The app's lines
   * read it (a rainy visit's quiet line).
   */
  insideFor: 'sleep' | 'visit' | 'rain' | 'snow' | null;
  /**
   * home (b4 r4): when the open Today sheet began making way for the tiny step's moment (Date.now(); 0: no hold). The
   * moment waits for it (scene/stepMoment.ts) and so do celebrations (moments/sequence.ts), STEP_HOLD_MS at most; Home
   * clears it once the sheet has rested (features/home/sheetRest.ts). Read it through `stepHeld()`.
   */
  stepHold: number;
  /**
   * The first-run opening shot, the camera's descent from the clouds into the island (scene/introCamera.ts
   * `IntroCamera.playing`, published by WorldCanvas when it changes): null until the world has decided its opening,
   * true while the shot waits under the splash or plays, false once it has landed or when none plays. The welcome-back
   * offers wait for it (features/safety/openingClear.ts).
   */
  opening: boolean | null;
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
  hatchArmed: false,
  petScreen: { x: 0.5, y: 0.3, visible: false },
  queued: [],
  ready: false,
  renderedStage: -1,
  renderedHour: null,
  band: null,
  cameraHint: null,
  onboardingProgress: null,
  setOnboardingProgress: (onboardingProgress) => {
    if (get().onboardingProgress !== onboardingProgress) set({ onboardingProgress });
  },
  splashUp: false,
  setSplashUp: (splashUp) => {
    if (get().splashUp !== splashUp) set({ splashUp });
  },
  stepping: false, // (home, b4 r3)
  inside: false, // (b10, Mallow's house)
  insideFor: null,
  stepHold: 0, // (b4 r4, home)
  opening: null,
  hatchBreath: 0,
  setHatchBreath: (v) => {
    const hatchBreath = Math.max(0, Math.min(1, v));
    if (Math.abs(get().hatchBreath - hatchBreath) > 0.001) set({ hatchBreath });
  },
  setCameraHint: (cameraHint) => {
    if (get().cameraHint !== cameraHint) set({ cameraHint });
  },
  setBand: (band) => {
    const b = get().band;
    if (b && band && !b.card === !band.card && Math.abs((b.hud ?? 0) - (band.hud ?? 0)) < 0.002 && Math.abs(b.top - band.top) < 0.002 && Math.abs(b.bottom - band.bottom) < 0.002 && Math.abs(b.right - band.right) < 0.002 && Math.abs(b.left - band.left) < 0.002) return;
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
  tapHatch: () => {
    if (get().hatchArmed) set({ hatchProgress: Math.min(3, get().hatchProgress + 1) });
  },
  armHatch: (on) => set(on ? { hatchArmed: true } : { hatchArmed: false }),
  resetHatch: () => set({ hatchProgress: 0 }),
  trigger: (a) => set({ queued: [...get().queued, a] }),
  drain: () => {
    const q = get().queued;
    if (q.length) set({ queued: [] });
    return q;
  },
}));

/** (b4 r4, home) The tiny step's moment waits for the open Today sheet this long at most (ms). */
export const STEP_HOLD_MS = 1500;

/** (b4 r4, home) Is the tiny step's moment held for the open Today sheet right now (`stepHold`, never past STEP_HOLD_MS)? */
export function stepHeld(now = Date.now()): boolean {
  const at = useStage.getState().stepHold;
  return at > 0 && now - at < STEP_HOLD_MS;
}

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
