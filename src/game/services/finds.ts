/**
 * Daily finds — the award (rules: game/rules/finds.ts; shelves: stores/findsStore.ts).
 *
 * Listens to the expedition record: every trip whose story is told (`toldAt` goes from null to a time: read or
 * closed; "Read later" leaves it null) brings one find, once, keyed by its expedition id (after the first 36, the
 * season's own find at most every three weeks: arc batch). Trips told in an earlier
 * session or another tab are caught up the next time this runs. Dreams bring none. Never writes in Little Sprouts.
 *
 * Installed by the find card (Home) and the Curiosity cabinet (Garden), which both load lazily; safe to call again.
 */
import { allFindOrder, awardFinds, openCabinet, FIND_IDS, type TripRecord } from '@/game/rules/finds';
// arc batch: after the first 36, the season's own finds (one every three weeks); the season of a day on this island
import { deckSeason } from '@/game/services/progression';
import { littleSproutsActive } from '@/game/services/loopMetrics';
import { todayKey } from '@/game/services/progression';
import { useExpeditions } from '@/stores/expeditionStore';
import { pickFindsData, useFinds } from '@/stores/findsStore';
import { useProgress } from '@/stores/progressStore';

export interface FindsOptions {
  now?: () => number;
  pathname?: () => string;
  /** When this page opened: trips told on it before the award's chunk arrived still count. */
  sessionStart?: number;
}

/** When this page started (the cabinet opens no later than that on its first run). */
function pageStart(): number {
  const t = typeof performance !== 'undefined' ? performance.timeOrigin : NaN;
  return Number.isFinite(t) ? Math.floor(t) : Date.now();
}

let uninstall: (() => void) | null = null;

export function installFinds(options: FindsOptions = {}): () => void {
  if (uninstall) return uninstall;
  const now = options.now ?? (() => Date.now());
  const pathname = options.pathname ?? (() => window.location.pathname);
  const sessionStart = options.sessionStart ?? pageStart();

  const run = () => {
    try {
      if (littleSproutsActive(pathname())) return;
      const ex = useExpeditions.getState();
      const trips: TripRecord[] = [...ex.history, ...ex.stories];
      const seed = useProgress.getState().deckSeed;
      const opened = Math.min(now(), sessionStart);
      useFinds.getState().apply((d) => awardFinds(openCabinet(d, opened, ex.tripsTaken), trips, seed, (ms) => todayKey(new Date(ms)), deckSeason));
    } catch (err) {
      if (import.meta.env.DEV) console.warn('[finds] award skipped', err);
    }
  };

  run();
  const off = useExpeditions.subscribe((s, prev) => {
    if (s.history !== prev.history || s.stories !== prev.stories) run();
  });
  const rt = () => {
    off();
    if (uninstall === rt) uninstall = null;
  };
  uninstall = rt;
  return rt;
}

// Dev-only QA helpers (never in production builds): `__TC_FINDS__.give(3)` brings three finds as if three trips were
// told, `fill()` fills every shelf (the complete moment), `reset()` empties the cabinet.
if (import.meta.env.DEV && typeof window !== 'undefined') {
  const give = (n: number) => {
    const at = Date.now();
    const trips = Array.from({ length: Math.max(0, Math.floor(n)) }, (_, i) => ({ id: `qa-${at}-${i}`, kind: 'trip', tripNumber: null, toldAt: at + i }));
    useFinds.getState().apply((d) => awardFinds(openCabinet(d, at, useExpeditions.getState().tripsTaken), trips, useProgress.getState().deckSeed, (ms) => todayKey(new Date(ms)), deckSeason));
    return pickFindsData(useFinds.getState());
  };
  (window as unknown as Record<string, unknown>).__TC_FINDS__ = {
    state: () => pickFindsData(useFinds.getState()),
    order: () => allFindOrder(useProgress.getState().deckSeed),
    give,
    fill: () => give(FIND_IDS.length),
    reset: () => useFinds.getState().reset(),
  };
}
