/**
 * A lazily fetched art chunk that never throws into React (the same promise as `HabitIcon` and `UiArt`): until it
 * lands, or if it can't, callers draw an empty box of the same size. A failed fetch is retried once; a later
 * mount (the next postcard, say) may try again. The failure is marked as handled, so the app-wide chunk handler
 * (app/chunkErrors.ts) never reloads the page for decorative art.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { markChunkErrorHandled } from '@/app/chunkErrors';

export interface LazyModule<M> {
  /** Fetch it (once at a time). Resolves to the module, or null if it couldn't load. Never rejects. */
  load: () => Promise<M | null>;
  /** The module if it has landed. */
  get: () => M | null;
  /** The module for rendering: subscribes, and starts the fetch on mount. */
  use: () => M | null;
}

export function lazyModule<M>(importer: () => Promise<M>, retries = 1): LazyModule<M> {
  let mod: M | null = null;
  let pending: Promise<M | null> | null = null;
  const listeners = new Set<() => void>();

  const attempt = (left: number): Promise<M | null> =>
    importer().then(
      (m) => {
        mod = m;
        listeners.forEach((l) => l());
        return m;
      },
      (err: unknown) => {
        markChunkErrorHandled(err);
        return left > 0 ? attempt(left - 1) : null;
      },
    );

  const load = (): Promise<M | null> => {
    if (mod) return Promise.resolve(mod);
    if (!pending) {
      pending = attempt(retries).then((m) => {
        pending = null;
        return m;
      });
    }
    return pending;
  };

  const subscribe = (onChange: () => void) => {
    listeners.add(onChange);
    return () => {
      listeners.delete(onChange);
    };
  };
  const get = () => mod;

  const use = (): M | null => {
    const m = useSyncExternalStore(subscribe, get, get);
    useEffect(() => {
      if (!mod) void load();
    }, []);
    return m;
  };

  return { load, get, use };
}
