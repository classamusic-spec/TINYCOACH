/**
 * While the island is watched, nothing pops up over it (flavor pass, watch track). Moments, cards and evolutions
 * already wait (the Watch layer is a modal layer, and `calmNow()` is false); this covers the two things that don't ask:
 *
 * - **Toasts.** Every toast (one showing as Watch mode starts, like a visitor's hello, or a new one, like a level-up
 *   when a timer ends) is held and shown when Watch mode ends, so no moment is lost. Only an Undo offer is let go: it
 *   is done with once the person looks away, as when an evolution starts.
 * - **Lines.** Whatever Mallow would say by itself (idle chatter, a trick's line, a timer's line, a good morning) is
 *   left unsaid while watched, and idle chatter showing as Watch mode starts goes too (a reply to something the person
 *   just did finishes as usual). Watch mode speaks only its own rare lines, through `say`.
 *
 * Both use the stores' own subscriptions, so nothing outside features/watch changes for it. The line store is handed
 * in (WatchButton passes ThoughtBubble's): importing it here would pull Home's stores into the Watch chunk's graph and
 * split the first load's shared chunks.
 */
import { useToasts, type Toast } from '@/design-system';
import type { usePetLineStore } from '@/features/home/ThoughtBubble';

/** Mallow's line store (ThoughtBubble.tsx `usePetLineStore`). */
export type LineStore = typeof usePetLineStore;

export interface WatchQuiet {
  /** Say one of Watch mode's own lines (ambient: the idle-chatter rules apply and it isn't read out). */
  say(text: string, ms: number): void;
  /** Watch mode has ended: lines as usual again, and the held toasts are shown. */
  release(): void;
}

/** What an Undo offer's button says (a step's "+XP · Undo"): the one kind of toast not kept for later. */
const UNDO = 'Undo';

export function quietWatch(lines: LineStore): WatchQuiet {
  const held: Omit<Toast, 'id'>[] = [];
  const hold = (toasts: readonly Toast[]) => {
    for (const { id, ...rest } of toasts) {
      void id;
      if (rest.actionLabel !== UNDO) held.push(rest);
    }
  };
  hold(useToasts.getState().toasts);
  useToasts.getState().clear();
  const offToasts = useToasts.subscribe((s, prev) => {
    const fresh = s.toasts.filter((t) => !prev.toasts.includes(t));
    if (!fresh.length) return;
    hold(fresh);
    useToasts.setState({ toasts: s.toasts.filter((t) => !fresh.includes(t)) });
  });

  if (lines.getState().text && lines.getState().ambient) lines.setState({ text: null });
  let speaking = false;
  const offLines = lines.subscribe((s, prev) => {
    if (speaking || s.id === prev.id || !s.text) return;
    lines.setState({ text: null });
  });

  let released = false;
  return {
    say(text, ms) {
      if (released) return;
      speaking = true;
      try {
        lines.getState().say(text, ms, true);
      } finally {
        speaking = false;
      }
    },
    release() {
      if (released) return;
      released = true;
      offToasts();
      offLines();
      for (const t of held.splice(0)) useToasts.getState().push(t);
    },
  };
}
