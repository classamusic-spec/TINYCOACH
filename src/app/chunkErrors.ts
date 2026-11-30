/**
 * Lazy chunks that fail to load (a flaky network, or an old tab after a deploy whose files are gone).
 *
 * - Code that recovers by itself (decorative art falls back to an empty box of the same size) marks the error as
 *   handled, so the page is never reloaded just for a sticker.
 * - Anything else (a screen, the 3D world) gets one quiet reload: after a deploy that loads the new version. The
 *   reload is remembered in sessionStorage, so a chunk that keeps failing can't loop; the error boundaries and the
 *   static sky take over instead. Offline there is no reload (it would land on the browser's offline page).
 *
 * Vite fires `vite:preloadError` on window just before the import rejects, with the same error object, so the
 * decision waits one task for the importer's own `catch` to mark it.
 */

const handled = new WeakSet<object>();

/** An importer recovered from this failed chunk by itself: never reload the page for it. */
export function markChunkErrorHandled(err: unknown): void {
  if (err !== null && typeof err === 'object') handled.add(err);
}

export function chunkErrorHandled(err: unknown): boolean {
  return err !== null && typeof err === 'object' && handled.has(err);
}

/** sessionStorage key holding when this tab last reloaded for a failed chunk. */
export const CHUNK_RELOAD_KEY = 'tc.chunkReload';
/** At most one reload per tab in this window (a deploy a little later still gets its own reload). */
export const CHUNK_RELOAD_GUARD_MS = 10 * 60_000;

export interface ChunkReloadOptions {
  reload?: () => void;
  now?: () => number;
  online?: () => boolean;
  storage?: () => Storage | null;
}

function sessionStore(): Storage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
}

/** Claim this tab's one reload. Without a place to remember it, never reload (a loop would be worse). */
function claimReload(storage: Storage | null, now: number): boolean {
  if (!storage) return false;
  try {
    const last = Number(storage.getItem(CHUNK_RELOAD_KEY) ?? 0);
    if (Number.isFinite(last) && last > 0 && now - last < CHUNK_RELOAD_GUARD_MS && now >= last) return false;
    storage.setItem(CHUNK_RELOAD_KEY, String(now));
    return storage.getItem(CHUNK_RELOAD_KEY) === String(now);
  } catch {
    return false;
  }
}

/** Listen for failed lazy chunks (main.tsx). Returns an uninstall (tests). */
export function installChunkReload({
  reload = () => window.location.reload(),
  now = () => Date.now(),
  online = () => typeof navigator === 'undefined' || navigator.onLine !== false,
  storage = sessionStore,
}: ChunkReloadOptions = {}): () => void {
  if (typeof window === 'undefined') return () => {};
  let reloading = false;
  const onPreloadError = (e: Event) => {
    const err = (e as Event & { payload?: unknown }).payload;
    window.setTimeout(() => {
      if (reloading || chunkErrorHandled(err) || !online()) return;
      if (!claimReload(storage(), now())) return;
      reloading = true;
      reload();
    }, 0);
  };
  window.addEventListener('vite:preloadError', onPreloadError);
  return () => window.removeEventListener('vite:preloadError', onPreloadError);
}
