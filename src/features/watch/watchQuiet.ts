/**
 * While the island is watched, nothing pops up over it (flavor pass, watch track). Moments, cards and evolutions
 * already wait (the Watch layer is a modal layer, and `calmNow()` is false); this covers the two things that don't ask:
 *
 * - **Toasts.** Any showing when Watch mode starts are cleared (an Undo offer is done with once the person looks away,
 *   as when an evolution starts). Any new one (a level-up when a timer ends) is held, and shown when Watch mode ends.
 * - **Lines.** Whatever Mallow would say by itself (idle chatter, a trick's line, a timer's line, a good morning) is
 *   left unsaid while watched. Watch mode speaks only its own rare lines, through `say`.
 *
 * Both use the stores' own subscriptions, so nothing outside features/watch changes for it.
 */
import { useToasts, type Toast } from '@/design-system/feedback';
import { usePetLineStore } from '@/features/home/ThoughtBubble';

export interface WatchQuiet {
  /** Say one of Watch mode's own lines (ambient: the idle-chatter rules apply and it isn't read out). */
  say(text: string, ms: number): void;
  /** Watch mode has ended: lines as usual again, and the held toasts are shown. */
  release(): void;
}

export function quietWatch(): WatchQuiet {
  useToasts.getState().clear();
  const held: Omit<Toast, 'id'>[] = [];
  const offToasts = useToasts.subscribe((s, prev) => {
    const fresh = s.toasts.filter((t) => !prev.toasts.includes(t));
    if (!fresh.length) return;
    for (const { id, ...rest } of fresh) {
      void id;
      held.push(rest);
    }
    useToasts.setState({ toasts: s.toasts.filter((t) => !fresh.includes(t)) });
  });

  let speaking = false;
  const offLines = usePetLineStore.subscribe((s, prev) => {
    if (speaking || s.id === prev.id || !s.text) return;
    usePetLineStore.setState({ text: null });
  });

  let released = false;
  return {
    say(text, ms) {
      if (released) return;
      speaking = true;
      try {
        usePetLineStore.getState().say(text, ms, true);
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
