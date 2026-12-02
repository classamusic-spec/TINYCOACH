/**
 * Where the introduction notes mount on Home (flavor pass, shell): only this slot ships with Home's first load; the
 * notes and their words (IntroNotes.tsx) are fetched when one is due — a part just appeared, or a garden from before
 * this version has its one "what moved" note.
 */
import { lazyModule } from '@/design-system/stickers/lazyModule';
import { QuietBoundary } from '@/app/ErrorBoundary';
import { dueNote } from './rules';
import { useDisclosure } from './unlocks';

const notes = lazyModule(() => import('./IntroNotes'));

function Loaded() {
  const m = notes.use();
  return m ? <m.IntroNotes /> : null;
}

export function IntroNotesSlot() {
  const due = useDisclosure((s) => dueNote(s) !== null);
  return due || notes.get() ? (
    <QuietBoundary name="introductions">
      <Loaded />
    </QuietBoundary>
  ) : null;
}
