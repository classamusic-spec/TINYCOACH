/**
 * The care batch's lazy pieces for screens that load on their own: the Snack book (Garden → Keepsakes) fetches its
 * chunk (the book, the snack art and rules) when it mounts and draws nothing until it lands (lazyModule.ts retries
 * once and never throws into the screen).
 */
import { lazyModule } from '@/design-system/stickers/lazyModule';

const care = lazyModule(() => import('./index'));

/** Garden → Keepsakes: the Snack book (features/care/SnackBook.tsx). */
export function LazySnackBook(props: { className?: string; heading?: boolean }) {
  const mod = care.use();
  return mod ? <mod.SnackBook {...props} /> : null;
}
