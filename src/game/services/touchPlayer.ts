/**
 * Who plays a touch reaction right now (touch scope): the 3D world (game/scene/touchBridge.ts) or, without WebGL, the
 * 2D companion on the sky (app/skyTouch.ts). The Garden's "Ways to play" card calls `playReaction` from its Try it
 * buttons (the button alternative to every gesture, WCAG 2.5.1) without loading either. Tiny and dependency-free.
 */
import type { TouchReaction } from '@/game/rules/touch';

/** Try it (the trick book) or the QA hook. */
export type ReactionSource = 'try' | 'qa';
type Player = (r: TouchReaction, source: ReactionSource) => boolean;

let player: Player | null = null;

/** The world (or the 2D companion) takes over; returns the undo. */
export function setReactionPlayer(p: Player): () => void {
  player = p;
  return () => {
    if (player === p) player = null;
  };
}

/** Play a reaction on whichever companion is showing. False when none is ready yet. */
export function playReaction(r: TouchReaction, source: ReactionSource = 'try'): boolean {
  return player ? player(r, source) : false;
}

export function reactionPlayerReady(): boolean {
  return player !== null;
}
