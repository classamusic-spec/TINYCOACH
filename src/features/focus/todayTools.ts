/**
 * Today's helpers for starting, choosing and feeling time pass (focus batch): "Pick one for me", "Step by step",
 * quick timers and the brain dump. This module is what the Today views load with the app: which helper is open (in
 * memory only) and the lazy chunks that draw them (`TodayExtras.tsx` with Home, `TodayHelpers.tsx` on first use).
 * Everything else waits in those chunks (the actions in toolActions.ts).
 */
import { create } from 'zustand';
import { lazyModule } from '@/design-system/stickers/lazyModule';

/**
 * A helper drawn over Today (one at a time). `timer` with no habit shows the running timer; (b7) `together` with no
 * habit shows the running "Do it together" session (features/together).
 */
export type TodayTool =
  | { kind: 'steps'; habitId: string }
  | { kind: 'timer'; habitId: string | null }
  | { kind: 'dump' }
  | { kind: 'together'; habitId: string | null };

interface TodayToolsState {
  open: TodayTool | null;
  /** "Pick one for me" is showing its card: the round (each new pick starts fresh). */
  pick: number | null;
  /** The habit the pick card shows (its row is highlighted). */
  picked: string | null;
  /** Simplified mode: the habit to show first (one started from a pick). */
  front: string | null;
  /** The habit whose steps are being written inline in its row. */
  editing: string | null;
}

export const useTodayTools = create<TodayToolsState>(() => ({ open: null, pick: null, picked: null, front: null, editing: null }));

/** The helpers' sheets and rules (fetched on first use, or as soon as a timer is running). */
export const todayTools = lazyModule(() => import('./TodayHelpers'));
/** The small pieces drawn in Today itself (the list's header, a row's helpers, Simplified's lines), fetched with Home. */
export const todayExtras = lazyModule(() => import('./TodayExtras'));

export function openTool(tool: TodayTool): void {
  useTodayTools.setState({ open: tool });
  void todayTools.load();
}

/** Home's Today sheet goes back to its resting place (the timer sheet shows the island above it on phones). */
export const TODAY_REST_EVENT = 'tc:today-rest';
