/**
 * The Snack book (`tc.snacks.v1`): every snack the companion has tried (and the day), and the favorites found.
 *
 * A plain container: the rules live in `src/game/rules/snacks.ts`, and `record` applies their pure transition. It only
 * ever grows; nothing expires or is taken back. It loads with the snack tray and the Snack book card (both lazy),
 * never in the first load; Little Sprouts never reads or writes it.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { emptySnackBook, isSnackId, recordSnack, type SnackBook, type SnackEntry, type SnackId, type SnackStep } from '@/game/rules/snacks';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { dayKey, list, rec, simpleSpec } from '@/stores/shape';

export const SNACKS_STORE_KEY = 'tc.snacks.v1';

export interface SnackBookState extends SnackBook {
  /** One snack eaten on `day` (a favorite or not, from the companion's tastes). */
  record: (id: SnackId, day: string, favorite: boolean) => SnackStep;
  reset: () => void;
}

export function pickSnackBook(s: SnackBook): SnackBook {
  return { tried: s.tried, favorites: s.favorites };
}

/** Known snacks with a real day, each at most once (the first entry wins). */
function entries(v: unknown): SnackEntry[] {
  const seen = new Set<string>();
  return list(v, (item): SnackEntry | null => {
    const e = rec(item);
    const day = dayKey(e.day);
    if (!isSnackId(e.id) || !day || seen.has(e.id)) return null;
    seen.add(e.id);
    return { id: e.id, day };
  });
}

/**
 * Whatever is in storage (or a restored backup) → a well-formed book: known snacks only, each once. A favorite found
 * was always tried, so one missing from `tried` is added there (on the day it was found). Unknown fields are dropped.
 */
export function normalizeSnackBook(raw: unknown): SnackBook {
  const r = rec(raw);
  const tried = entries(r.tried);
  const favorites = entries(r.favorites);
  for (const f of favorites) if (!tried.some((t) => t.id === f.id)) tried.push(f);
  return { tried, favorites };
}

/** Merge another copy (another tab's) into this one without losing anything: the union, the earliest day wins. */
export function mergeSnackBooks(a: SnackBook, b: SnackBook): SnackBook {
  const union = (x: SnackEntry[], y: SnackEntry[]) => {
    const out = x.map((e) => {
      const other = y.find((o) => o.id === e.id);
      return other && other.day < e.day ? other : e;
    });
    for (const e of y) if (!out.some((o) => o.id === e.id)) out.push(e);
    return out;
  };
  return normalizeSnackBook({ tried: union(a.tried, b.tried), favorites: union(a.favorites, b.favorites) });
}

export const SNACKS_PERSIST = simpleSpec(SNACKS_STORE_KEY, 1, normalizeSnackBook);

export const useSnackBook = create<SnackBookState>()(
  persist(
    (set, get) => ({
      ...emptySnackBook(),
      record: (id, day, favorite) => {
        const step = recordSnack(pickSnackBook(get()), id, day, favorite);
        if (step.firstTry || step.foundFavorite) set(pickSnackBook(step.book));
        return step;
      },
      reset: () => set(emptySnackBook()),
    }),
    {
      name: SNACKS_PERSIST.name,
      version: SNACKS_PERSIST.version,
      storage: safeJSONStorage(),
      partialize: (s) => pickSnackBook(s),
      migrate: (persisted, version) => SNACKS_PERSIST.migrate(persisted, version) as SnackBookState,
      // Reading storage back (another tab wrote) never shrinks the book.
      merge: (persisted, current) => ({ ...current, ...mergeSnackBooks(pickSnackBook(current), normalizeSnackBook(persisted)) }),
    },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useSnackBook);
