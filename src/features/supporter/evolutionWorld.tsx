/**
 * An evolution and its form's world (b11, the Supporter pack). The form is always free and evolves as before; its own
 * world (the Honey bloom garden, the Starlight grove, Prism isle) is a pack item:
 * - with the pack, or while the pack's lock is off: the world is the person's and the companion moves there, as before
 *   (features/home/CelebrationLayer.tsx: "Welcome to …" on the place's own turn);
 * - without it: the companion stays where it is, and on that same turn a calm note says once what the world is and that
 *   it comes with the pack ("See the pack" / "Not now": RealmNote.tsx, its own small chunk). Once per form: an evolution
 *   happens once per form, and the note is never queued twice for one.
 *
 * Small and in the first load (the celebration layer is): a tiny store and the host; the card itself loads lazily,
 * fetched as the evolution completes, long before the new form's 7 s breath ends.
 */
import { lazy, Suspense, useEffect, useState } from 'react';
import { create } from 'zustand';
import { whenCelebrationTurn } from '@/features/home/moments/sequence';

/** What an evolution does with the new form's world. */
export type EvolutionWorld = 'move' | 'note' | 'none';

/**
 * `grown`: the evolution really completed (not a preview, not a second press); `world`: the new form has a world;
 * `supporter`: the person has the pack (everyone, while the lock is off).
 */
export function evolutionWorld(o: { grown: boolean; world: boolean; supporter: boolean }): EvolutionWorld {
  if (!o.grown || !o.world) return 'none';
  return o.supporter ? 'move' : 'note';
}

interface RealmNoteState {
  /** The form whose world the note is about, while it shows. */
  stage: number | null;
  show: (stage: number) => void;
  close: () => void;
}

export const useRealmNote = create<RealmNoteState>((set) => ({
  stage: null,
  show: (stage) => set({ stage }),
  close: () => set({ stage: null }),
}));

/** Forms whose note was already queued on this visit (an evolution happens once per form anyway). */
const queued = new Set<number>();

export const loadRealmNote = () => import('./RealmNote');

/** After an evolution without the pack: the note, once, on the place's own turn. Returns a cancel function. */
export function noteRealmLater(stage: number): () => void {
  if (queued.has(stage)) return () => undefined;
  queued.add(stage);
  void loadRealmNote().catch(() => undefined); // ready long before its turn (the new form breathes first)
  return whenCelebrationTurn('place', () => useRealmNote.getState().show(stage));
}

/** Tests only: forget what was queued. */
export function __resetRealmNotes(): void {
  queued.clear();
  useRealmNote.setState({ stage: null });
}

const RealmNote = lazy(loadRealmNote);

/** Mounted with the celebration layer: draws the note while it shows (and stays mounted for its exit). */
export function RealmNoteHost() {
  const stage = useRealmNote((s) => s.stage);
  const [needed, setNeeded] = useState(false);
  useEffect(() => {
    if (stage !== null) setNeeded(true);
  }, [stage]);
  if (!needed && stage === null) return null;
  return (
    <Suspense fallback={null}>
      <RealmNote stage={stage} onClose={() => useRealmNote.getState().close()} />
    </Suspense>
  );
}
