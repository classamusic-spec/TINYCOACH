/**
 * b11 (Mallow's house, track "interior"): the peek inside's shared state — tiny, not saved, in the first load only
 * because the nav and the screens read whether it is open (they step aside, as they do for Watch mode and the
 * time-lapse). The peek's controls are a lazy chunk (PeekLayer.tsx, mounted by PeekHost.tsx); the 3D side reads this
 * each frame (game/scene/peekBridge.ts), lifts the cottage's lid and publishes what it shows back here (`world`).
 *
 * Looking inside is free. `peekOffered` (rules.ts) says when the "Look inside" buttons show; `openPeek` remembers the
 * button that opened it, and `closePeek` gives focus back to it.
 */
import { create } from 'zustand';
import type { MallowPlace } from '@/game/world/houseRoom';
import type { ShelfKind } from '@/game/rules/houseShelf';

export type PeekFrom = 'cue' | 'island' | 'qa';

/** A kept thing on the shelf, where it shows on screen now (0..1, y from the top), for its button. */
export interface PeekTokenSpot {
  key: string;
  kind: ShelfKind;
  id: string;
  day: string | null;
  x: number;
  y: number;
  /** In front of the camera and inside the view. */
  shown: boolean;
}

/** What the 3D side shows now (published only when it changes). */
export interface PeekWorld {
  /** The room inside is built and the lid is off (the controls may point at things in it). */
  ready: boolean;
  /** The lid's lift, 0 on … 1 off (rounded). */
  lift: number;
  /** Where Mallow is: in its bed, by the shelf, or not in the house (drawn there once the lid is up). */
  mallow: MallowPlace;
  /** The room style showing (its id). */
  room: string;
  tokens: PeekTokenSpot[];
  /** Something on the island means the peek isn't offered now (care props, the tiny-step moment…). */
  busy: boolean;
}

export interface PeekState {
  open: boolean;
  from: PeekFrom | null;
  /** Bumped every time it opens. */
  n: number;
  /** The kept thing whose card shows (its key), or null. */
  token: string | null;
  /** The free band the controls leave for the house (0..1 of the screen, y from the top): the camera frames the room in it. */
  band: { top: number; bottom: number; left: number; right: number } | null;
  world: PeekWorld;
}

export const NO_WORLD: PeekWorld = { ready: false, lift: 0, mallow: 'none', room: 'room-classic', tokens: [], busy: false };

export const usePeek = create<PeekState>(() => ({ open: false, from: null, n: 0, token: null, band: null, world: NO_WORLD }));

/** The button that opened the peek: focus goes back to it on close. */
let opener: HTMLElement | null = null;

/** Look inside (the "Look inside" buttons, QA). Nothing if it is open already. */
export function openPeek(from: PeekFrom, returnTo: HTMLElement | null = null): void {
  const s = usePeek.getState();
  if (s.open) return;
  opener = returnTo;
  usePeek.setState({ open: true, from, n: s.n + 1, token: null });
}

/** Close it (Close, Escape, the system back, or something that needs the island): the roof settles back. */
export function closePeek(): HTMLElement | null {
  if (!usePeek.getState().open) return null;
  usePeek.setState({ open: false, from: null, token: null });
  const back = opener;
  opener = null;
  return back;
}

export const peekOpen = (): boolean => usePeek.getState().open;
